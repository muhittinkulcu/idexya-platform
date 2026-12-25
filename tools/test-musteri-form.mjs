import { DatabaseSync } from 'node:sqlite';
import { build } from 'esbuild';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const paket = await build({ entryPoints: [new URL('../worker/index.js', import.meta.url).pathname], bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], write: false, logLevel: 'silent' });
const gecici = join(mkdtempSync(join(tmpdir(), 'musteri-form-')), 'worker.mjs');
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

// Kod iste, e-postadaki kodla giriş yap; yanıtı döndürür.
const kodlaGir = async (yol) => { await form(yol + '/kod', {}); return form(yol + '/giris', { kod: sonKod() }); };
const cerezAl = async (yol) => ({ cookie: 'teklif_oturum=' + /teklif_oturum=([a-z0-9]+)/.exec((await kodlaGir(yol)).headers.get('set-cookie'))[1] });

// Hazırlık: kabul edilmiş, bağlantılı teklif (Meta hizmeti var, Google yok)
await istek('teklifler');
const z = new Date().toISOString();
db.ham.prepare("INSERT INTO musteriler (id, olusturma, guncelleme, kaynak, firma, ad, eposta, telefon, asama) VALUES ('m1', ?, ?, 'elle', 'Örnek Mobilya', 'Ayşe Yılmaz', 'ayse@ornek.com', '+90 532 123 45 67', 'teklif')").run(z, z);
const gelecek = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
const tid = (await jsn(await post('teklifler', { musteri_id: 'm1', baslik: 'Sosyal medya', gecerlilik: gelecek, kalemler: [{ ad: 'Meta Reklam Yönetimi', adet: 1, birim_fiyat: 15000, tur: 'aylik' }] }))).id;
await post(`teklifler/${tid}/gonderildi`, {});
const yol = new URL((await jsn(await post(`teklifler/${tid}/baglanti`, {}))).adres).pathname;
const ck = await cerezAl(yol);
const fy = yol + '/form';

let r = await site(fy, { headers: ck });
k('kabul edilmemiş teklifte form açılmaz', r.status === 404);
await form(yol + '/kabul', { ad: 'Ayşe Yılmaz', onay: 'evet' }, ck);
let sh = await (await site(yol, { headers: ck })).text();
k('kabul sayfasında forma bağlantı var', sh.includes(fy) && sh.includes('Başlangıç formunu doldurun'));
r = await site(fy);
k('oturumsuz form giriş sayfasına yönlenir', r.status === 303 && r.headers.get('location') === yol);
r = await site(fy, { headers: ck });
k('form ilk eksik adıma yönlenir', r.status === 303 && r.headers.get('location') === fy + '/firma');
sh = await (await site(fy + '/firma', { headers: ck })).text();
k('ön dolum: firma, yetkili, telefon kart bilgisinden', sh.includes('value="Örnek Mobilya"') && sh.includes('value="Ayşe Yılmaz"') && sh.includes('Görüşmemizden aldık'));
k('sayfada betik yok', !/<script/i.test(sh));
sh = await (await site(fy + '/hesaplar', { headers: ck })).text();
k('teklife göre koşullu sorular: Meta var, Google yok', sh.includes('Meta Business numarası') && !sh.includes('Google Ads') && sh.includes('Şifre istemiyoruz'));

// Kaydet ve ilerle
r = await form(fy + '/firma', { firma_adi: 'Örnek Mobilya', yetkili: 'Ayşe Yılmaz', telefon: '+90 532 123 45 67', vergi_no: '123' }, ck);
sh = await r.text();
k('hatalı vergi no kaydedilmez, hata gösterilir', r.status === 200 && sh.includes('10 hanedir'));
r = await form(fy + '/firma', { firma_adi: 'Örnek Mobilya', yetkili: 'Ayşe Yılmaz', telefon: '+90 532 123 45 67', vergi_no: '1234567890', fatura_eposta: 'fatura@ornek.com' }, ck);
k('doğru adım kaydedilip sonrakine geçer', r.status === 303 && r.headers.get('location') === fy + '/hedef');
const satir = db.ham.prepare("SELECT deger, kaynak FROM form_yanit WHERE teklif_id = ? AND soru = 'firma_adi'").get(tid);
k('ön dolumla aynı yanıt kaynak on_dolum, değişen musteri', satir.kaynak === 'on_dolum' && db.ham.prepare("SELECT kaynak FROM form_yanit WHERE soru = 'vergi_no'").get().kaynak === 'musteri');
r = await form(fy + '/hedef', { ana_hedef: 'Uydurma' }, ck);
k('listede olmayan seçim reddedilir', (await r.text()).includes('Listeden seçin'));
r = await form(fy + '/hedef', { ana_hedef: 'Mağaza ziyareti', aylik_butce: '50.000 TL', hedef_ayrinti: 'IBAN TR330006100519786457841326' }, ck);
k('IBAN içeren yanıt kaydedilmez', (await r.text()).includes('IBAN'));
r = await form(fy + '/hedef', { ana_hedef: 'Mağaza ziyareti', aylik_butce: '50.000 TL' }, ck);
k('para tutarı rakama çevrilir', db.ham.prepare("SELECT deger FROM form_yanit WHERE soru = 'aylik_butce'").get().deger === '50000');
r = await form(fy + '/hesaplar', { meta_business: 'sifre: 1234' }, ck);
k('şifre yazılan yanıt kaydedilmez', (await r.text()).includes('şifre yazmayın'));
r = await form(fy + '/hesaplar', { meta_reklam: 'şifrem Abc123' }, ck);
k('çekimli şifre de reddedilir', (await r.text()).includes('şifre yazmayın'));
r = await form(fy + '/hedef', { ana_hedef: 'Mağaza ziyareti', aylik_butce: 'bilmiyorum' }, ck);
k('rakamsız tutar reddedilir', (await r.text()).includes('rakamla yazın'));
r = await form(fy + '/kitle', { geri: '1' }, ck);
k('Geri önceki adıma döner', r.headers.get('location') === fy + '/hedef');
r = await form(fy + '/firma', { firma_adi: "X" }, { ...ck, origin: "https://kotu.example" });
k('başka kaynaktan POST 403', r.status === 403);

// Kontrol ve gönder
r = await form(fy + '/kontrol', {}, ck);
sh = await r.text();
k('zorunlu eksikken gönderilmez', sh.includes('Hedef bölge'));
await form(fy + '/kitle', { hedef_bolge: 'Ankara: Çankaya' }, ck);
const once = gidenler.length;
r = await form(fy + '/kontrol', {}, ck);
k('gönderim 303', r.status === 303 && /s=gonderildi/.test(r.headers.get('location')));
k('gönderim zamanı ve müşteri günlüğü', !!db.ham.prepare('SELECT form_gonderim FROM teklifler WHERE id = ?').get(tid).form_gonderim && !!db.ham.prepare("SELECT 1 FROM kayitlar WHERE baslik = 'Müşteri başlangıç formunu gönderdi'").get());
db.ham.prepare("UPDATE teklifler SET form_gonderim = NULL WHERE id = ?").run(tid);
const eskiT = await site(fy + '/firma', { headers: ck }); // t okundu sayılır; gönderim araya giriyor
db.ham.prepare("UPDATE teklifler SET form_gonderim = ? WHERE id = ?").run(z, tid);
r = await form(fy + '/firma', { firma_adi: 'Değişti', yetkili: 'A B', telefon: '1' }, ck);
k('gönderilen form değiştirilemez', db.ham.prepare("SELECT deger FROM form_yanit WHERE soru = 'firma_adi'").get().deger === 'Örnek Mobilya');
sh = await (await site(fy + '/kontrol', { headers: ck })).text();
k('kontrol sayfası salt okunur, teşekkür eder', sh.includes('Formunuz bize ulaştı') && !sh.includes('Formu gönder'));

// Başka teklifin oturumu bu formu açmaz
const t2r = await jsn(await post('teklifler', { musteri_id: 'm1', baslik: 'Diğer', gecerlilik: gelecek, kalemler: [{ ad: 'Web sitesi', adet: 1, birim_fiyat: 1000, tur: "aylik" }] })); const t2 = t2r.id;
await post(`teklifler/${t2}/gonderildi`, {});
const yol2 = new URL((await jsn(await post(`teklifler/${t2}/baglanti`, {}))).adres).pathname;
db.ham.prepare("UPDATE teklif_kod SET zaman = '2000-01-01T00:00:00.000Z'").run();
const ck2 = await cerezAl(yol2);
k('başka teklifin oturumu bu formda geçmez', (await site(fy + '/firma', { headers: ck2 })).status === 303);

// --- IDOS'a aktarım (teklifFormGonder) ---
k('IDOS kurulu değilken gönderim bekliyor olarak işaretlenir', db.ham.prepare('SELECT form_idos_durum FROM teklifler WHERE id = ?').get(tid).form_idos_durum === 'bekliyor');
const olusturan = db.ham.prepare('SELECT olusturan FROM teklifler WHERE id = ?').get(tid).olusturan;
Object.assign(env, { IDOS_ORTAK_URL: 'http://localhost:9', IDOS_ORTAK_JETON: 'o'.repeat(40), ORTAK_YAZMA_JETON_PANEL: 'y'.repeat(40), YONETICILER: olusturan });
db.ham.prepare("UPDATE musteriler SET ana_kayit_id = 'idos-m1' WHERE id = 'm1'").run();
db.ham.prepare("UPDATE teklifler SET idos_sozlesme_id = 'soz-1', form_idos_zamani = NULL WHERE id = ?").run(tid);
const idos = [];
const asilFetch = globalThis.fetch;
let telefonRed = true;
globalThis.fetch = async (u, o = {}) => {
  const url = String(u); if (!url.startsWith('http://localhost:9')) return asilFetch(u, o);
  const govde = o.body ? JSON.parse(o.body) : null; idos.push({ url, yontem: o.method, govde, h: o.headers });
  const yanit = (d, v) => new Response(JSON.stringify(v), { status: d });
  if (o.method === 'POST' && url.endsWith('/form')) return yanit(200, { durum: 'taslak', surum: 1, sorular: { firma_adi: { ad: 'Marka adı' }, telefon: { ad: 'Telefon' }, hedef_bolge: { ad: 'Hedef bölge' }, ana_hedef: { ad: 'Ana hedef' } } });
  if (o.method === 'PATCH') { if (telefonRed && govde.yanitlar.telefon) return yanit(422, { detail: 'Yanıt geçersiz: Telefon' }); return yanit(200, { durum: 'taslak', surum: 2 }); }
  if (o.method === 'POST' && url.endsWith('/form/gonder')) return yanit(200, { durum: 'gonderildi', surum: 3 });
  return yanit(404, {});
};
let yd = await jsn(await post(`teklifler/${tid}/idos-form`, {}));
const yamalar = idos.filter((x) => x.yontem === 'PATCH');
k('yönetici "Yeniden dene": form IDOS onayına gönderilir', yd.idos && yd.idos.durum === 'gonderildi' && idos.at(-1).url.endsWith('/sozlesmeler/soz-1/form/gonder') && idos.at(-1).govde.surum === 2);
k('köprü imzalı ve teklifi hazırlayan adına yazar', idos.every((x) => x.h['X-Idexya-Imza'] && x.h['X-Idexya-Kullanici'] === olusturan.toLowerCase()) && idos[0].url.includes('/musteriler/idos-m1/'));
k('IDOS\'un sormadığı yanıt gönderilmez', yamalar.length && !Object.keys(yamalar[0].govde.yanitlar).some((x) => !['firma_adi', 'telefon', 'hedef_bolge', 'ana_hedef'].includes(x)));
k('IDOS\'un reddettiği yanıt atlanır ve not edilir', yamalar.length === 2 && !yamalar[1].govde.yanitlar.telefon && /Telefon/.test(db.ham.prepare('SELECT form_idos_hata FROM teklifler WHERE id = ?').get(tid).form_idos_hata || ''));
const say = idos.length;
yd = await jsn(await post(`teklifler/${tid}/idos-form`, {}));
k('gönderilmiş form yeniden yazılmaz', yd.idos.durum === 'gonderildi' && idos.length === say);
db.ham.prepare("UPDATE teklifler SET form_idos_durum = NULL, form_idos_zamani = NULL WHERE id = ?").run(tid);
globalThis.fetch = async (u, o = {}) => (String(u).startsWith('http://localhost:9') ? new Response('{}', { status: 503 }) : asilFetch(u, o));
yd = await jsn(await post(`teklifler/${tid}/idos-form`, {}));
k('IDOS yazamazsa bekliyor ve neden', yd.idos.durum === 'bekliyor' && /geçici/.test(yd.idos.hata));
yd = await jsn(await post(`teklifler/${tid}/idos-form`, {}));
k('hatadan sonra hemen yeniden denenebilir (sürüyor dönmez)', yd.idos.durum === 'bekliyor');
const gunluk = db.ham.prepare("SELECT COUNT(*) n FROM kayitlar WHERE baslik LIKE 'Başlangıç formu IDOS%'").get().n;
yd = await jsn(await post(`teklifler/${tid}/idos-form`, {}));
k('aynı hata günlüğü şişirmez', db.ham.prepare("SELECT COUNT(*) n FROM kayitlar WHERE baslik LIKE 'Başlangıç formu IDOS%'").get().n === gunluk);
db.ham.prepare("UPDATE teklifler SET form_idos_zamani = ? WHERE id = ?").run(new Date().toISOString(), tid);
yd = await jsn(await post(`teklifler/${tid}/idos-form`, {}));
k('süren gönderim varken ikinci deneme sürüyor döner', yd.idos.durum === 'suruyor');
globalThis.fetch = asilFetch;
const td = await jsn(await istek(`teklifler/${tid}`));
k('teklif ayrıntısı form durumunu taşır', 'form_idos_durum' in td.teklif && 'form_idos_hata' in td.teklif);

// Ön dolum: yalnız IDOS kaydındaki unvan, web sitesi ve Instagram; iç not taşıyabilen alanlar ve başka müşterinin kaydı görünmez
const { belirtme } = await import('../worker/form-musteri.js');
k('sayı ekleri okunuşa göre', [0, 1, 2, 3, 6, 9, 10, 17, 20, 23].map(belirtme).join(' ') === "0'ı 1'i 2'si 3'ü 6'sı 9'u 10'u 17'si 20'si 23'ü");
sh = await (await site(fy + '/kontrol', { headers: ck })).text();
k('kontrol sayfasında bütçe Türkçe biçimde', sh.includes('50.000 TL'));
db.ham.prepare("UPDATE teklif_kod SET zaman = '2000-01-01T00:00:00.000Z'").run();
await form(yol2 + '/kabul', { ad: 'Ayşe Yılmaz', onay: 'evet' }, ck2);
const kayitEkle = (id, ad) => db.ham.prepare("INSERT INTO ana_musteri (musteri_id, marka, durum, veri, guncelleme, cekim, parti) VALUES (?, ?, 'aktif', ?, ?, ?, 'tek')")
  .run(id, ad, JSON.stringify({ unvan: ad + ' A.Ş.', web_sitesi: `https://${id}.example/`, sosyal: { instagram: `https://www.instagram.com/${id}` }, ana_hedef: 'iç not' }), z, z);
k('IDOS kaydı yoksa form boş alanla açılır', (await site(yol2 + '/form/hesaplar', { headers: ck2 })).status === 200);
kayitEkle('idos-m1', 'Örnek'); kayitEkle('idos-m2', 'Başka');
const s1 = await (await site(yol2 + '/form/firma', { headers: ck2 })).text(), s2 = await (await site(yol2 + '/form/hesaplar', { headers: ck2 })).text(), s3 = await (await site(yol2 + '/form/hedef', { headers: ck2 })).text();
k('unvan, web sitesi ve Instagram kayıttan önerilir', s1.includes('value="Örnek A.Ş."') && s2.includes('https://idos-m1.example/') && s2.includes('instagram.com/idos-m1') && s2.includes('Kayıtlarımızdan aldık'));
k('iç not ve başka müşterinin kaydı görünmez', !s3.includes('iç not') && ![s1, s2, s3].some((x) => /Başka|idos-m2/.test(x)));

// Biçim kuralları IDOS ile aynı (girişte düzeltilir)
const { dogrula } = await import(gecici).then(() => import('../worker/form-musteri.js'));
const S = (id, tur = 'metin') => ({ id, tur });
k('Instagram @ad tam adrese çevrilir', dogrula(S('instagram'), '@ornek.mobilya').deger === 'https://www.instagram.com/ornek.mobilya');
k('web sitesine https eklenir', dogrula(S('web_sitesi'), 'ornek.com').deger === 'https://ornek.com');
k('vergi no boşluksuz saklanır', dogrula(S('vergi_no'), '123 456 7890').deger === '1234567890');
k('Meta numarası yalnız rakam', !!dogrula(S('meta_reklam'), 'act_123').hata && dogrula(S('meta_reklam'), '1234 5678').deger === '12345678');
k('uzun marka adı reddedilir', !!dogrula(S('firma_adi'), 'a'.repeat(201)).hata);

if (h.length) { console.error(`\n${h.length} kontrol KALDI`); process.exit(1); }
console.log('\nTüm kontroller geçti.');
