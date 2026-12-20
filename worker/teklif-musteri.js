// Müşterinin teklif sayfası (39. tur, 2. parça; Muhittin onayı 20 Ara 2026): https://idexya.com/teklif/<anahtar>.
// Yönetici "Müşteri bağlantısı"nı hazırlar (worker/teklif.js → teklifler/<id>/baglanti), bağlantıyı müşteriye kendisi iletir.
//
// Erişim (29 Eki 2026 "şifresiz sayfa yok" kuralı ile 20 Ara 2026 kararı: şifre yerine telefonun son dört hanesi):
// · Anahtar tahmin edilemez (32 karakter). Anahtar tek başına teklifi AÇMAZ: müşteri kartındaki telefonun son dört hanesi istenir.
//   Girişten önce sayfada firma, tutar ya da teklif adı yoktur; geçersiz, süresi dolmuş ve kapatılmış bağlantı aynı genel metni görür.
// · Yanlış deneme: bir teklifte 15 dakikada 5 yanlıştan sonra giriş beklenir; toplam 30 yanlışta bağlantı kapanır (yönetici yenisini hazırlar).
// · Doğru giriş 12 saatlik oturum açar: rastgele jeton yalnız bu teklifin yoluna bağlı, HttpOnly + Secure + SameSite=Strict çerezde;
//   veritabanında yalnız özeti (SHA-256) durur. Bağlantı yenilenince eski bağlantı ve oturumlar geçersiz olur.
// · Sayfa betik çalıştırmaz (CSP script-src 'none'); işlemler sıradan form gönderimidir ve yalnız aynı kaynaktan kabul edilir.
// · Geçerlilik tarihi geçmişse teklif okunur ama kabul edilemez.
// Karar: kabul (ad, unvan, yetki onayı) · değişiklik isteği (metin; durum değişmez) · ret (isteğe bağlı neden). Kabulde teklifin
// içeriğinin özeti (kabul_ozet) saklanır; gönderilmiş teklif zaten düzenlenemez. Bu modül e-posta, bildirim ya da mesaj GÖNDERMEZ.
// IDOS'a yazma (hizmet, aylık ücret, başlangıç tarihi) bu modülde değildir: ayrı adımda, imzalı köprüyle (worker/tek-kayit.js).
import { GUVENLIK_BASLIKLARI, simdi, kimlik, kirp, ozet, ayniKaynak } from './ortak.js';
import { rastgeleAnahtar } from './referans.js';
import { yasakliVeri } from './tek-kayit.js';
import { durumGecir } from './teklif.js';
import { teklifBloklari, toplamSatirlari, TUR_ADI } from '../src/scripts/yonetim/teklif-toplam.js';

export const MUSTERI_ADRESI = 'https://idexya.com/teklif';
export const MUSTERI_ANAHTAR = /^[a-z0-9]{32}$/;
export const PENCERE_DK = 15, PENCERE_YANLIS = 5, TOPLAM_YANLIS = 30, OTURUM_SAAT = 12;
export const MUSTERI_KIM = 'Müşteri (teklif bağlantısı)';
const CEREZ = 'teklif_oturum';
const CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'";

export const musteriBaglantisi = (anahtar) => `${MUSTERI_ADRESI}/${anahtar}`;
export const yeniAnahtar = () => rastgeleAnahtar(32);
const haneler = (v) => String(v || '').replace(/\D/g, '');
export const sonDort = (telefon) => { const h = haneler(telefon); return h.length >= 4 ? h.slice(-4) : null; };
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

function girisSayfasi(anahtar, mesaj) {
  return sayfa(`<section class="kart"><h1>Teklifinizi görüntüleyin</h1>
<p class="ince">Güvenliğiniz için Idexya'ya verdiğiniz telefon numaranızın son dört hanesini yazın.</p>
${mesaj ? `<p class="not hata" role="alert">${kac(mesaj)}</p>` : ''}
<form method="post" action="/teklif/${anahtar}/giris" class="satir" style="align-items:flex-end">
<label style="flex:1 1 200px">Telefonun son dört hanesi<input name="son4" inputmode="numeric" autocomplete="off" pattern="[0-9]{4}" maxlength="4" required></label>
<button class="ana" type="submit">Teklifi aç</button></form></section>`);
}

function teklifSayfasi(anahtar, t, mus, mesaj) {
  const bloklar = teklifBloklari(t), dolmus = suresiDoldu(t);
  const satirlar = toplamSatirlari(bloklar, t.kdv_orani).map(([a, b, g]) => `<dt${g ? ' class="guclu"' : ''}>${kac(a)}</dt><dd${g ? ' class="guclu"' : ''}>${kac(b)}</dd>`).join('');
  const kalemler = JSON.parse(t.kalemler || '[]').map((k) => `<tr><td><b>${kac(k.ad)}</b>${TUR_ADI[k.tur] ? ` <span class="ince">· ${kac(TUR_ADI[k.tur])}</span>` : ''}${k.aciklama ? `<br><span class="ince">${kac(k.aciklama)}</span>` : ''}</td><td class="sag">${kac(new Intl.NumberFormat('tr-TR').format(k.adet))}</td><td class="sag">${kac(tl(k.tutar))}</td></tr>`).join('');
  const kosul = [t.baslangic_tarihi ? ['Başlangıç tarihi', gun(t.baslangic_tarihi)] : null, t.sozlesme_ay ? ['Sözleşme süresi', `${t.sozlesme_ay} ay`] : null,
    t.odeme_gunu ? ['Ödeme günü', `Ayın ${t.odeme_gunu}. günü`] : null, ['Geçerlilik', t.gecerlilik ? gun(t.gecerlilik) : 'Belirtilmedi']].filter(Boolean)
    .map(([a, b]) => `<dt>${kac(a)}</dt><dd>${kac(b)}</dd>`).join('');
  let karar;
  if (t.durum === 'kabul') karar = `<p class="not ok" role="status">Teklifi ${kac(gun(t.karar_zamani))} tarihinde ${kac(t.kabul_ad)} kabul etti. Teşekkür ederiz; sözleşme ve ilk fatura için sizinle iletişime geçeceğiz.</p>`;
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
const musteriBul = (db, id) => db.prepare('SELECT id, firma, ad, telefon FROM musteriler WHERE id = ?').bind(id).first();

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
async function formOku(istek) {
  if (!/application\/x-www-form-urlencoded/.test(istek.headers.get('content-type') || '')) return null;
  const ham = await istek.text();
  if (ham.length > 8000) return null;
  return new URLSearchParams(ham);
}
const gunluk = (db, t, baslik, detay) => db.prepare('INSERT INTO kayitlar (id, musteri_id, zaman, tur, baslik, detay, kim) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(kimlik(), t.musteri_id, simdi(), 'teklif', baslik, detay, MUSTERI_KIM);

// GET/POST /teklif/<anahtar>[/giris|/kabul|/degisiklik|/red]
export async function teklifMusteriSayfasi(istek, env) {
  const db = env.DB, url = new URL(istek.url);
  const m = url.pathname.match(/^\/teklif\/([a-z0-9]{32})(?:\/(giris|kabul|degisiklik|red))?\/?$/);
  if (!m) return genel();
  const [, anahtar, eylem] = m;
  const yol = `/teklif/${anahtar}`;
  if (!eylem && istek.method !== 'GET' && istek.method !== 'HEAD') return genel(405);
  if (eylem && istek.method !== 'POST') return genel(405);
  const t = await teklifBul(db, anahtar);
  if (!t) return genel();
  const mus = await musteriBul(db, t.musteri_id);
  const beklenen = mus && sonDort(mus.telefon);
  const y = await yanlislar(db, t);
  if (!beklenen || y.toplam >= TOPLAM_YANLIS) return genel();

  if (!eylem) {
    if (!(await oturumVar(db, istek, t))) return girisSayfasi(anahtar);
    const s = url.searchParams.get('s');
    const MESAJ = { kabul: { tur: 'ok', metin: 'Kabulünüz kaydedildi. Teşekkür ederiz.' }, degisiklik: { tur: 'ok', metin: 'Değişiklik isteğiniz Idexya\'ya iletildi.' }, red: { tur: '', metin: 'Kararınız kaydedildi.' } };
    return teklifSayfasi(anahtar, t, mus, MESAJ[s] || null);
  }
  if (!ayniKaynak(istek)) return genel(403);
  const f = await formOku(istek);
  if (!f) return genel(400);

  if (eylem === 'giris') {
    if (y.yakin >= PENCERE_YANLIS) return girisSayfasi(anahtar, `Çok fazla yanlış deneme yapıldı. ${PENCERE_DK} dakika sonra yeniden deneyin.`);
    if (kirp(f.get('son4'), 8) !== beklenen) {
      await db.prepare('INSERT INTO teklif_giris (teklif_id, anahtar, zaman) VALUES (?, ?, ?)').bind(t.id, anahtar, simdi()).run();
      if (y.toplam + 1 >= TOPLAM_YANLIS) return genel();
      return girisSayfasi(anahtar, 'Dört hane eşleşmedi. Idexya\'ya verdiğiniz telefon numarasının son dört hanesini yazın.');
    }
    const j = rastgeleAnahtar(40);
    await db.batch([
      db.prepare('DELETE FROM teklif_oturum WHERE bitis <= ?').bind(simdi()),
      db.prepare('INSERT INTO teklif_oturum (ozet, teklif_id, anahtar, bitis) VALUES (?, ?, ?, ?)').bind(await ozetTam(j), t.id, anahtar, new Date(Date.now() + OTURUM_SAAT * 3600000).toISOString())
    ]);
    if (!t.ilk_acilis) await db.batch([db.prepare('UPDATE teklifler SET ilk_acilis = ? WHERE id = ? AND ilk_acilis IS NULL').bind(simdi(), t.id), gunluk(db, t, 'Müşteri teklifi açtı', `${t.no} · ${t.baslik}`)]);
    return git(yol, { 'Set-Cookie': `${CEREZ}=${j}; Path=${yol}; Max-Age=${OTURUM_SAAT * 3600}; HttpOnly; Secure; SameSite=Strict` });
  }

  if (!(await oturumVar(db, istek, t))) return girisSayfasi(anahtar, 'Oturumunuzun süresi doldu; yeniden giriş yapın.');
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
    return r.hata ? git(yol) : git(yol + '?s=kabul');
  }
  const r = await durumGecir(db, t, 'red', MUSTERI_KIM, { red_nedeni: mesaj || null }, mesaj ? 'Neden: ' + mesaj : 'Neden belirtilmedi');
  return r.hata ? git(yol) : git(yol + '?s=red');
}

// Yönetici: bağlantıyı hazırlar ya da yeniler (yenileyince eski bağlantı ve oturumlar kapanır).
export async function baglantiHazirla(db, t, yenile = false) {
  if (t.durum !== 'gonderildi') return { hata: 'Müşteri bağlantısı yalnız gönderilmiş teklif için hazırlanır; önce “Gönderildi olarak işaretle”yi seçin', kod: 409 };
  const mus = await musteriBul(db, t.musteri_id);
  if (!mus || !sonDort(mus.telefon)) return { hata: 'Müşteri kartında telefon numarası yok. Müşteri bağlantıyı telefonunun son dört hanesiyle açar; önce kartta telefonu girin', kod: 422 };
  if (t.musteri_anahtari && !yenile) return { anahtar: t.musteri_anahtari };
  for (let deneme = 0; deneme < 3; deneme++) {
    const a = yeniAnahtar();
    try {
      const r = await db.prepare("UPDATE teklifler SET musteri_anahtari = ?, guncelleme = ? WHERE id = ? AND durum = 'gonderildi' AND IFNULL(musteri_anahtari, '') = ?").bind(a, simdi(), t.id, t.musteri_anahtari || '').run();
      if (!r.meta || !r.meta.changes) return { hata: 'Teklif bu arada değişti; sayfayı yenileyin', kod: 409 };
      await db.prepare('DELETE FROM teklif_oturum WHERE teklif_id = ?').bind(t.id).run();
      return { anahtar: a, yeni: true };
    } catch (e) { if (!/UNIQUE/i.test(String(e && e.message))) throw e; }
  }
  throw new Error('Bağlantı anahtarı üretilemedi');
}
