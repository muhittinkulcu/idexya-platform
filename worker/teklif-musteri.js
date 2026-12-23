// Müşterinin teklif sayfası (39. tur, 2. parça; Muhittin onayı 20 Ara 2026): https://idexya.com/teklif/<anahtar>.
// Yönetici "Müşteri bağlantısı"nı hazırlar (worker/teklif.js → teklifler/<id>/baglanti), bağlantıyı müşteriye kendisi iletir.
//
// Erişim (29 Eki 2026 "şifresiz sayfa yok" kuralı ile 23 Ara 2026 kararı: şifre yerine e-postaya giden tek kullanımlık kod):
// · Anahtar tahmin edilemez (32 karakter). Anahtar tek başına teklifi AÇMAZ: müşteri kartındaki e-postaya 6 haneli kod gönderilir.
//   Kod 10 dakika geçerli, tek kullanımlık; veritabanında yalnız özeti durur. Bir teklife 15 dakikada en çok 3 kod gönderilir;
//   günde en çok 10 kod; yeni kod eskisini geçersiz kılar; bir kod 3 yanlışta düşer. Sayfada adres maskelenir (a***@f***.com).
// · Gönderim anahtarı: TEKLIF_KOD_ENABLED='true' ve TEKLIF_KOD_SIRRI (HMAC sırrı) yoksa kod gönderilmez, müşteri Idexya'ya yönlendirilir.
//   (Güvenlik çekirdeği §2 istisnası: yalnız kod, yalnız kartta kayıtlı adres, teklif içeriği yok.)
//   Girişten önce sayfada firma, tutar ya da teklif adı yoktur; geçersiz, süresi dolmuş ve kapatılmış bağlantı aynı genel metni görür.
// · Yanlış deneme: bir teklifte 15 dakikada 5 yanlıştan sonra giriş beklenir; toplam 30 yanlışta bağlantı kapanır (yönetici yenisini hazırlar).
// · Doğru giriş 12 saatlik oturum açar: rastgele jeton yalnız bu teklifin yoluna bağlı, HttpOnly + Secure + SameSite=Strict çerezde;
//   veritabanında yalnız özeti (SHA-256) durur. Bağlantı yenilenince eski bağlantı ve oturumlar geçersiz olur.
// · Sayfa betik çalıştırmaz (CSP script-src 'none'); işlemler sıradan form gönderimidir ve yalnız aynı kaynaktan kabul edilir.
// · Geçerlilik tarihi geçmişse teklif okunur ama kabul edilemez.
// Karar: kabul (ad, unvan, yetki onayı) · değişiklik isteği (metin; durum değişmez) · ret (isteğe bağlı neden). Kabulde teklifin
// içeriğinin özeti (kabul_ozet) saklanır; gönderilmiş teklif zaten düzenlenemez. Bu modül yalnız giriş kodu e-postası gönderir (worker/eposta.js); bağlantıyı yönetici iletir.
// Kabulde IDOS'a sözleşme taslağı yazılır (worker/tek-kayit.js teklifSozlesmeGonder; hata kabulü durdurmaz).
import { GUVENLIK_BASLIKLARI, simdi, kimlik, kirp, ozet, ayniKaynak } from './ortak.js';
import { rastgeleAnahtar } from './referans.js';
import { epostaGonder, ekibeBildir } from './eposta.js';
import { formIstegi } from './form-musteri.js';
import { yasakliVeri, teklifSozlesmeGonder } from './tek-kayit.js';
import { durumGecir } from './teklif.js';
import { teklifBloklari, toplamSatirlari, TUR_ADI } from '../src/scripts/yonetim/teklif-toplam.js';

export const MUSTERI_ADRESI = 'https://idexya.com/teklif';
export const MUSTERI_ANAHTAR = /^[a-z0-9]{32}$/;
export const PENCERE_DK = 15, PENCERE_YANLIS = 5, TOPLAM_YANLIS = 30, OTURUM_SAAT = 12, KOD_DK = 10, PENCERE_KOD = 3, GUNLUK_KOD = 10, KOD_DENEME = 3;
export const kodAcik = (env) => env.TEKLIF_KOD_ENABLED === 'true' && String(env.TEKLIF_KOD_SIRRI || '').length >= 32;
export const MUSTERI_KIM = 'Müşteri (teklif bağlantısı)';
const CEREZ = 'teklif_oturum';
const CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'";

export const musteriBaglantisi = (anahtar) => `${MUSTERI_ADRESI}/${anahtar}`;
export const yeniAnahtar = () => rastgeleAnahtar(32);
const EPOSTA_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const gecerliEposta = (e) => EPOSTA_RE.test(String(e || '').trim());
export const maskele = (e) => { const [a, d] = String(e).trim().split('@'); const n = d.lastIndexOf('.'); return `${a.slice(0, 1)}***@${d.slice(0, 1)}***${d.slice(n)}`; };
async function kodOzeti(env, t, kod) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.TEKLIF_KOD_SIRRI), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(`${t.id}:${t.musteri_anahtari}:${kod}`)))].map((x) => x.toString(16).padStart(2, '0')).join('');
}
export const yeniKod = () => { const b = new Uint32Array(1); crypto.getRandomValues(b); return String(b[0] % 1000000).padStart(6, '0'); };
const bugunIst = () => new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10);
export const suresiDoldu = (t, bugun = bugunIst()) => !!t.gecerlilik && t.gecerlilik < bugun;
const ozetTam = async (m) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(m)))].map((x) => x.toString(16).padStart(2, '0')).join('');

// Kabul edilen içeriğin özeti: aynı teklif her zaman aynı özeti verir (anahtar sırası sabit).
export async function icerikOzeti(t) {
  const k = ['no', 'baslik', 'kalemler', 'kdv_orani', 'indirim', 'gecerlilik', 'notlar', 'ara_toplam', 'kdv', 'toplam', 'ara_aylik', 'kdv_aylik', 'toplam_aylik', 'ara_tek', 'kdv_tek', 'toplam_tek', 'baslangic_tarihi', 'sozlesme_ay', 'odeme_gunu'];
  return ozet(JSON.stringify(k.map((a) => [a, t[a] ?? null])));
}

// --- HTML ---
const kac = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tl = (n) => new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n) || 0) + ' TL';
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const gun = (v) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || ''); return m ? `${Number(m[3])} ${AYLAR[Number(m[2]) - 1]} ${m[1]}` : '—'; };
const STIL = `:root{--bg:#FBF8F4;--card:#fff;--card2:#F9F4EE;--line:#E9DED2;--tx:#2A2622;--tx2:#5F574F;--head:#002559;--acc:#B84406;--ok:#1F6B45;--okb:#E3F3EA;--err:#A3261B;--errb:#FBE9E7}
@media (prefers-color-scheme:dark){:root{--bg:#171C24;--card:#202630;--card2:#262D38;--line:#394352;--tx:#F1F3F5;--tx2:#B4BECB;--head:#F1F3F5;--acc:#F7894A;--ok:#7FD3A6;--okb:rgba(127,211,166,.14);--err:#FFB4A9;--errb:rgba(255,180,169,.12)}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:760px;margin:0 auto;padding:32px 20px 48px;display:flex;flex-direction:column;gap:20px}
.ust{display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap;color:var(--tx2);font-size:14px}.ust b{color:var(--head);font-size:18px}
.kart{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:24px;display:flex;flex-direction:column;gap:14px}
h1{margin:0;color:var(--head);font-size:26px;line-height:1.25}h2{margin:0;color:var(--head);font-size:18px}p{margin:0}
.ince{color:var(--tx2);font-size:14px}table{width:100%;border-collapse:collapse;font-size:15px}td,th{padding:9px 0;border-top:1px solid var(--line);vertical-align:top;text-align:left}
th{font-size:13px;color:var(--tx2);font-weight:500;border-top:0}.sag{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;padding-left:12px}
dl{margin:0;display:grid;grid-template-columns:1fr auto;gap:6px 16px;font-variant-numeric:tabular-nums}dd{margin:0;text-align:right}.guclu{font-weight:700;color:var(--head)}
label{display:flex;flex-direction:column;gap:6px;font-size:14px;font-weight:600}input,textarea{font:inherit;padding:11px 12px;border:1px solid var(--line);border-radius:10px;background:var(--card);color:var(--tx)}
.onay{flex-direction:row;align-items:flex-start;gap:10px;font-weight:400}.onay input{margin-top:4px;width:18px;height:18px}
button{font:inherit;font-weight:600;padding:12px 18px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--tx);cursor:pointer}
button.ana{background:var(--acc);border-color:var(--acc);color:#fff}.satir{display:flex;gap:10px;flex-wrap:wrap}
.not{padding:12px 14px;border-radius:10px;background:var(--card2)}.ok{background:var(--okb);color:var(--ok)}.hata{background:var(--errb);color:var(--err)}
details{border-top:1px solid var(--line);padding-top:12px}summary{cursor:pointer;font-weight:600}footer{color:var(--tx2);font-size:13px;text-align:center}`;

function sayfa(govde, { baslik = 'Teklif · Idexya', durum = 200, ek = {} } = {}) {
  const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><title>${kac(baslik)}</title><style>${STIL}</style></head><body><main>`
    + `<div class="ust"><b>Idexya</b><span>Bu sayfa yalnız size özel bağlantıyla açılır.</span></div>${govde}`
    + '<footer>Idexya · info@idexya.com</footer></main></body></html>';
  const h = new Headers({ 'Content-Type': 'text/html; charset=utf-8', ...GUVENLIK_BASLIKLARI, 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'private, no-store', 'Content-Security-Policy': CSP, ...ek });
  return new Response(html, { status: durum, headers: h });
}
const genel = (durum = 404) => sayfa('<section class="kart"><h1>Bu bağlantı açılmıyor</h1><p class="ince">Bağlantı geçersiz, süresi dolmuş ya da kapatılmış olabilir. Yeni bağlantı için Idexya ile iletişime geçin.</p></section>', { durum });
const git = (yol, ek = {}) => new Response(null, { status: 303, headers: { Location: yol, 'Cache-Control': 'no-store', ...GUVENLIK_BASLIKLARI, ...ek } });

// Giriş: önce kod istenir, sonra kod yazılır. mesaj: { tur: 'hata' | 'ok', metin }.
function girisSayfasi(anahtar, eposta, mesaj, kodGonderildi = false) {
  const m = typeof mesaj === 'string' ? { tur: 'hata', metin: mesaj } : mesaj;
  return sayfa(`<section class="kart"><h1>Teklifinizi görüntüleyin</h1>
<p class="ince">Güvenliğiniz için ${kac(maskele(eposta))} adresine tek kullanımlık bir kod gönderiyoruz. Kod ${KOD_DK} dakika geçerlidir.</p>
${m ? `<p class="not ${m.tur}" role="${m.tur === 'hata' ? 'alert' : 'status'}">${kac(m.metin)}</p>` : ''}
${kodGonderildi ? `<form method="post" action="/teklif/${anahtar}/giris" class="satir" style="align-items:flex-end">
<label style="flex:1 1 200px">E-postadaki 6 haneli kod<input name="kod" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label>
<button class="ana" type="submit">Teklifi aç</button></form>` : ''}
<form method="post" action="/teklif/${anahtar}/kod"><button${kodGonderildi ? '' : ' class="ana"'} type="submit">${kodGonderildi ? 'Yeni kod gönder' : 'Kodu e-postama gönder'}</button></form></section>`);
}

function teklifSayfasi(anahtar, t, mus, mesaj) {
  const bloklar = teklifBloklari(t), dolmus = suresiDoldu(t);
  const satirlar = toplamSatirlari(bloklar, t.kdv_orani).map(([a, b, g]) => `<dt${g ? ' class="guclu"' : ''}>${kac(a)}</dt><dd${g ? ' class="guclu"' : ''}>${kac(b)}</dd>`).join('');
  const kalemler = JSON.parse(t.kalemler || '[]').map((k) => `<tr><td><b>${kac(k.ad)}</b>${TUR_ADI[k.tur] ? ` <span class="ince">· ${kac(TUR_ADI[k.tur])}</span>` : ''}${k.aciklama ? `<br><span class="ince">${kac(k.aciklama)}</span>` : ''}</td><td class="sag">${kac(new Intl.NumberFormat('tr-TR').format(k.adet))}</td><td class="sag">${kac(tl(k.tutar))}</td></tr>`).join('');
  const kosul = [t.baslangic_tarihi ? ['Başlangıç tarihi', gun(t.baslangic_tarihi)] : null, t.sozlesme_ay ? ['Sözleşme süresi', `${t.sozlesme_ay} ay`] : null,
    t.odeme_gunu ? ['Ödeme günü', `Ayın ${t.odeme_gunu}. günü`] : null, ['Geçerlilik', t.gecerlilik ? gun(t.gecerlilik) : 'Belirtilmedi']].filter(Boolean)
    .map(([a, b]) => `<dt>${kac(a)}</dt><dd>${kac(b)}</dd>`).join('');
  let karar;
  if (t.durum === 'kabul') karar = `<p class="not ok" role="status">Teklifi ${kac(gun(t.karar_zamani))} tarihinde ${kac(t.kabul_ad)} kabul etti. Teşekkür ederiz.</p>
<p>Kurulum için birkaç bilgiye ihtiyacımız var. Yaklaşık 10 dakika sürer; yarıda bırakıp sonra sürdürebilirsiniz.</p><p><a class="ana" href="/teklif/${anahtar}/form" style="display:inline-block;background:var(--acc);color:#fff;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:600">${t.form_gonderim ? 'Gönderdiğiniz formu görün' : 'Başlangıç formunu doldurun'}</a></p>`;
  else if (t.durum === 'red') karar = '<p class="not" role="status">Bu teklif reddedildi. Fikriniz değişirse Idexya ile iletişime geçebilirsiniz.</p>';
  else if (dolmus) karar = '<p class="not hata" role="status">Bu teklifin geçerlilik süresi doldu; kabul edilemez. Güncel teklif için Idexya ile iletişime geçin.</p>';
  else karar = `<form method="post" action="/teklif/${anahtar}/kabul" style="display:flex;flex-direction:column;gap:12px">
<div class="satir"><label style="flex:1 1 220px">Ad soyad<input name="ad" maxlength="120" autocomplete="name" required></label><label style="flex:1 1 220px">Unvan<input name="unvan" maxlength="120" autocomplete="organization-title"></label></div>
<label class="onay"><input type="checkbox" name="onay" value="evet" required>Teklif koşullarını okudum, firmam adına onaylamaya yetkiliyim.</label>
<div><button class="ana" type="submit">Teklifi kabul ediyorum</button></div></form>
<details><summary>Değişiklik istiyorum</summary><form method="post" action="/teklif/${anahtar}/degisiklik" style="display:flex;flex-direction:column;gap:10px;margin-top:10px">
<label>Ne değişsin?<textarea name="mesaj" rows="4" maxlength="2000" required></textarea></label><div><button type="submit">Değişiklik isteğini gönder</button></div></form></details>
<details><summary>Teklifi reddediyorum</summary><form method="post" action="/teklif/${anahtar}/red" style="display:flex;flex-direction:column;gap:10px;margin-top:10px">
<label>Nedeni (isteğe bağlı)<textarea name="mesaj" rows="3" maxlength="2000"></textarea></label><div><button type="submit">Teklifi reddet</button></div></form></details>`;
  return sayfa(`${mesaj ? `<p class="not ${mesaj.tur}" role="status">${kac(mesaj.metin)}</p>` : ''}
<section class="kart"><span class="ince">${kac((mus && (mus.firma || mus.ad)) || '')} için hazırlandı · ${kac(t.no)}</span><h1>${kac(t.baslik)}</h1>
<table><thead><tr><th>Hizmet</th><th class="sag">Adet</th><th class="sag">Tutar</th></tr></thead><tbody>${kalemler}</tbody></table>
<dl>${satirlar}</dl>${t.notlar ? `<p style="white-space:pre-wrap">${kac(t.notlar)}</p>` : ''}</section>
<section class="kart"><h2>Koşullar</h2><dl>${kosul}</dl></section>
<section class="kart"><h2>Kararınız</h2>${t.degisiklik_istek && t.durum === 'gonderildi' ? `<p class="not">Değişiklik isteğiniz alındı: “${kac(t.degisiklik_istek)}”</p>` : ''}${karar}</section>`, { baslik: `${t.no} · Idexya` });
}

// --- Veri ---
const teklifBul = (db, anahtar) => db.prepare("SELECT * FROM teklifler WHERE musteri_anahtari = ? AND durum IN ('gonderildi', 'kabul', 'red')").bind(anahtar).first();
const musteriBul = (db, id) => db.prepare('SELECT id, firma, ad, eposta, telefon FROM musteriler WHERE id = ?').bind(id).first();

function cerezOku(istek) {
  const c = (istek.headers.get('cookie') || '').split(/;\s*/).find((x) => x.startsWith(CEREZ + '='));
  return c ? c.slice(CEREZ.length + 1) : '';
}
async function oturumVar(db, istek, t) {
  const j = cerezOku(istek);
  if (!/^[a-z0-9]{40}$/.test(j)) return false;
  const r = await db.prepare('SELECT 1 FROM teklif_oturum WHERE ozet = ? AND teklif_id = ? AND anahtar = ? AND bitis > ?').bind(await ozetTam(j), t.id, t.musteri_anahtari, simdi()).first();
  return !!r;
}
async function yanlislar(db, t) {
  const once = new Date(Date.now() - PENCERE_DK * 60000).toISOString();
  const r = await db.prepare('SELECT COUNT(*) AS toplam, SUM(CASE WHEN zaman > ? THEN 1 ELSE 0 END) AS yakin FROM teklif_giris WHERE teklif_id = ? AND anahtar = ?').bind(once, t.id, t.musteri_anahtari).first();
  return { toplam: Number(r.toplam) || 0, yakin: Number(r.yakin) || 0 };
}
// Sınır sayımı ile ekleme tek ifadede (eşzamanlı isteklerde sınır aşılmaz). Sınır aşıldıysa null.
async function kodGonder(env, t, eposta) {
  const kod = yeniKod(), z = simdi(), oz = await kodOzeti(env, t, kod);
  const pencere = new Date(Date.now() - PENCERE_DK * 60000).toISOString(), gun = new Date(Date.now() - 86400000).toISOString();
  const ek = await env.DB.prepare(`INSERT INTO teklif_kod (ozet, teklif_id, anahtar, zaman, bitis, kullanildi, deneme)
    SELECT ?, ?, ?, ?, ?, 0, 0 WHERE (SELECT COUNT(*) FROM teklif_kod WHERE teklif_id = ? AND zaman > ?) < ? AND (SELECT COUNT(*) FROM teklif_kod WHERE teklif_id = ? AND zaman > ?) < ?`)
    .bind(oz, t.id, t.musteri_anahtari, z, new Date(Date.now() + KOD_DK * 60000).toISOString(), t.id, pencere, PENCERE_KOD, t.id, gun, GUNLUK_KOD).run();
  if (!ek.meta || !ek.meta.changes) return null;
  await env.DB.prepare('UPDATE teklif_kod SET kullanildi = 1 WHERE teklif_id = ? AND kullanildi = 0 AND ozet != ?').bind(t.id, oz).run();
  const metin = `Idexya teklifinizi açmak için kodunuz: ${kod}\n\nKod ${KOD_DK} dakika geçerlidir ve yalnız bir kez kullanılır. Bu isteği siz yapmadıysanız e-postayı yok sayın.`;
  return epostaGonder(env, { to: eposta.trim(), subject: 'Idexya teklif giriş kodunuz', text: metin,
    html: `<div style="font-family:system-ui,sans-serif;color:#2A2622"><p>Idexya teklifinizi açmak için kodunuz:</p><p style="font-size:28px;font-weight:700;letter-spacing:4px">${kod}</p><p style="color:#5F574F;font-size:13px">Kod ${KOD_DK} dakika geçerlidir ve yalnız bir kez kullanılır. Bu isteği siz yapmadıysanız e-postayı yok sayın.</p></div>` });
}
async function formOku(istek) {
  if (!/application\/x-www-form-urlencoded/.test(istek.headers.get('content-type') || '')) return null;
  const ham = await istek.text();
  if (ham.length > 8000) return null;
  return new URLSearchParams(ham);
}
const gunluk = (db, t, baslik, detay) => db.prepare('INSERT INTO kayitlar (id, musteri_id, zaman, tur, baslik, detay, kim) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(kimlik(), t.musteri_id, simdi(), 'teklif', baslik, detay, MUSTERI_KIM);

// GET/POST /teklif/<anahtar>[/kod|/giris|/kabul|/degisiklik|/red]
export async function teklifMusteriSayfasi(istek, env, calisma = null) {
  const db = env.DB, url = new URL(istek.url);
  const fm = url.pathname.match(/^\/teklif\/([a-z0-9]{32})\/form(?:\/([a-z]{2,20}))?\/?$/);
  if (fm) return formYolu(istek, env, fm[1], fm[2] || null, calisma);
  const m = url.pathname.match(/^\/teklif\/([a-z0-9]{32})(?:\/(kod|giris|kabul|degisiklik|red))?\/?$/);
  if (!m) return genel();
  const [, anahtar, eylem] = m;
  const yol = `/teklif/${anahtar}`;
  if (!eylem && istek.method !== 'GET' && istek.method !== 'HEAD') return genel(405);
  if (eylem && istek.method !== 'POST') return genel(405);
  const t = await teklifBul(db, anahtar);
  if (!t) return genel();
  const mus = await musteriBul(db, t.musteri_id);
  const eposta = mus && gecerliEposta(mus.eposta) ? mus.eposta : null;
  const y = await yanlislar(db, t);
  if (!eposta || y.toplam >= TOPLAM_YANLIS) return genel();

  if (!eylem) {
    if (!(await oturumVar(db, istek, t))) return girisSayfasi(anahtar, eposta);
    const s = url.searchParams.get('s');
    const MESAJ = { kabul: { tur: 'ok', metin: 'Kabulünüz kaydedildi. Teşekkür ederiz.' }, degisiklik: { tur: 'ok', metin: 'Değişiklik isteğiniz Idexya\'ya iletildi.' }, red: { tur: '', metin: 'Kararınız kaydedildi.' } };
    return teklifSayfasi(anahtar, t, mus, MESAJ[s] || null);
  }
  if (!ayniKaynak(istek)) return genel(403);
  const f = await formOku(istek);
  if (!f) return genel(400);

  if (eylem === 'kod') {
    if (!kodAcik(env)) return girisSayfasi(anahtar, eposta, 'Giriş kodu şu anda gönderilemiyor. Teklifiniz için Idexya ile iletişime geçin.');
    const g = await kodGonder(env, t, eposta);
    if (!g) return girisSayfasi(anahtar, eposta, `Kısa sürede çok fazla kod istendi. ${PENCERE_DK} dakika sonra yeniden deneyin.`, true);
    if (!g.ok) return girisSayfasi(anahtar, eposta, 'Kod şu anda gönderilemedi. Biraz sonra yeniden deneyin ya da Idexya ile iletişime geçin.');
    return girisSayfasi(anahtar, eposta, { tur: 'ok', metin: 'Kod gönderildi. Gelen kutunuzu (ve gereksiz klasörünü) kontrol edin.' }, true);
  }
  if (eylem === 'giris') {
    if (y.yakin >= PENCERE_YANLIS) return girisSayfasi(anahtar, eposta, `Çok fazla yanlış deneme yapıldı. ${PENCERE_DK} dakika sonra yeniden deneyin.`, true);
    if (!kodAcik(env)) return girisSayfasi(anahtar, eposta, 'Giriş kodu şu anda kullanılamıyor. Teklifiniz için Idexya ile iletişime geçin.');
    const kod = kirp(f.get('kod'), 8);
    // Deneme hakkı tek ifadede düşülür: eşzamanlı isteklerde etkin kod en çok KOD_DENEME kez sınanır.
    const hak = await db.prepare('UPDATE teklif_kod SET deneme = deneme + 1 WHERE teklif_id = ? AND anahtar = ? AND kullanildi = 0 AND bitis > ? AND deneme < ? RETURNING ozet')
      .bind(t.id, anahtar, simdi(), KOD_DENEME).first();
    const kayit = hak && /^\d{6}$/.test(kod) && hak.ozet === await kodOzeti(env, t, kod) ? hak : null;
    if (!kayit) {
      await db.prepare('INSERT INTO teklif_giris (teklif_id, anahtar, zaman) VALUES (?, ?, ?)').bind(t.id, anahtar, simdi()).run();
      if (y.toplam + 1 >= TOPLAM_YANLIS) {
        await ekibeBildir(env, 'Teklif bağlantısı kapandı', [['Teklif', `${t.no} · ${t.baslik}`], ['Neden', `${TOPLAM_YANLIS} yanlış giriş kodu denendi`], ['Yapılacak', 'Müşteriyle konuşup bağlantıyı yenileyin']]);
        return genel();
      }
      return girisSayfasi(anahtar, eposta, 'Kod eşleşmedi ya da süresi doldu. Kodu yeniden yazın ya da yeni kod isteyin.', true);
    }
    const kullan = await db.prepare('UPDATE teklif_kod SET kullanildi = 1 WHERE ozet = ? AND kullanildi = 0').bind(kayit.ozet).run();
    if (!kullan.meta || !kullan.meta.changes) return girisSayfasi(anahtar, eposta, 'Bu kod zaten kullanıldı; yeni kod isteyin.', true);
    const j = rastgeleAnahtar(40);
    await db.batch([
      db.prepare('DELETE FROM teklif_oturum WHERE bitis <= ?').bind(simdi()),
      db.prepare('INSERT INTO teklif_oturum (ozet, teklif_id, anahtar, bitis) VALUES (?, ?, ?, ?)').bind(await ozetTam(j), t.id, anahtar, new Date(Date.now() + OTURUM_SAAT * 3600000).toISOString())
    ]);
    if (!t.ilk_acilis) await db.batch([db.prepare('UPDATE teklifler SET ilk_acilis = ? WHERE id = ? AND ilk_acilis IS NULL').bind(simdi(), t.id), gunluk(db, t, 'Müşteri teklifi açtı', `${t.no} · ${t.baslik}`)]);
    return git(yol, { 'Set-Cookie': `${CEREZ}=${j}; Path=${yol}; Max-Age=${OTURUM_SAAT * 3600}; HttpOnly; Secure; SameSite=Strict` });
  }

  if (!(await oturumVar(db, istek, t))) return girisSayfasi(anahtar, eposta, 'Oturumunuzun süresi doldu; yeni kodla giriş yapın.');
  if (t.durum !== 'gonderildi') return git(yol);
  const mesaj = kirp(f.get('mesaj'), 2000);
  if (yasakliVeri(mesaj) || yasakliVeri(f.get('ad')) || yasakliVeri(f.get('unvan'))) return teklifSayfasi(anahtar, t, mus, { tur: 'hata', metin: 'Yazdığınız metinde kimlik, kart ya da IBAN numarası var; bu bilgileri buraya yazmayın.' });

  if (eylem === 'degisiklik') {
    if (!mesaj) return teklifSayfasi(anahtar, t, mus, { tur: 'hata', metin: 'Ne değişmesini istediğinizi yazın.' });
    const z = simdi();
    await db.batch([db.prepare("UPDATE teklifler SET degisiklik_istek = ?, degisiklik_zamani = ?, guncelleme = ? WHERE id = ? AND durum = 'gonderildi'").bind(mesaj, z, z, t.id),
      gunluk(db, t, 'Müşteri teklifte değişiklik istedi', `${t.no} · ${mesaj}`)]);
    return git(yol + '?s=degisiklik');
  }
  if (suresiDoldu(t)) return git(yol);
  if (eylem === 'kabul') {
    const ad = kirp(f.get('ad'), 120), unvan = kirp(f.get('unvan'), 120);
    if (ad.length < 3) return teklifSayfasi(anahtar, t, mus, { tur: 'hata', metin: 'Adınızı ve soyadınızı yazın.' });
    if (f.get('onay') !== 'evet') return teklifSayfasi(anahtar, t, mus, { tur: 'hata', metin: 'Onaylamaya yetkili olduğunuzu işaretleyin.' });
    const r = await durumGecir(db, t, 'kabul', MUSTERI_KIM, { kabul_ad: ad, kabul_unvan: unvan || null, kabul_ozet: await icerikOzeti(t) }, `Kabul eden: ${ad}${unvan ? ', ' + unvan : ''}`);
    if (!r.hata) await teklifSozlesmeGonder(env, t.id).catch(() => {});
    return r.hata ? git(yol) : git(yol + '?s=kabul');
  }
  const r = await durumGecir(db, t, 'red', MUSTERI_KIM, { red_nedeni: mesaj || null }, mesaj ? 'Neden: ' + mesaj : 'Neden belirtilmedi');
  return r.hata ? git(yol) : git(yol + '?s=red');
}

// Başlangıç formu (worker/form-musteri.js): aynı oturum, yalnız kabul edilmiş teklif.
async function formYolu(istek, env, anahtar, adim, calisma) {
  const db = env.DB, yol = `/teklif/${anahtar}`;
  if (istek.method !== 'GET' && istek.method !== 'HEAD' && istek.method !== 'POST') return genel(405);
  const t = await teklifBul(db, anahtar);
  if (!t || t.durum !== 'kabul') return genel();
  if (!(await oturumVar(db, istek, t))) return git(yol);
  if (istek.method === 'POST' && !ayniKaynak(istek)) return genel(403);
  const mus = await musteriBul(db, t.musteri_id);
  // Gönderimden sonra IDOS'a aktarım arka planda (müşteri beklemez); çalışma bağlamı yoksa (test) beklenir.
  const arkada = (p) => (calisma && calisma.waitUntil ? calisma.waitUntil(p) : p);
  return formIstegi({ db, env, istek, t, mus, kac, sayfa, git, formOku, yol, arkada }, adim);
}

// Yönetici: bağlantıyı hazırlar ya da yeniler (yenileyince eski bağlantı ve oturumlar kapanır).
export async function baglantiHazirla(db, t, yenile = false) {
  if (t.durum !== 'gonderildi') return { hata: 'Müşteri bağlantısı yalnız gönderilmiş teklif için hazırlanır; önce “Gönderildi olarak işaretle”yi seçin', kod: 409 };
  const mus = await musteriBul(db, t.musteri_id);
  if (!mus || !gecerliEposta(mus.eposta)) return { hata: 'Müşteri kartında geçerli e-posta yok. Müşteri bağlantıyı e-postasına giden kodla açar; önce kartta e-postayı girin', kod: 422 };
  if (t.musteri_anahtari && !yenile) return { anahtar: t.musteri_anahtari };
  for (let deneme = 0; deneme < 3; deneme++) {
    const a = yeniAnahtar();
    try {
      const r = await db.prepare("UPDATE teklifler SET musteri_anahtari = ?, guncelleme = ? WHERE id = ? AND durum = 'gonderildi' AND IFNULL(musteri_anahtari, '') = ?").bind(a, simdi(), t.id, t.musteri_anahtari || '').run();
      if (!r.meta || !r.meta.changes) return { hata: 'Teklif bu arada değişti; sayfayı yenileyin', kod: 409 };
      await db.batch([db.prepare('DELETE FROM teklif_oturum WHERE teklif_id = ?').bind(t.id), db.prepare('UPDATE teklif_kod SET kullanildi = 1 WHERE teklif_id = ?').bind(t.id)]);
      return { anahtar: a, yeni: true };
    } catch (e) { if (!/UNIQUE/i.test(String(e && e.message))) throw e; }
  }
  throw new Error('Bağlantı anahtarı üretilemedi');
}
