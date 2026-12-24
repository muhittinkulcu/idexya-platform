// Üyelik modülü: talep bildirimi, adres doğrulama, şifremi unuttum, karar haberi, davet e-postası, bilgi güncelleme.
// Sunucu gerekmez: D1 yerine node:sqlite. Kullanım: node tools/test-uyelik.mjs
import { DatabaseSync } from 'node:sqlite';
import { build } from 'esbuild';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const paket = await build({ entryPoints: [new URL('../worker/index.js', import.meta.url).pathname], bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], write: false, logLevel: 'silent' });
const gecici = join(mkdtempSync(join(tmpdir(), 'uyelik-')), 'worker.mjs');
writeFileSync(gecici, paket.outputFiles[0].text);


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
const ASSETS = { async fetch() { return new Response('yok', { status: 404 }); } };
// Her kurulum ayrı veritabanı: acik=false iken UYE_EPOSTA_ENABLED tanımsızdır (canlının varsayılanı).
async function kur(acik) {
  const worker = (await import(`${gecici}?${acik}`)).default; // şema bir kez kurulur; ikinci veritabanı ayrı modül ister
  const db = sahteD1(), giden = [], bekleyen = [], durum = { bozuk: false };
  const env = { DB: db, ASSETS, YEREL_GIRIS: 'evet', ...(acik ? { UYE_EPOSTA_ENABLED: 'true' } : {}), EPOSTA: { async send(m) { if (durum.bozuk) throw new Error('gönderim kapalı'); giden.push(m); return { messageId: 'x' }; } } };
  const ctx = { waitUntil: (p) => bekleyen.push(p) };
  let ip = 0; // her istek ayrı adresten: saatlik kayıt sınırı (5) bu testin konusu değil
  const cagir = async (yol, govde, cerez, kok = B, adr = null) => {
    const r = await worker.fetch(new Request(kok + yol, govde === undefined ? { headers: cerez ? { cookie: cerez } : {} } : { method: 'POST', headers: { 'cf-connecting-ip': adr || '10.0.0.' + ++ip, origin: kok, 'content-type': 'application/json', ...(cerez ? { cookie: cerez } : {}) }, body: JSON.stringify(govde) }), env, ctx);
    await Promise.all(bekleyen.splice(0));
    const c = /__Host-idx_oturum=([\w-]+)/.exec(r.headers.get('set-cookie') || '');
    return { d: r.status, cerez: c ? '__Host-idx_oturum=' + c[1] : null, ...(await r.json()) };
  };
  const uye = (yol, g, c, adr) => cagir('/api/uye/' + yol, g, c, B, adr);
  const yon = (yol, g, kok) => cagir('/api/yonetim/' + yol, g, null, kok);
  const satir = (e) => db.ham.prepare('SELECT * FROM uyeler WHERE eposta = ?').get(e);
  const jeton = (m) => /#([\w-]{30,})/.exec(m.text)[1];
  const eskit = () => db.ham.prepare("UPDATE uye_eposta SET zaman = '2026-01-01T00:00:00.000Z'").run();
  const bekle = async () => { await yon('uyeler'); db.ham.prepare("INSERT OR REPLACE INTO ayarlar (anahtar, deger, guncelleme, guncelleyen) VALUES ('bildirim_eposta', 'ekip@idexya.test', '2026', 't')").run(); };
  return { db, env, giden, durum, uye, yon, satir, jeton, eskit, bekle };
}
const S = 'GucluSifre2026', KISI = 'ayse@ornek.com';
const talep = (eposta, ek = {}) => ({ ad: 'Ayşe Yılmaz', eposta, sifre: S, kvkk: true, ...ek });

// --- Anahtar kapalı: üyeye e-posta yok, ekibe haber var, onay eskisi gibi ---
{
  const o = await kur(false); await o.bekle();
  let r = await o.uye('kayit', talep(KISI));
  k('kapalı: kayıt alınır, doğrulama istenmez', r.ok && r.dogrulama === false);
  k('kapalı: yalnız ekibe bildirim gider', o.giden.length === 1 && o.giden[0].to === 'ekip@idexya.test' && o.giden[0].text.includes('/members?id='));
  r = await o.uye('sifre-unuttum', { eposta: KISI });
  k('kapalı: şifremi unuttum info@ adresine yönlendirir', r.d === 409 && r.hata.includes('info@idexya.com'));
  r = await o.yon(`uyeler/${o.satir(KISI).id}/durum`, { durum: 'onayli', haber: true });
  k('kapalı: doğrulanmamış üye onaylanabilir, haber gitmez', r.ok && r.haber === null && o.giden.length === 1);
  r = await o.yon('portal/davetler', { eposta: 'd@ornek.com', gonder: true });
  k('kapalı: davet e-postası reddedilir ve davet oluşmaz', r.d === 409 && o.db.ham.prepare('SELECT COUNT(*) AS n FROM davetler').get().n === 0);
}

// --- Anahtar açık ---
const o = await kur(true); await o.bekle();
let r = await o.uye('kayit', talep(KISI, { ad: 'Kazandınız! http://kotu.example', firma: 'http://kotu.example' }));
let m = o.giden.at(-1);
k('doğrulama e-postası üyeye gider, ekibe henüz haber yok', r.dogrulama === true && o.giden.length === 1 && m.to === KISI && m.text.includes('https://idexya.com/eposta-dogrula#'));
k('e-postada kullanıcının yazdığı metin yok', !(m.text + m.html + m.subject).includes('kotu.example'));
const j1 = o.jeton(m), id = o.satir(KISI).id;
k('jetonun kendisi saklanmaz', !JSON.stringify(o.db.ham.prepare('SELECT * FROM uye_dogrulama').all()).includes(j1));
r = await o.yon(`uyeler/${id}/durum`, { durum: 'onayli' });
k('doğrulanmamış talep onaylanamaz', r.d === 409 && o.satir(KISI).durum === 'bekliyor');
r = await o.uye('eposta-dogrula', { jeton: j1 });
k('bağlantı tek başına yetmez', r.d === 401 && !o.satir(KISI).eposta_dogrulandi);
r = await o.uye('eposta-dogrula', { jeton: j1, sifre: 'YanlisSifre1' });
k('yanlış şifreyle doğrulanmaz', r.d === 401 && !o.satir(KISI).eposta_dogrulandi);
await o.uye('kayit', talep('baska@ornek.com'));
const baska = (await o.uye('giris', { eposta: 'baska@ornek.com', sifre: S })).cerez;
r = await o.uye('eposta-dogrula', { jeton: j1 }, baska);
k('başka hesabın oturumu doğrulayamaz', r.d === 401 && !o.satir(KISI).eposta_dogrulandi);
o.giden.length = 0;
r = await o.uye('eposta-dogrula', { jeton: j1, sifre: S });
k('doğru şifreyle doğrulanır ve oturum açılır', r.ok && !!r.cerez && !!o.satir(KISI).eposta_dogrulandi);
k('doğrulanınca ekibe haber gider', o.giden.length === 1 && o.giden[0].to === 'ekip@idexya.test');
k('bağlantı ikinci kez kullanılamaz', (await o.uye('eposta-dogrula', { jeton: j1, sifre: S })).d === 410);
const cerez = r.cerez;

r = await o.yon(`uyeler/${id}/durum`, { durum: 'onayli', haber: true });
k('onay haberi üyeye gider', r.haber === 'gonderildi' && o.giden.at(-1).to === KISI && o.giden.at(-1).subject === 'Üyeliğiniz onaylandı');
let n = o.giden.length;
r = await o.yon(`uyeler/${id}/durum`, { durum: 'onayli', haber: true });
k('aynı duruma ikinci basış yeniden e-posta göndermez', r.ok && o.giden.length === n);
await o.yon(`uyeler/${id}/durum`, { durum: 'askida' });
k('işaretlenmeyen haber gitmez', o.giden.length === n);
await o.uye('sifre-unuttum', { eposta: KISI });
k('askıdaki üyeye şifre bağlantısı gitmez', o.giden.length === n);
await o.yon(`uyeler/${id}/durum`, { durum: 'onayli' });

// Yeniden kayıt ve adres sızdırmama
o.eskit(); n = o.giden.length;
const kayitli = await o.uye('kayit', talep(KISI)), kayitsiz = await o.uye('kayit', talep('yeni@ornek.com'));
k('kayıtlı ve kayıtsız adreste yanıt aynı', JSON.stringify(kayitli) === JSON.stringify(kayitsiz));
k('kayıtlı üyeye "zaten üyesiniz" gider', o.giden.some((x, i) => i >= n && x.to === KISI && x.text.includes('/giris')));
const a = await o.uye('sifre-unuttum', { eposta: KISI }), sm = o.giden.at(-1); n = o.giden.length;
const b = await o.uye('sifre-unuttum', { eposta: 'hic-yok@ornek.com' });
k('şifremi unuttum yanıtı aynı, kayıtsıza e-posta gitmez', JSON.stringify(a) === JSON.stringify(b) && o.giden.length === n);

// Şifre yenileme
const eskiAdmin = await o.yon(`uyeler/${id}/sifre-baglantisi`, {}, 'http://panel.localhost');
k('yöneticinin bağlantısı site adresindedir', /^http:\/\/localhost\/sifre-yenile#/.test(eskiAdmin.adres));
r = await o.uye('sifre-yenile', { jeton: o.jeton(sm), sifre: 'YeniSifre2027' });
k('e-postadaki bağlantıyla şifre yenilenir', sm.text.includes('/sifre-yenile#') && r.ok);
k('eski oturum kapanır', (await o.uye('ben', undefined, cerez)).uye === null);
k('öteki yenileme bağlantısı da kapanır', (await o.uye('sifre-yenile', { jeton: eskiAdmin.adres.split('#')[1], sifre: 'BaskaSifre2028' })).d === 410);
k('yeni şifreyle giriş', (await o.uye('giris', { eposta: KISI, sifre: 'YeniSifre2027' })).ok);

// Başkasının adresiyle açılan hesap: adres sahibi şifresini e-postayla yeniler, adres böyle doğrulanır
o.giden.length = 0; o.eskit();
await o.uye('sifre-unuttum', { eposta: 'baska@ornek.com' });
await o.uye('sifre-yenile', { jeton: o.jeton(o.giden[0]), sifre: 'SahibiBenim2026' });
k('e-postadan yenileme adresi doğrular, ilk şifre geçmez', !!o.satir('baska@ornek.com').eposta_dogrulandi && (await o.uye('giris', { eposta: 'baska@ornek.com', sifre: S })).d === 401);
const yid = o.satir('yeni@ornek.com').id, el = await o.yon(`uyeler/${yid}/sifre-baglantisi`, {});
await o.uye('sifre-yenile', { jeton: el.adres.split('#')[1], sifre: S });
k('yöneticinin elle ilettiği bağlantı adresi doğrulamaz', !o.satir('yeni@ornek.com').eposta_dogrulandi);

// Gönderim sınırı, süre, gönderim hatası
o.eskit(); o.giden.length = 0;
const yc = (await o.uye('giris', { eposta: 'yeni@ornek.com', sifre: S })).cerez;
const ard = []; for (let i = 0; i < 4; i++) ard.push((await o.uye('dogrulama-gonder', {}, yc)).d);
k('15 dakikada en çok 3 e-posta', ard.join() === '200,200,200,429' && o.giden.length === 3);
o.db.ham.prepare("UPDATE uye_dogrulama SET bitis = '2026-01-01' WHERE uye_id = ?").run(yid);
k('süresi dolan bağlantı geçmez', (await o.uye('eposta-dogrula', { jeton: o.jeton(o.giden[2]) }, yc)).d === 410);
o.eskit(); r = await o.yon(`uyeler/${yid}/dogrulama-gonder`, {});
r = await o.uye('eposta-dogrula', { jeton: o.jeton(o.giden.at(-1)) }, yc);
k('yöneticinin gönderdiği doğrulama, açık oturumda şifresiz tamamlanır', r.ok && !!o.satir('yeni@ornek.com').eposta_dogrulandi);
o.durum.bozuk = true;
r = await o.uye('kayit', talep('hata@ornek.com'));
k('e-posta gidemezse kayıt yine alınır ve hata panelde görünür', r.ok && !!o.satir('hata@ornek.com') && !!o.db.ham.prepare("SELECT 1 FROM ayarlar WHERE anahtar = 'eposta_son_hata'").get());
o.durum.bozuk = false;

// Bilgiler ve ticari ileti izni
const kc = (await o.uye('giris', { eposta: KISI, sifre: 'YeniSifre2027' })).cerez;
await o.uye('bilgi-guncelle', { ad: 'Ayşe Demir', firma: 'Örnek', telefon: '', iys: true }, kc);
const izin = o.satir(KISI).iys_zamani;
await o.uye('bilgi-guncelle', { ad: 'Ayşe Demir', firma: 'Örnek', telefon: '', iys: false }, kc);
k('üye bilgisini ve iletişim iznini değiştirir', o.satir(KISI).ad === 'Ayşe Demir' && !!izin && o.satir(KISI).iys_izni === 0);
k('izin değişikliği geçmişte yazılı', o.db.ham.prepare("SELECT detay FROM islem_kaydi WHERE islem = 'uye_bilgi' AND hedef = ?").all(id).some((x) => x.detay.includes('geri alındı')));
k('oturumsuz bilgi güncellenemez', (await o.uye('bilgi-guncelle', { ad: 'X' })).d === 401);

// Davet
o.giden.length = 0;
r = await o.yon('portal/davetler', { eposta: 'davetli@ornek.com', gonder: true });
m = o.giden[0];
k('davet e-postayla gider, bağlantı ekrana dönmez', r.gonderildi === true && !r.adres && m.to === 'davetli@ornek.com');
r = await o.uye('kayit', talep('davetli@ornek.com', { davet: /#davet=([\w-]+)/.exec(m.text)[1] }));
k('e-postayla davet edilen onaylı ve doğrulanmış açılır', r.onayli && !!o.satir('davetli@ornek.com').eposta_dogrulandi);
r = await o.yon('portal/davetler', { eposta: 'elle@ornek.com' }, 'http://panel.localhost');
k('elle iletilen davet bağlantısı site adresindedir', /^http:\/\/localhost\/uye-ol\/#davet=/.test(r.adres));
await o.uye('kayit', talep('elle@ornek.com', { davet: /#davet=([\w-]+)/.exec(r.adres)[1] }));
k('elle iletilen davette adres ayrıca doğrulanır', !o.satir('elle@ornek.com').eposta_dogrulandi && o.giden.at(-1).to === 'elle@ornek.com');

// --- Güvenlik incelemesi (24 Ara 2026): sınırlar, yarışlar, yedek ---
{
  const { readFileSync } = await import('node:fs');
  const say = (l, d) => l.filter((x) => x.d === d).length;
  const coklu = (n, f) => Promise.all(Array.from({ length: n }, (_, i) => f(i)));
  o.db.ham.exec('DELETE FROM uye_eposta; DELETE FROM giris_denemeleri'); o.giden.length = 0;
  let l = await coklu(20, (i) => o.uye('kayit', talep(`es${i}@ornek.com`), null, '203.0.113.9'));
  k('aynı adresten eşzamanlı 20 kayıtta yalnız 5’i geçer', say(l, 200) === 5 && say(l, 429) === 15 && o.giden.filter((x) => x.to.startsWith('es')).length === 5);
  l = []; for (let i = 0; i < 8; i++) l.push(await o.uye('kayit', talep(`v6${i}@ornek.com`), null, `2001:db8:1:2::${i + 1}`));
  k('aynı IPv6 ağı (/64) tek adres sayılır', say(l, 200) === 5);
  k('başka IPv6 ağı etkilenmez', (await o.uye('kayit', talep('v6b@ornek.com'), null, '2001:db8:1:3::1')).ok);
  l = await coklu(12, () => o.uye('kayit', talep('ayni-anda@ornek.com')));
  k('aynı yeni adrese eşzamanlı kayıtta yanıt hep aynı, tek üye oluşur', say(l, 200) === 12 && o.db.ham.prepare("SELECT COUNT(*) AS n FROM uyeler WHERE eposta = 'ayni-anda@ornek.com'").get().n === 1);

  // Yarış: giriş eski şifreyi doğrularken şifre değişirse oturum açılmaz.
  const gercek = o.db.prepare; let degisti = false;
  o.db.prepare = (sql) => { if (!degisti && /INTO oturumlar/.test(sql)) { degisti = true; o.db.ham.prepare("UPDATE uyeler SET sifre_ozet = 'yeni' WHERE id = ?").run(yid); } return gercek(sql); };
  const eskiOzet = o.satir('yeni@ornek.com').sifre_ozet;
  r = await o.uye('giris', { eposta: 'yeni@ornek.com', sifre: S }); o.db.prepare = gercek;
  k('şifre değişirken eski şifreyle oturum açılamaz', degisti && r.d === 401 && !r.cerez);
  o.db.ham.prepare('UPDATE uyeler SET sifre_ozet = ? WHERE id = ?').run(eskiOzet, yid);
  l = []; for (let i = 0; i < 22; i++) l.push(await o.uye('giris', { eposta: 'yeni@ornek.com', sifre: S }, null, '203.0.113.20'));
  k('başarılı giriş de sınırlıdır', say(l, 200) === 20 && l.at(-1).d === 429);

  // Şifre kotası: dışarıdan tüketilen kota yöneticiyi, kararı ve doğrulamayı durdurmaz.
  o.db.ham.exec('DELETE FROM uye_eposta');
  l = []; for (let i = 0; i < 6; i++) l.push(await o.uye('sifre-unuttum', { eposta: KISI }, null, '203.0.113.30'));
  k('aynı yerden aynı adrese günde en çok 4 istek', say(l, 200) === 4 && l.at(-1).d === 429);
  const yok = []; for (let i = 0; i < 6; i++) yok.push(await o.uye('sifre-unuttum', { eposta: 'hic-yok@ornek.com' }, null, '203.0.113.31'));
  k('kayıtsız adreste sınır yanıtı da aynı', yok.map((x) => x.d).join() === l.map((x) => x.d).join());
  k('dışarıdan dolan kota yöneticinin gönderimini durdurmaz', (await o.yon(`uyeler/${id}/sifre-eposta`, {})).ok && (await o.yon(`uyeler/${id}/durum`, { durum: 'askida', haber: true })).haber === 'gonderildi');
  await o.yon(`uyeler/${id}/durum`, { durum: 'onayli' });
  const ek = o.db.ham.prepare("INSERT INTO uye_eposta (id, uye_id, tur, zaman) VALUES (?, ?, 'dogrulama', ?)");
  for (let i = 0; i < 60; i++) ek.run('g' + i, 'x' + i, new Date().toISOString());
  n = o.giden.length;
  await o.uye('kayit', talep('tavan1@ornek.com')); await o.uye('kayit', talep('tavan2@ornek.com'));
  k('genel tavan dolunca üyeye gitmez, ekip bir kez uyarılır', !o.giden.slice(n).some((x) => x.to.startsWith('tavan')) && o.giden.slice(n).filter((x) => x.to === 'ekip@idexya.test').length === 1);

  // Başkası üyenin şifre değiştirmesini kilitleyemez; bilgi güncelleme sınırlıdır.
  for (let i = 0; i < 6; i++) await o.uye('giris', { eposta: 'sifre:' + KISI, sifre: 'yanlis' });
  const c2 = (await o.uye('giris', { eposta: KISI, sifre: 'YeniSifre2027' })).cerez;
  k('girişten şifre değiştirme kilitlenemez', (await o.uye('sifre-degistir', { eski: 'YeniSifre2027', yeni: 'YeniSifre2028' }, c2)).ok);
  l = []; for (let i = 0; i < 22; i++) l.push(await o.uye('bilgi-guncelle', { ad: 'Ad ' + i }, c2));
  k('bilgi güncelleme saatte 20 ile sınırlı', say(l, 200) === 20 && l.at(-1).d === 429);
  const yedek = readFileSync(new URL('../worker/yedek.js', import.meta.url), 'utf8');
  k('doğrulama özetleri ve gönderim sayımı yedeğe girmez', /HARIC = new Set\([^)]*'uye_dogrulama', 'uye_eposta'/.test(yedek));
  const { uyeEpostaAcik } = await import('../worker/uye-eposta.js').catch(() => ({}));
  k('robot doğrulaması yoksa üyelik e-postaları açılmaz', !!uyeEpostaAcik && !uyeEpostaAcik({ UYE_EPOSTA_ENABLED: 'true', EPOSTA: {} }) && uyeEpostaAcik({ UYE_EPOSTA_ENABLED: 'true', EPOSTA: {}, TURNSTILE_SECRET: 'x' }));
}

console.log(h.length ? 'SORUNLAR:\n' + h.join('\n') : 'Tüm kontroller geçti.');
process.exit(h.length ? 1 : 0);
