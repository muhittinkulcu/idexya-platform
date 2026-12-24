// Üyelik e-postaları: adres doğrulama, şifre yenileme, "zaten üyesiniz", karar haberi ve davet.
// · Gönderim anahtarı: UYE_EPOSTA_ENABLED='true' ve EPOSTA bağı yoksa üyeye hiçbir e-posta gitmez, doğrulama da istenmez.
// · E-postaya kullanıcının yazdığı hiçbir metin (ad, firma, not) konmaz: form, başkasına ileti göndermek için kullanılamaz.
// · Bağlantıdaki jeton adresin # bölümündedir ve veritabanında yalnız özeti durur.
// · Sınır: her tür için üye başına 15 dakikada 3, günde 10 e-posta. Yöneticinin başlattığı gönderimler ayrı sayılır; böylece
//   dışarıdan tüketilen kota yöneticiyi ve kararı durdurmaz. Dışarıdan başlayanların tümü saatte 60, günde 300 ile sınırlıdır.
//   Sayım ile kayıt tek ifadededir; eşzamanlı istek sınırı aşamaz.
// · Robot doğrulaması (TURNSTILE_SECRET) yoksa açılmaz: formlar herkese açıktır.
import { simdi, kimlik, islemYaz } from './ortak.js';
import { epostaGonder, ekibeBildir, govde } from './eposta.js';

export const uyeEpostaAcik = (env) => !!env && env.UYE_EPOSTA_ENABLED === 'true' && !!env.EPOSTA && (!!env.TURNSTILE_SECRET || env.YEREL_GIRIS === 'evet');
export const DOGRULAMA_SAAT = 24, SIFRE_SAAT = 1;
export const EPOSTADAN = 'E-posta';

export const kodla = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const rastgele = (n) => kodla(crypto.getRandomValues(new Uint8Array(n)));
export async function tamOzet(metin) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(metin));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

// Üyeye verilecek bağlantıların kökü her zaman sitedir: panel os.idexya.com ya da panel.idexya.com'da açık olsa da
// üye sayfaları yalnız idexya.com'da herkese açıktır. Yerel geliştirmede isteğin kendi kapısı kullanılır.
export function siteAdresi(istekAdresi, env, yol) {
  const u = istekAdresi ? new URL(istekAdresi) : null;
  if (u && env && env.YEREL_GIRIS === 'evet' && /(^|\.)localhost$|^127\.0\.0\.1$/.test(u.hostname)) return `${u.protocol}//localhost${u.port ? ':' + u.port : ''}${yol}`;
  return 'https://idexya.com' + yol;
}

// Genel tavan dolunca ekip saatte bir uyarılır (her engellenen istek için ayrı e-posta gitmez).
async function tavanUyar(env, an) {
  const y = await env.DB.prepare("INSERT INTO uye_eposta (id, uye_id, tur, zaman) SELECT ?, 'sistem', 'tavan', ? WHERE NOT EXISTS (SELECT 1 FROM uye_eposta WHERE tur = 'tavan' AND zaman > ?)")
    .bind(kimlik(), new Date(an).toISOString(), new Date(an - 3600000).toISOString()).run();
  if (y.meta && y.meta.changes) await ekibeBildir(env, 'Üyelik e-postaları sınıra ulaştı', [['Durum', 'Kısa sürede çok fazla üyelik isteği geldi; üyelere otomatik e-posta geçici olarak durdu.']], { metin: 'Üyeler ve yetkiler', yol: '/members' });
}

const TUR_AD = { dogrulama: 'Doğrulama', sifre: 'Şifre yenileme', mevcut: 'Mevcut üyelik', karar: 'Karar' };

const ACIK_TUR = "('dogrulama', 'sifre', 'mevcut')";

// yonetici: gönderimi panelden yönetici başlattı; sayım 'yonetici-…' adıyla ayrı tutulur ve genel tavana girmez.
async function gonder(env, uye, tur, hazirla, yonetici = false) {
  const db = env.DB, id = kimlik(), an = Date.now(), z = new Date(an).toISOString();
  const sayim = yonetici ? 'yonetici-' + tur : tur, once = (dk) => new Date(an - dk * 60000).toISOString();
  const genel = yonetici || tur === 'karar' ? '' : ` AND (SELECT COUNT(*) FROM uye_eposta WHERE tur IN ${ACIK_TUR} AND zaman > ?) < 60 AND (SELECT COUNT(*) FROM uye_eposta WHERE tur IN ${ACIK_TUR} AND zaman > ?) < 300`;
  const yer = await db.prepare(`INSERT INTO uye_eposta (id, uye_id, tur, zaman)
    SELECT ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM uye_eposta WHERE uye_id = ? AND tur = ? AND zaman > ?) < 3 AND (SELECT COUNT(*) FROM uye_eposta WHERE uye_id = ? AND tur = ? AND zaman > ?) < 10${genel}`)
    .bind(id, uye.id, sayim, z, uye.id, sayim, once(15), uye.id, sayim, once(1440), ...(genel ? [once(60), once(1440)] : [])).run();
  if (!yer.meta || !yer.meta.changes) {
    const g = genel ? await db.prepare(`SELECT SUM(zaman > ?) AS saat, COUNT(*) AS gun FROM uye_eposta WHERE tur IN ${ACIK_TUR} AND zaman > ?`).bind(once(60), once(1440)).first() : null;
    const tavan = !!g && (g.saat >= 60 || g.gun >= 300);
    if (tavan) await tavanUyar(env, an);
    return { ok: false, sinir: true, tavan };
  }
  const { konu, metin, bag, alt } = await hazirla(db);
  const r = await epostaGonder(env, { to: uye.eposta, subject: konu, ...govde(konu, [], bag, alt, metin) });
  await islemYaz(db, 'Sistem', 'uye_eposta', uye.id, `${TUR_AD[tur]} e-postası ${r.ok ? 'gönderildi' : 'gönderilemedi'}`);
  return { ok: !!r.ok };
}

const HESAP_ALT = 'Bu e-posta, idexya.com üyeliğinizle ilgili bir işlem için gönderildi.';
const ISTEMEDIYSENIZ = 'Bu işlemi siz yapmadıysanız bu e-postayı dikkate almayın; hesabınızda bir şey değişmez.';

export const dogrulamaGonder = (env, uye, yonetici) => gonder(env, uye, 'dogrulama', async (db) => {
  const jeton = rastgele(32), an = Date.now();
  await db.prepare('INSERT INTO uye_dogrulama (ozet, uye_id, eposta, olusturma, bitis) VALUES (?, ?, ?, ?, ?)')
    .bind(await tamOzet(jeton), uye.id, uye.eposta, new Date(an).toISOString(), new Date(an + DOGRULAMA_SAAT * 3600000).toISOString()).run();
  return { konu: 'E-posta adresinizi doğrulayın', metin: `Idexya üyeliğinizi tamamlamak için e-posta adresinizi doğrulayın. Bağlantı ${DOGRULAMA_SAAT} saat ve bir kez geçerlidir.`, bag: { metin: 'E-postamı doğrula', yol: '/eposta-dogrula#' + jeton }, alt: ISTEMEDIYSENIZ };
}, yonetici);

export const sifreGonder = (env, uye, yonetici) => gonder(env, uye, 'sifre', async (db) => {
  const jeton = rastgele(32), an = Date.now();
  await db.prepare('INSERT INTO sifre_yenileme (ozet, uye_id, olusturma, bitis, olusturan) VALUES (?, ?, ?, ?, ?)')
    .bind(await tamOzet(jeton), uye.id, new Date(an).toISOString(), new Date(an + SIFRE_SAAT * 3600000).toISOString(), EPOSTADAN).run();
  return { konu: 'Şifrenizi yenileyin', metin: `Yeni şifre belirlemek için aşağıdaki bağlantıyı açın. Bağlantı ${SIFRE_SAAT} saat ve bir kez geçerlidir.`, bag: { metin: 'Yeni şifre belirle', yol: '/sifre-yenile#' + jeton }, alt: ISTEMEDIYSENIZ };
}, yonetici);

export const mevcutGonder = (env, uye) => gonder(env, uye, 'mevcut', async () => ({
  konu: 'Bu adresle zaten bir üyeliğiniz var', metin: 'Bu e-posta adresiyle yeniden üye olunmak istendi. Mevcut hesabınızla giriş yapabilirsiniz; şifrenizi unuttuysanız giriş sayfasından yenileyebilirsiniz.',
  bag: { metin: 'Giriş yap', yol: '/giris' }, alt: ISTEMEDIYSENIZ
}));

const KARAR = {
  onayli: { konu: 'Üyeliğiniz onaylandı', metin: 'Idexya üyeliğiniz onaylandı. Giriş yaparak size açılan bölümleri görebilirsiniz.', bag: { metin: 'Hesabıma git', yol: '/hesabim' } },
  reddedildi: { konu: 'Üyelik talebiniz sonuçlandı', metin: 'Üyelik talebinizi şu anda onaylayamıyoruz. Sorunuz varsa info@idexya.com adresine yazabilirsiniz.' },
  askida: { konu: 'Üyeliğiniz askıya alındı', metin: 'Idexya üyeliğiniz geçici olarak kapatıldı. Bilgi için info@idexya.com adresine yazabilirsiniz.' }
};
export const kararGonder = (env, uye, durum) => (KARAR[durum] ? gonder(env, uye, 'karar', async () => ({ ...KARAR[durum], alt: HESAP_ALT })) : Promise.resolve({ ok: false }));

// Davet: kişi henüz üye değildir; gönderimi her seferinde yönetici başlatır.
export function davetGonder(env, eposta, yol, gun) {
  const konu = 'Idexya müşteri alanına davetlisiniz';
  return epostaGonder(env, { to: eposta, subject: konu, ...govde(konu, [], { metin: 'Üyeliğimi oluştur', yol }, 'Bu daveti beklemiyorsanız e-postayı dikkate almayın.', `Idexya ekibi sizi müşteri alanına davet etti. Bağlantı ${gun} gün ve bir kez geçerlidir; yalnız bu e-posta adresiyle kullanılabilir.`) });
}
