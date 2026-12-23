// Müşterinin teklif sayfası (39. tur, 2. parça): bağlantı, e-postaya giden tek kullanımlık kodla giriş, kilit, kabul, ret, değişiklik isteği.
// worker/teklif-musteri.js ve worker/teklif.js (baglanti ucu, koşul alanları).
// Sunucu gerekmez: D1 yerine node:sqlite. Kullanım: node tools/test-teklif-kabul.mjs
import { DatabaseSync } from 'node:sqlite';
import { build } from 'esbuild';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const paket = await build({ entryPoints: [new URL('../worker/index.js', import.meta.url).pathname], bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], write: false, logLevel: 'silent' });
const gecici = join(mkdtempSync(join(tmpdir(), 'teklif-kabul-')), 'worker.mjs');
writeFileSync(gecici, paket.outputFiles[0].text);
const worker = (await import(gecici)).default;

const h = [];
const k = (ad, x) => { console.log((x ? 'GEÇTİ ' : 'KALDI ') + ad); if (!x) h.push(ad); };

function sahteD1() {
  const s = new DatabaseSync(':memory:');
  const temiz = (p) => p.map((v) => (v === undefined ? null : typeof v === 'boolean' ? Number(v) : v));
  const duz = (r) => (r ? { ...r } : null);
  class Ifade {
    constructor(sql, p = []) { this.sql = sql; this.p = p; }
    bind(...p) { return new Ifade(this.sql, p); }
    async first() { return duz(s.prepare(this.sql).get(...temiz(this.p))); }
    async all() { return { results: s.prepare(this.sql).all(...temiz(this.p)).map(duz) }; }
    async run() { const r = s.prepare(this.sql).run(...temiz(this.p)); return { meta: { changes: Number(r.changes) } }; }
  }
  return {
    ham: s,
    prepare: (sql) => new Ifade(sql),
    async batch(l) {
      s.exec('BEGIN');
      try { const c = []; for (const i of l) c.push(/^\s*(SELECT|PRAGMA|WITH)\b/i.test(i.sql) || /RETURNING/i.test(i.sql) ? await i.all() : await i.run()); s.exec('COMMIT'); return c; }
      catch (e) { s.exec('ROLLBACK'); throw e; }
    }
  };
}

const B = 'http://localhost';
const db = sahteD1();
const ASSETS = { async fetch() { return new Response('Sayfa bulunamadı', { status: 404, headers: { 'content-type': 'text/html' } }); } };
const gidenler = [];
const env = { DB: db, ASSETS, YEREL_GIRIS: 'evet', TEKLIF_KOD_ENABLED: 'true', TEKLIF_KOD_SIRRI: 's'.repeat(40), EPOSTA: { async send(m) { gidenler.push(m); return { messageId: 'x' + gidenler.length }; } } };
const sonKod = () => /(\d{6})/.exec(gidenler.at(-1).text)[1];
const istek = (yol, o = {}) => worker.fetch(new Request(B + '/api/yonetim/' + yol, o), env, {});
const post = (yol, govde) => istek(yol, { method: 'POST', headers: { origin: B, 'content-type': 'application/json' }, body: JSON.stringify(govde) });
const jsn = async (r) => ({ d: r.status, ...(await r.json()) });
const site = (yol, o = {}) => worker.fetch(new Request(B + yol, { redirect: 'manual', ...o }), env, {});
const form = (yol, alanlar, ek = {}) => site(yol, { method: 'POST', headers: { origin: B, 'content-type': 'application/x-www-form-urlencoded', ...ek }, body: new URLSearchParams(alanlar).toString() });
// Kod iste, e-postadaki kodla giriş yap; yanıtı döndürür.
const kodlaGir = async (yol) => { await form(yol + '/kod', {}); return form(yol + '/giris', { kod: sonKod() }); };
const cerezAl = async (yol) => ({ cookie: 'teklif_oturum=' + /teklif_oturum=([a-z0-9]+)/.exec((await kodlaGir(yol)).headers.get('set-cookie'))[1] });

// Şemayı kur (ilk istek), müşteri ve teklif hazırla
await istek('teklifler');
const z = new Date().toISOString();
db.ham.prepare("INSERT INTO musteriler (id, olusturma, guncelleme, kaynak, firma, ad, eposta, asama) VALUES ('m1', ?, ?, 'elle', 'Örnek Ltd', 'Ayşe Yılmaz', 'ayse@ornek.com', 'teklif')").run(z, z);
db.ham.prepare("INSERT INTO musteriler (id, olusturma, guncelleme, kaynak, firma, asama) VALUES ('m2', ?, ?, 'elle', 'E-postasız AŞ', 'teklif')").run(z, z);
const kalem = [{ ad: 'Google Reklam Yönetimi', adet: 1, birim_fiyat: 20000, tur: 'aylik' }];
const gelecek = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);

// --- Koşul alanları ---
let r = await jsn(await post('teklifler', { musteri_id: 'm1', baslik: 'Reklam paketi', gecerlilik: gelecek, kdv_orani: 20, kalemler: kalem, baslangic_tarihi: '2027-01-01', sozlesme_ay: 12, odeme_gunu: 5 }));
k('taslak koşullarla kaydedilir', r.d === 200 && !!r.id);
const tid = r.id;
let v = await jsn(await istek('teklifler/' + tid));
k('koşullar okunur (başlangıç, süre, ödeme günü)', v.teklif.baslangic_tarihi === '2027-01-01' && v.teklif.sozlesme_ay === 12 && v.teklif.odeme_gunu === 5);
r = await jsn(await post('teklifler', { musteri_id: 'm1', baslik: 'X', kalemler: kalem, odeme_gunu: 31 }));
k('ödeme günü 28\'den büyük reddedilir', r.d === 422 && /Ödeme günü/.test(r.hata));
r = await jsn(await post('teklifler', { musteri_id: 'm1', baslik: 'X', kalemler: kalem, baslangic_tarihi: '2027-02-30' }));
k('geçersiz başlangıç tarihi reddedilir', r.d === 422 && /Başlangıç/.test(r.hata));

// --- Bağlantı ---
r = await jsn(await post(`teklifler/${tid}/baglanti`, {}));
k('taslakta bağlantı hazırlanmaz (409)', r.d === 409);
await post(`teklifler/${tid}/gonderildi`, {});
r = await jsn(await post(`teklifler/${tid}/baglanti`, {}));
k('gönderilmiş teklifte bağlantı hazırlanır', r.d === 200 && /^https:\/\/idexya\.com\/teklif\/[a-z0-9]{32}$/.test(r.adres));
const adres1 = r.adres;
r = await jsn(await post(`teklifler/${tid}/baglanti`, {}));
k('ikinci çağrı aynı bağlantıyı verir', r.adres === adres1);
v = await jsn(await istek('teklifler/' + tid));
k('ayrıntıda bağlantı adresi var, ham anahtar alanı yok', v.baglanti && v.baglanti.adres === adres1 && !('musteri_anahtari' in v.teklif));

const t2 = (await jsn(await post('teklifler', { musteri_id: 'm2', baslik: 'E-postasız', kalemler: kalem }))).id;
await post(`teklifler/${t2}/gonderildi`, {});
r = await jsn(await post(`teklifler/${t2}/baglanti`, {}));
k('e-postası olmayan müşteride bağlantı hazırlanmaz, uyarı verilir', r.d === 422 && /e-posta/.test(r.hata));

// --- Müşteri sayfası: giriş öncesi ---
const yol = new URL(adres1).pathname;
r = await site(yol);
let sh = await r.text();
k('giriş öncesi 200, yalnız kod isteme düğmesi, adres maskeli', r.status === 200 && sh.includes('Kodu e-postama gönder') && sh.includes('a***@o***.com') && !sh.includes('ornek') && !sh.includes('Reklam paketi') && !sh.includes('Örnek Ltd'));
k('sayfayı açmak kod göndermez', gidenler.length === 0);
k('başlıklar: no-store, CSP betik yok, noindex', /no-store/.test(r.headers.get('cache-control')) && /default-src 'none'/.test(r.headers.get('content-security-policy')) && !/script-src/.test(r.headers.get('content-security-policy')) && sh.includes('noindex'));
k('sayfada betik yok', !/<script/i.test(sh));
r = await site('/teklif/' + 'a'.repeat(32));
sh = await r.text();
k('bilinmeyen anahtar: genel 404 metni', r.status === 404 && sh.includes('Bu bağlantı açılmıyor'));
r = await site('/teklif/kisa');
k('biçimsiz anahtar: 404', r.status === 404);
r = await site(yol, { method: 'POST' });
k('sayfa yoluna POST 405', r.status === 405);

// Başka kaynaktan form
r = await site(yol + '/giris', { method: 'POST', headers: { origin: 'https://kotu.example', 'content-type': 'application/x-www-form-urlencoded' }, body: 'kod=123456' });
k('başka kaynaktan giriş 403', r.status === 403);

// --- Kod gönderimi ---
r = await form(yol + '/kod', {});
sh = await r.text();
k('kod müşterinin e-postasına gider, sayfada kod alanı açılır', gidenler.length === 1 && gidenler[0].to === 'ayse@ornek.com' && /\d{6}/.test(gidenler[0].text) && sh.includes('6 haneli kod'));
k('veritabanında kodun kendisi yok, konu satırında kod yok', !db.ham.prepare('SELECT ozet FROM teklif_kod').all().some((x) => x.ozet.includes(sonKod())) && !/\d{6}/.test(gidenler[0].subject));
const ilkKod = sonKod();
await form(yol + '/kod', {});
k('yeni kod eskisini geçersiz kılar', (await (await form(yol + '/giris', { kod: ilkKod })).text()).includes('Kod eşleşmedi'));
await form(yol + '/kod', {});
r = await form(yol + '/kod', {});
k('15 dakikada 3 koddan fazlası gönderilmez', gidenler.length === 3 && (await r.text()).includes('çok fazla kod'));
const gecerliKod = sonKod();
db.ham.prepare("UPDATE teklif_kod SET zaman = '2000-01-01T00:00:00.000Z' WHERE kullanildi = 1").run();
db.ham.prepare("DELETE FROM teklif_giris").run();
db.ham.prepare("UPDATE teklif_kod SET bitis = '2000-01-01T00:00:00.000Z' WHERE kullanildi = 0").run();
k('süresi dolan kod geçmez', (await (await form(yol + '/giris', { kod: gecerliKod })).text()).includes('süresi doldu'));
db.ham.prepare("UPDATE teklif_kod SET zaman = '2000-01-01T00:00:00.000Z'").run();
db.ham.prepare("DELETE FROM teklif_giris").run();

// --- Kod başına deneme hakkı ve anahtar ---
await form(yol + '/kod', {});
const kd = sonKod(), yanlisKod = kd === '000000' ? '111111' : '000000';
for (let i = 0; i < 3; i++) await form(yol + '/giris', { kod: yanlisKod });
k('3 yanlıştan sonra kod doğru da olsa geçmez', (await (await form(yol + '/giris', { kod: kd })).text()).includes('Kod eşleşmedi'));
db.ham.prepare("UPDATE teklif_kod SET zaman = '2000-01-01T00:00:00.000Z'").run();
db.ham.prepare("DELETE FROM teklif_giris").run();
env.TEKLIF_KOD_ENABLED = 'false';
const once = gidenler.length;
r = await form(yol + '/kod', {});
k('anahtar kapalıyken kod gönderilmez', gidenler.length === once && (await r.text()).includes('Idexya ile iletişime geçin'));
env.TEKLIF_KOD_ENABLED = 'true';

// --- Yanlış giriş ve kilit ---
await form(yol + '/kod', {});
const k5 = sonKod();
for (let i = 0; i < 5; i++) await form(yol + '/giris', { kod: '000000' === k5 ? '111111' : '000000' });
r = await form(yol + '/giris', { kod: k5 });
sh = await r.text();
k('15 dakikada 5 yanlıştan sonra doğru kod da beklemeye alınır', r.status === 200 && sh.includes('Çok fazla yanlış deneme') && !r.headers.get('set-cookie'));
v = await jsn(await istek('teklifler/' + tid));
k('yönetici yanlış giriş sayısını görür', v.baglanti.yanlis_toplam === 5 && v.baglanti.yanlis_yakin === 5);
// Pencereyi geçmişe al
db.ham.prepare("UPDATE teklif_giris SET zaman = '2000-01-01T00:00:00.000Z'").run();

// --- Doğru giriş ---
db.ham.prepare("UPDATE teklif_kod SET zaman = '2000-01-01T00:00:00.000Z'").run();
await form(yol + '/kod', {});
const kGir = sonKod();
r = await form(yol + '/giris', { kod: kGir });
const cerez = r.headers.get('set-cookie') || '';
k('doğru giriş 303 ve çerez', r.status === 303 && r.headers.get('location') === yol && /HttpOnly/.test(cerez) && /Secure/.test(cerez) && /SameSite=Strict/.test(cerez) && cerez.includes('Path=' + yol));
const jeton = /teklif_oturum=([a-z0-9]+)/.exec(cerez)[1];
k('veritabanında jetonun kendisi yok', !db.ham.prepare('SELECT ozet FROM teklif_oturum').all().some((x) => x.ozet === jeton));
const ck = { cookie: 'teklif_oturum=' + jeton };
k('kod yalnız bir kez kullanılır', (await (await form(yol + '/giris', { kod: kGir })).text()).includes('Kod eşleşmedi'));
r = await site(yol, { headers: ck });
sh = await r.text();
k('oturumla teklif görünür (başlık, firma, kalem, koşullar)', sh.includes('Reklam paketi') && sh.includes('Örnek Ltd') && sh.includes('Google Reklam Yönetimi') && sh.includes('12 ay') && sh.includes('Ayın 5. günü') && sh.includes('Teklifi kabul ediyorum'));
k('ilk açılış müşteri günlüğüne yazılır', !!db.ham.prepare("SELECT 1 FROM kayitlar WHERE musteri_id = 'm1' AND baslik = 'Müşteri teklifi açtı'").get());
r = await site(yol, { headers: { cookie: 'teklif_oturum=' + 'b'.repeat(40) } });
k('sahte jeton giriş sayfasına döner', (await r.text()).includes('Kodu e-postama gönder'));

// --- Değişiklik isteği ---
r = await form(yol + '/degisiklik', { mesaj: 'Süre 6 ay olsun' }, ck);
k('değişiklik isteği 303', r.status === 303 && /s=degisiklik/.test(r.headers.get('location')));
v = await jsn(await istek('teklifler/' + tid));
k('değişiklik isteği kaydedilir, durum değişmez', v.teklif.degisiklik_istek === 'Süre 6 ay olsun' && v.teklif.durum === 'gonderildi');
r = await form(yol + '/degisiklik', { mesaj: 'TC 10000000146' }, ck);
k('kimlik numarası içeren metin reddedilir', (await r.text()).includes('IBAN numarası var'));

// --- IDOS köprüsü hazırlığı (sahte IDOS) ---
const olusturan = db.ham.prepare('SELECT olusturan FROM teklifler WHERE id = ?').get(tid).olusturan;
Object.assign(env, { IDOS_ORTAK_URL: 'http://localhost:9', IDOS_ORTAK_JETON: 'o'.repeat(40), ORTAK_YAZMA_JETON_PANEL: 'y'.repeat(40), YONETICILER: olusturan });
db.ham.prepare("UPDATE musteriler SET ana_kayit_id = 'idos-m1' WHERE id = 'm1'").run();
const idosIstekleri = [];
const asilFetch = globalThis.fetch;
globalThis.fetch = async (u, o = {}) => { const url = String(u); if (!url.startsWith('http://localhost:9')) return asilFetch(u, o); idosIstekleri.push({ url, govde: JSON.parse(o.body || 'null'), h: o.headers }); return new Response(JSON.stringify({ kimlik: 'soz-1', guncelleme: z }), { status: 201 }); };

// --- Kabul ---
r = await form(yol + '/kabul', { ad: 'Ayşe Yılmaz', unvan: 'Genel Müdür' }, ck);
k('onay kutusu olmadan kabul edilmez', (await r.text()).includes('yetkili olduğunuzu işaretleyin'));
r = await form(yol + '/kabul', { ad: 'A', onay: 'evet' }, ck);
k('ad soyad olmadan kabul edilmez', (await r.text()).includes('Adınızı ve soyadınızı'));
r = await form(yol + '/kabul', { ad: 'Ayşe Yılmaz', unvan: 'Genel Müdür', onay: 'evet' });
k('oturumsuz kabul yapılamaz', (await r.text()).includes('yeni kodla giriş'));
r = await form(yol + '/kabul', { ad: 'Ayşe Yılmaz', unvan: 'Genel Müdür', onay: 'evet' }, ck);
k('kabul 303', r.status === 303 && /s=kabul/.test(r.headers.get('location')));
v = await jsn(await istek('teklifler/' + tid));
k('teklif kabul, kabul eden ve içerik özeti saklanır', v.teklif.durum === 'kabul' && v.teklif.kabul_ad === 'Ayşe Yılmaz' && v.teklif.kabul_unvan === 'Genel Müdür' && /^[0-9a-f]{24}$/.test(v.teklif.kabul_ozet || ''));
const si = idosIstekleri.find((x) => x.url.endsWith('/api/ortak/v2/musteriler/idos-m1/sozlesmeler'));
k('kabulde IDOS\'a taslak sözleşme yazılır (hizmet, KDV hariç aylık kuruş, başlangıç, bitiş, ödeme günü)', !!si && si.govde.durum === 'taslak' && si.govde.baslangic === '2027-01-01' && si.govde.bitis === '2027-12-31' && si.govde.odeme_gunu === 5 && si.govde.aylik_ucret_kurus === 2000000 && si.govde.hizmetler === 'Google Reklam Yönetimi' && si.h['X-Idexya-Kullanici'] === olusturan.toLowerCase() && /^teklif-/.test(si.h['Idempotency-Key']));
k('IDOS sözleşme kimliği teklifte saklanır', db.ham.prepare('SELECT idos_sozlesme_id FROM teklifler WHERE id = ?').get(tid).idos_sozlesme_id === 'soz-1');
let yd = await jsn(await post(`teklifler/${tid}/idos-sozlesme`, {}));
k('yeniden dene ikinci kez yazmaz', yd.idos.durum === 'yazildi' && idosIstekleri.filter((x) => x.url.endsWith('/sozlesmeler')).length === 1);
k('müşteri aşaması Kazanıldı', db.ham.prepare("SELECT asama FROM musteriler WHERE id = 'm1'").get().asama === 'kazanildi');
k('günlükte kabul eden yazılı', !!db.ham.prepare("SELECT 1 FROM kayitlar WHERE musteri_id = 'm1' AND baslik = 'Teklif kabul edildi' AND detay LIKE '%Kabul eden: Ayşe Yılmaz, Genel Müdür%'").get());
k('işlem kaydı müşteri bağlantısı adına', !!db.ham.prepare("SELECT 1 FROM islem_kaydi WHERE islem = 'teklif_kabul' AND kim = 'Müşteri (teklif bağlantısı)'").get());
r = await site(yol + '?s=kabul', { headers: ck });
sh = await r.text();
k('kabul sonrası sayfa teşekkür eder, form yok', sh.includes('Kabulünüz kaydedildi') && !sh.includes('Teklifi kabul ediyorum'));
r = await form(yol + '/red', { mesaj: 'vazgeçtim' }, ck);
v = await jsn(await istek('teklifler/' + tid));
k('kabulden sonra ret yapılamaz', v.teklif.durum === 'kabul');

// --- Süresi dolmuş teklif ---
const t3 = (await jsn(await post('teklifler', { musteri_id: 'm1', baslik: 'Eski teklif', gecerlilik: '2020-01-01', kalemler: kalem }))).id;
await post(`teklifler/${t3}/gonderildi`, {});
const yol3 = new URL((await jsn(await post(`teklifler/${t3}/baglanti`, {}))).adres).pathname;
const c3 = await cerezAl(yol3);
sh = await (await site(yol3, { headers: c3 })).text();
k('süresi dolan teklif okunur ama kabul formu yok', sh.includes('geçerlilik süresi doldu') && !sh.includes('Teklifi kabul ediyorum'));
await form(yol3 + '/kabul', { ad: 'Ayşe Yılmaz', onay: 'evet' }, c3);
k('süresi dolan teklif kabul edilemez', (await jsn(await istek('teklifler/' + t3))).teklif.durum === 'gonderildi');

// --- Ret ve bağlantı yenileme ---
const t4 = (await jsn(await post('teklifler', { musteri_id: 'm1', baslik: 'Ret denemesi', gecerlilik: gelecek, kalemler: kalem }))).id;
await post(`teklifler/${t4}/gonderildi`, {});
const eski4 = (await jsn(await post(`teklifler/${t4}/baglanti`, {}))).adres;
const c4 = await cerezAl(new URL(eski4).pathname);
const yeni4 = (await jsn(await post(`teklifler/${t4}/baglanti`, { yenile: true }))).adres;
k('yenileme yeni bağlantı verir', yeni4 !== eski4);
k('eski bağlantı kapanır', (await site(new URL(eski4).pathname)).status === 404);
k('eski oturum yeni bağlantıda geçmez', (await (await site(new URL(yeni4).pathname, { headers: c4 })).text()).includes('Kodu e-postama gönder'));
const y4 = new URL(yeni4).pathname;
const c4b = await cerezAl(y4);
r = await form(y4 + '/red', { mesaj: 'Bütçe yok' }, c4b);
v = await jsn(await istek('teklifler/' + t4));
k('ret kaydedilir, neden saklanır', r.status === 303 && v.teklif.durum === 'red' && v.teklif.red_nedeni === 'Bütçe yok');

// --- Toplam yanlış sınırı: bağlantı kapanır ---
const t5 = (await jsn(await post('teklifler', { musteri_id: 'm1', baslik: 'Kilit', gecerlilik: gelecek, kalemler: kalem }))).id;
await post(`teklifler/${t5}/gonderildi`, {});
const y5 = new URL((await jsn(await post(`teklifler/${t5}/baglanti`, {}))).adres).pathname;
const an5 = y5.split('/').pop();
for (let i = 0; i < 30; i++) db.ham.prepare("INSERT INTO teklif_giris (teklif_id, anahtar, zaman) VALUES (?, ?, '2000-01-01T00:00:00.000Z')").run(t5, an5);
k('30 yanlıştan sonra bağlantı kapanır (genel 404)', (await site(y5)).status === 404);

// --- Panel alanında yol yok ---
const pr = await worker.fetch(new Request('https://panel.idexya.com' + yol, { redirect: 'manual' }), env, {});
k('panel alanında müşteri sayfası sunulmaz', pr.status !== 200 || !(await pr.text()).includes('Kodu e-postama gönder'));

// --- IDOS hatası: kabul durmaz, bekliyor, yeniden dene ---
globalThis.fetch = async (u, o = {}) => (String(u).startsWith('http://localhost:9') ? new Response('{}', { status: 503 }) : asilFetch(u, o));
const t6 = (await jsn(await post('teklifler', { musteri_id: 'm1', baslik: 'IDOS hata', gecerlilik: gelecek, kalemler: kalem, baslangic_tarihi: '2027-03-01' }))).id;
await post(`teklifler/${t6}/gonderildi`, {});
const y6 = new URL((await jsn(await post(`teklifler/${t6}/baglanti`, {}))).adres).pathname;
db.ham.prepare("UPDATE teklif_kod SET zaman = '2000-01-01T00:00:00.000Z'").run();
r = await form(y6 + '/kabul', { ad: 'Ayşe Yılmaz', onay: 'evet' }, await cerezAl(y6));
const s6 = db.ham.prepare('SELECT durum, idos_sozlesme_id, idos_sozlesme_hata FROM teklifler WHERE id = ?').get(t6);
k('IDOS yazamazsa kabul yine kaydedilir, hata görünür', s6.durum === 'kabul' && !s6.idos_sozlesme_id && /IDOS/.test(s6.idos_sozlesme_hata || ''));
// Önceki deneme aslında yazılmışsa (yanıt kayboldu) yeniden dene ikinci kayıt açmaz
let ikinciYazim = 0;
globalThis.fetch = async (u, o = {}) => { const url = String(u); if (!url.startsWith('http://localhost:9')) return asilFetch(u, o);
  if ((o.method || 'GET') === 'GET') return new Response(JSON.stringify({ sozlesmeler: [{ kimlik: 'soz-kayip', durum: 'taslak', baslangic: '2027-03-01', hizmetler: 'Google Reklam Yönetimi', aylik_ucret_kurus: 2000000 }] }), { status: 200 });
  ikinciYazim++; return new Response(JSON.stringify({ kimlik: 'soz-6' }), { status: 201 }); };
db.ham.prepare("UPDATE teklifler SET idos_sozlesme_zamani = '2000-01-01T00:00:00.000Z' WHERE id = ?").run(t6);
yd = await jsn(await post(`teklifler/${t6}/idos-sozlesme`, {}));
k('yanıtı kaybolan önceki yazım bulunur, ikinci sözleşme açılmaz', yd.idos.id === 'soz-kayip' && ikinciYazim === 0);
db.ham.prepare("UPDATE teklifler SET idos_sozlesme_id = NULL WHERE id = ?").run(t6);
globalThis.fetch = async (u, o = {}) => { const url = String(u); if (!url.startsWith('http://localhost:9')) return asilFetch(u, o);
  if ((o.method || 'GET') === 'GET') return new Response(JSON.stringify({ sozlesmeler: [] }), { status: 200 });
  return new Response(JSON.stringify({ kimlik: 'soz-6' }), { status: 201 }); };
db.ham.prepare("UPDATE teklifler SET idos_sozlesme_zamani = '2000-01-01T00:00:00.000Z' WHERE id = ?").run(t6);
yd = await jsn(await post(`teklifler/${t6}/idos-sozlesme`, {}));
k('yeniden dene sonra yazar', yd.idos.durum === 'yazildi' && yd.idos.id === 'soz-6');
globalThis.fetch = asilFetch;

// KVKK: kalem adında IBAN varsa IDOS'a yazılmaz
const t7 = (await jsn(await post('teklifler', { musteri_id: 'm1', baslik: 'KVKK', gecerlilik: gelecek, kalemler: [{ ad: 'Ödeme TR330006100519786457841326', adet: 1, birim_fiyat: 100, tur: 'aylik' }], baslangic_tarihi: '2027-03-01' }))).id;
if (t7) { await post(`teklifler/${t7}/gonderildi`, {}); await post(`teklifler/${t7}/kabul`, {});
  yd = await jsn(await post(`teklifler/${t7}/idos-sozlesme`, {}));
  k('kişisel veri içeren hizmet adı IDOS\'a gitmez', yd.idos && yd.idos.durum === 'bekliyor' && /kişisel veri/.test(yd.idos.hata)); }

if (h.length) { console.error(`\n${h.length} kontrol KALDI`); process.exit(1); }
console.log('\nTüm kontroller geçti.');
