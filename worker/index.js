// Idexya Platform sunucu tarafı: talep formu ve yönetim paneli API'si.
// Statik sayfalar Workers Static Assets'ten gelir; bu dosya yalnız /api/* ve /yonetim* için çalışır.
import { videoYanit } from './video.js';
import { createRemoteJWKSet } from 'jose';
import { ONYUKLEME_YOL, onyuklemeYaniti, onyuklemeBasligi } from './onyukleme.js';
import { jetonDogrula, jetonEposta, kaynakIzinli, yerelGiris } from './erisim.js';
import { kisiRolAcik, kisiYetki } from './kisi-rol.js';
import { temelAyar, osAlaniMi, istekAyir, yanitOnekle, osYoluIzinli, kapiDenetle, siteKoku } from './temel-yol.js';
import { uyeApi, yonetimUyeApi } from './uye.js';
import { icerikApi, icerikSayfasi, yonetimIcerikApi } from './icerik.js';
import { asistanApi, yonetimAsistanApi } from './asistan.js';
import { GUVENLIK_BASLIKLARI, json, hata, simdi, kimlik, kirp, semaKur, ozet, islemYaz } from './ortak.js';
import { yonetimReklamApi, reklamCek, reklamKurulu } from './reklam.js';
import { saklamaUygula } from './saklama.js';
import { bultenApi, yonetimBultenApi } from './bulten.js';
import { bultenSayfasi, bultenSitemap, yonetimHaftalikBultenApi } from './haftalik-bulten.js';
import { temaApi, yonetimTemaApi } from './tema-ayar.js';
import { bannerApi, yonetimBannerApi } from './banner.js';
import { instagramApi, yonetimInstagramApi, akisKurulu, akisCek } from './instagram.js';
import { medyaApi, yonetimSistemApi } from './sistem.js';
import { yonetimYayinApi } from './yayin.js';
import { yonetimTeklifApi } from './teklif.js';
import { yonetimTeklifDosyaApi, teklifDosyasiYukle } from './teklif-dosya.js';
import { yonetimBelgeSablonApi, sablonGorselYukle } from './belge-sablon.js';
import { yonetimBelgeDosyaApi, belgeDosyasiYukle } from './belge-dosya.js';
import { yonetimCrmApi } from './crm.js';
import { yonetimAnaKayitApi, anaKayitEsitle, anaKayitKurulu } from './ana-kayit.js';
import { yonetimTekKayitApi, tekKayitGonder, yonetimTeklifIdosApi } from './tek-kayit.js';
import { yonetimEtiketApi } from './etiket.js';
import { yonetimPortalApi } from './portal.js';
import { denetimCalistir, yonetimDenetimApi } from './denetim.js';
import { olcumAl, yonetimOlcumApi } from './olcum.js';
import { yonetimGorevApi } from './gorev.js';
import { yonetimBelgeApi } from './belge.js';
import { uyeMusteriApi, yonetimMusteriAlaniApi } from './musteri-alani.js';
import { yonetimEnvanterApi } from './envanter.js';
import { yonetimYedekApi, yedekAl, yedekKurulu } from './yedek.js';
import { yonetimSiteSaglikApi, siteSaglikCron } from './site-saglik.js';
import { yonetimDonusumApi, reklamTemizle, talepReklamSorgu } from './donusum.js';
import { ekibeBildir, yonetimEpostaApi } from './eposta.js';
import { yonetimMuhasebeApi } from './muhasebe.js';
import { referansSayfasi } from './referans.js';
import { teklifMusteriSayfasi } from './teklif-musteri.js';
import { panelAlani, panelKoku, eskiYol, SAYFALAR, eskiPanelOsHedefi } from './panel-yollar.js';
import { eskiAramayiCevir } from '../src/data/panel-parametre.js';
import { anaParam } from '../src/data/musteri-secim.js';

const ASAMA_ADI = { yeni: 'Yeni', gorusme: 'Görüşülüyor', teklif: 'Teklif gönderildi', goruldu: 'Teklif görüldü', kazanildi: 'Kazanıldı', kaybedildi: 'Kaybedildi' };
const ASAMALAR = Object.keys(ASAMA_ADI);
const ALAN_ADI = { firma: 'Firma', ad: 'Yetkili kişi', eposta: 'E-posta', telefon: 'Telefon', sektor: 'Sektör', paket: 'Paket', deger: 'Tahmini değer' };
// --- Kimlik doğrulama (Cloudflare Access) ---
// Varsayılan kapalıdır: TEAM_DOMAIN ve POLICY_AUD tanımlı değilse yönetim paneli açılmaz.
// Yerel geliştirmede yalnız localhost'ta ve YEREL_GIRIS=evet iken açılır.
let jwks = null;
// POLICY_AUD virgülle birden çok değer alabilir (geçişte eski panel + yeni os uygulaması); doğrulama worker/erisim.js.
async function yonetici(istek, env) {
  const url = new URL(istek.url);
  if (yerelGiris(url, env)) return { eposta: 'yerel@gelistirme' };
  if (!env.TEAM_DOMAIN || !env.POLICY_AUD) return null;
  const jeton = istek.headers.get('cf-access-jwt-assertion');
  if (!jeton) return null;
  try {
    jwks = jwks || createRemoteJWKSet(new URL(`${env.TEAM_DOMAIN}/cdn-cgi/access/certs`));
  } catch (e) {
    return null;
  }
  // KISI_ROL_IDOS kapalı (varsayılan): yalnız YONETICILER listesi. Açık: rol IDOS'tan (worker/kisi-rol.js), liste acil yedek.
  if (!kisiRolAcik(env)) return await jetonDogrula(jeton, env, jwks);
  return await kisiYetki(env, await jetonEposta(jeton, env, jwks));
}

// --- Herkese açık: talep formu ---
async function talepAl(istek, env) {
  const tip = istek.headers.get('content-type') || '';
  if (!tip.includes('application/json')) return hata('Geçersiz istek', 415);
  const boy = Number(istek.headers.get('content-length') || 0);
  if (boy > 20000) return hata('İstek çok büyük', 413);
  let g;
  try { const ham = await istek.text(); if (ham.length > 20000) return hata('İstek çok büyük', 413); g = JSON.parse(ham); } catch (e) { return hata('Geçersiz istek', 400); }
  if (!g || typeof g !== 'object' || Array.isArray(g)) return hata('Geçersiz istek', 400);
  if (g.web_adresi_tekrar) return json({ ok: true }); // tuzak alan doluysa robot: sessizce kabul et, kaydetme
  const ad = kirp(g.ad, 120), eposta = kirp(g.eposta, 160).toLowerCase(), telefon = kirp(g.telefon, 40);
  if (!ad) return hata('Ad soyad gerekli', 422);
  if (!eposta && !telefon) return hata('E-posta veya telefon gerekli', 422);
  if (eposta && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(eposta)) return hata('E-posta adresi geçersiz', 422);
  if (g.kvkk !== true) return hata('KVKK onayı gerekli', 422);

  const ip = istek.headers.get('cf-connecting-ip') || 'yerel';
  const ipOzet = await ozet(ip + (env.IP_TUZ || 'idexya'));
  await semaKur(env.DB);
  const son = await env.DB.prepare("SELECT COUNT(*) AS n FROM talepler WHERE ip_ozet = ? AND olusturma > ?").bind(ipOzet, new Date(Date.now() - 10 * 60 * 1000).toISOString()).first();
  if (son && son.n >= 5) return hata('Çok fazla deneme. Lütfen biraz sonra tekrar deneyin.', 429);

  let dogrulama = 'yapilandirilmadi';
  if (env.TURNSTILE_SECRET) {
    const f = new FormData();
    f.append('secret', env.TURNSTILE_SECRET); f.append('response', kirp(g.turnstile, 4096)); f.append('remoteip', ip);
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: f });
    const s = await r.json().catch(() => ({}));
    if (!s.success) return hata('Robot doğrulaması başarısız. Sayfayı yenileyip tekrar deneyin.', 403);
    dogrulama = 'gecti';
  }
  const ek = {};
  ['site', 'alan', 'paket', 'sihirbaz', 'not', 'sohbet'].forEach((k) => { if (g[k]) ek[k] = typeof g[k] === 'string' ? kirp(g[k], 1000) : JSON.stringify(g[k]).slice(0, 2000); });
  const kaynak = ['iletisim', 'analiz', 'paket', 'sihirbaz', 'asistan'].includes(g.kaynak) ? g.kaynak : 'form';
  const talepId = kimlik();
  // Reklam tıklama kimlikleri yalnız istemci pazarlama çerezi iznini bildirdiyse gelir (src/scripts/reklam-iz.js).
  const reklam = g.pazarlama_izni === true ? reklamTemizle(g.reklam) : null;
  await env.DB.batch([env.DB.prepare(`INSERT INTO talepler (id, olusturma, kaynak, sayfa, ad, firma, eposta, telefon, konu, mesaj, ek, iys_izni, ip_ozet, dogrulama)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(talepId, simdi(), kaynak, kirp(g.sayfa, 200), ad, kirp(g.firma, 160), eposta || null, telefon || null,
    kirp(g.konu, 120), kirp(g.mesaj, 4000), JSON.stringify(ek), g.iys === true ? 1 : 0, ipOzet, dogrulama),
    ...(reklam ? [talepReklamSorgu(env.DB, talepId, reklam)] : [])]);
  const KAYNAK_ADI = { iletisim: 'İletişim formu', analiz: 'Ücretsiz analiz formu', paket: 'Paket teklif formu', sihirbaz: 'Paket sihirbazı', asistan: 'Yapay zekâ asistanı', form: 'Site formu' };
  await ekibeBildir(env, `Yeni talep: ${ad}${kirp(g.firma, 160) ? ' · ' + kirp(g.firma, 160) : ''}`, [['Kaynak', KAYNAK_ADI[kaynak] || kaynak], ['Ad', ad], ['Firma', kirp(g.firma, 160) || '—'],
    ['E-posta', eposta || '—'], ['Telefon', telefon || '—'], ['Konu', kirp(g.konu, 120) || '—'], ['Mesaj', kirp(g.mesaj, 1500) || '—'], ['Sayfa', kirp(g.sayfa, 200) || '—']],
    { metin: 'Panelde aç', yol: '/leads?tab=new' }, eposta || undefined);
  return json({ ok: true });
}

// --- Yönetim API'si ---
// izinli: yalnız os alanındaki istekte [https://<os alanı>] (worker/erisim.js); diğer alanlarda boş, yalnız aynı köken.
async function yonetimApi(istek, env, yol, kim, izinli = []) {
  const db = env.DB;
  await semaKur(db);
  const yontem = istek.method;
  if (yontem !== 'GET' && !kaynakIzinli(istek, izinli)) return hata('Geçersiz kaynak', 403);
  // Teklif PDF yükleme çok parçalı gövdeyle gelir (en fazla 20 MB); JSON gövde okunmadan önce ayrılır.
  if (yol === 'teklif-dosyalari' && yontem === 'POST') return await teklifDosyasiYukle(istek, env, kim);
  // Şablon sayfa görseli de çok parçalı gelir (JPG/PNG, en fazla 8 MB).
  const sg = yontem === 'POST' && yol.match(/^belge-sablonlari\/([\w-]{1,40})\/gorsel$/);
  if (sg) return await sablonGorselYukle(istek, env, kim, sg[1]);
  // Şablondan üretilen belge PDF'i (en fazla 20 MB)
  if (yol === 'belge-dosyalari' && yontem === 'POST') return await belgeDosyasiYukle(istek, env, kim);
  let govde = {};
  if (yontem === 'POST') {
    const ham = await istek.text();
    if (ham.length > 300000) return hata('İstek çok büyük', 413);
    try { govde = JSON.parse(ham || '{}'); } catch (e) { return hata('Geçersiz istek', 400); }
    if (!govde || typeof govde !== 'object' || Array.isArray(govde)) return hata('Geçersiz istek', 400);
  }

  if (yol === 'ozet' && yontem === 'GET') {
    // Ortak müşteri seçimi (?ana=<IDOS client_id>, src/data/musteri-secim.js): CRM kartına bağlı sayılar yalnız o ana kayda
    // bağlı kartlardan (musteriler.ana_kayit_id) hesaplanır. Müşteriye bağı olmayan alanlar (site talepleri, üyeler,
    // yorumlar, reklam çekimi) ajans geneli kalır; hangisinin süzüldüğü yanıttaki `suzgec` alanında yazar. Geçersiz değer = süzgeçsiz.
    const ana = anaParam(new URL(istek.url)), kosul = ana ? ' AND ana_kayit_id = ?' : '', p = ana ? [ana] : [];
    const [t, m, a, k, u, yo, de, rc] = await db.batch([
      db.prepare("SELECT durum, COUNT(*) AS n FROM talepler GROUP BY durum"),
      db.prepare(`SELECT COUNT(*) AS n, SUM(CASE WHEN asama NOT IN ('kazanildi','kaybedildi') THEN COALESCE(deger,0) ELSE 0 END) AS hat FROM musteriler WHERE arsiv IS NULL${kosul}`).bind(...p),
      db.prepare(`SELECT asama, COUNT(*) AS n FROM musteriler WHERE arsiv IS NULL${kosul} GROUP BY asama`).bind(...p),
      db.prepare(`SELECT k.zaman, k.tur, k.baslik, k.kim, m.firma, m.ad, m.id AS musteri_id FROM kayitlar k JOIN musteriler m ON m.id = k.musteri_id${ana ? ' WHERE m.ana_kayit_id = ?' : ''} ORDER BY k.zaman DESC LIMIT 12`).bind(...p),
      db.prepare("SELECT durum, COUNT(*) AS n FROM uyeler GROUP BY durum"),
      db.prepare("SELECT COUNT(*) AS n FROM yorumlar WHERE durum = 'bekliyor'"),
      ana
        ? db.prepare("SELECT COUNT(*) AS n FROM destek_talepleri d JOIN musteriler m ON m.id = d.musteri_id WHERE d.durum = 'acik' AND m.ana_kayit_id = ?").bind(ana)
        : db.prepare("SELECT COUNT(*) AS n FROM destek_talepleri WHERE durum = 'acik'"),
      db.prepare('SELECT zaman, durum FROM reklam_cekim ORDER BY zaman DESC LIMIT 1')
    ]);
    const TUM = ['talepler', 'musteri', 'asamalar', 'sonKayitlar', 'uyeler', 'bekleyenYorum', 'bekleyenDestek', 'reklam'];
    const SUZULEN = ['musteri', 'asamalar', 'sonKayitlar', 'bekleyenDestek'];
    const suzgec = ana ? { ana, suzulen: SUZULEN, suzulmeyen: TUM.filter((x) => !SUZULEN.includes(x)) } : { ana: null, suzulen: [], suzulmeyen: TUM };
    return json({ ok: true, kim: kim.eposta, talepler: t.results, musteri: m.results[0], asamalar: a.results, sonKayitlar: k.results, uyeler: u.results, bekleyenYorum: yo.results[0].n, bekleyenDestek: de.results[0].n, reklam: { kurulu: reklamKurulu(env), son: rc.results[0] || null }, suzgec });
  }
  if (yol === 'grafik' && yontem === 'GET') {
    // Genel bakış grafikleri; yalnız okuma. Gün ve saatler İstanbul saatine göre (UTC+3, Türkiye yaz saati uygulamıyor). Spam sayılmaz.
    const once = (gun) => new Date(Date.now() - gun * 86400000).toISOString();
    const [gun, isi, sayfa, donem, mgun, asama, bekleyen] = await db.batch([
      db.prepare("SELECT date(olusturma, '+3 hours') AS gun, kaynak, COUNT(*) AS n FROM talepler WHERE durum != 'spam' AND olusturma >= ? GROUP BY gun, kaynak").bind(once(181)),
      db.prepare("SELECT CAST(strftime('%w', olusturma, '+3 hours') AS INTEGER) AS hg, CAST(strftime('%H', olusturma, '+3 hours') AS INTEGER) AS saat, COUNT(*) AS n FROM talepler WHERE durum != 'spam' AND olusturma >= ? GROUP BY hg, saat").bind(once(90)),
      db.prepare("SELECT COALESCE(NULLIF(sayfa, ''), '(bilinmiyor)') AS sayfa, COUNT(*) AS n FROM talepler WHERE durum != 'spam' AND olusturma >= ? GROUP BY 1 ORDER BY n DESC LIMIT 8").bind(once(30)),
      db.prepare("SELECT CASE WHEN olusturma >= ? THEN 'simdi' ELSE 'once' END AS donem, durum, COUNT(*) AS n FROM talepler WHERE olusturma >= ? GROUP BY donem, durum").bind(once(30), once(60)),
      db.prepare("SELECT date(olusturma, '+3 hours') AS gun, COUNT(*) AS n FROM musteriler WHERE olusturma >= ? GROUP BY gun").bind(once(61)),
      db.prepare("SELECT asama, COUNT(*) AS n, COALESCE(SUM(deger), 0) AS deger FROM musteriler WHERE arsiv IS NULL GROUP BY asama"),
      db.prepare("SELECT COUNT(*) AS n, MIN(olusturma) AS en_eski FROM talepler WHERE durum = 'yeni' AND olusturma < ?").bind(once(1))
    ]);
    return json({ ok: true, bugun: new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10), gunluk: gun.results, isi: isi.results, sayfalar: sayfa.results,
      donem: donem.results, musteriGunluk: mgun.results, asamalar: asama.results, bekleyen24: bekleyen.results[0] });
  }
  if (yol === 'talepler' && yontem === 'GET') {
    const r = await db.prepare("SELECT * FROM talepler ORDER BY olusturma DESC LIMIT 200").all();
    return json({ ok: true, talepler: r.results });
  }
  let m = yol.match(/^talepler\/([\w-]+)\/(crm|spam|geri)$/);
  if (m && yontem === 'POST') {
    const t = await db.prepare('SELECT * FROM talepler WHERE id = ?').bind(m[1]).first();
    if (!t) return hata('Talep bulunamadı', 404);
    if (m[2] === 'spam' || m[2] === 'geri') {
      await db.prepare('UPDATE talepler SET durum = ? WHERE id = ?').bind(m[2] === 'spam' ? 'spam' : 'yeni', t.id).run();
      await islemYaz(db, kim.eposta, m[2] === 'spam' ? 'talep_spam' : 'talep_geri', t.id);
      return json({ ok: true });
    }
    if (t.musteri_id) return json({ ok: true, musteri_id: t.musteri_id });
    // Aynı e-posta veya telefonla kayıtlı müşteri varsa yeni kart açılmaz, mevcut karta eklenir.
    let mus = null;
    if (t.eposta) mus = await db.prepare('SELECT id FROM musteriler WHERE eposta = ?').bind(t.eposta).first();
    if (!mus && t.telefon) mus = await db.prepare('SELECT id FROM musteriler WHERE telefon = ?').bind(t.telefon).first();
    const z = simdi();
    const ek = JSON.parse(t.ek || '{}');
    const sorgular = [];
    let mid = mus && mus.id;
    if (!mid) {
      mid = kimlik();
      sorgular.push(db.prepare(`INSERT INTO musteriler (id, olusturma, guncelleme, firma, ad, eposta, telefon, kaynak, asama, paket, sorumlu) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'yeni', ?, ?)`)
        .bind(mid, z, z, t.firma || null, t.ad, t.eposta, t.telefon, t.kaynak, ek.paket || null, kim.eposta));
      sorgular.push(db.prepare('INSERT INTO kayitlar (id, musteri_id, zaman, tur, baslik, detay, kim) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(kimlik(), mid, z, 'sistem', 'Müşteri kartı oluşturuldu', null, kim.eposta));
    }
    const detay = [t.konu, t.mesaj, ek.paket ? 'Paket: ' + ek.paket : '', ek.site ? 'Site: ' + ek.site : ''].filter(Boolean).join(' · ');
    sorgular.push(db.prepare('INSERT INTO kayitlar (id, musteri_id, zaman, tur, baslik, detay, kim) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(kimlik(), mid, t.olusturma, 'talep', 'Talep geldi · ' + t.kaynak, detay, 'Web sitesi'));
    sorgular.push(db.prepare("UPDATE talepler SET durum = 'crm', musteri_id = ? WHERE id = ?").bind(mid, t.id));
    // Arşivdeki karta yeni talep gelirse kart arşivden çıkar (gözden kaçmasın) ve günlüğe yazılır.
    if (mus) sorgular.push(db.prepare("INSERT INTO kayitlar (id, musteri_id, zaman, tur, baslik, detay, kim) SELECT ?, id, ?, 'sistem', 'Yeni talep geldiği için arşivden çıkarıldı', NULL, ? FROM musteriler WHERE id = ? AND arsiv IS NOT NULL").bind(kimlik(), z, kim.eposta, mid));
    sorgular.push(db.prepare('UPDATE musteriler SET guncelleme = ?, arsiv = NULL WHERE id = ?').bind(z, mid));
    await db.batch(sorgular);
    await islemYaz(db, kim.eposta, 'talep_crm', t.id, mid);
    // Yeni kart anında IDOS'ta aday olur (tek kayıt K2); gönderilemezse kart yerelde "bekliyor" kalır.
    const idos = mus ? null : await tekKayitGonder(env, mid, kim);
    return json({ ok: true, musteri_id: mid, mevcut: !!mus, idos });
  }
  if (yol === 'musteriler' && yontem === 'GET') {
    const u = new URL(istek.url), arsiv = u.searchParams.get('arsiv') === '1';
    // Üst alandaki ortak müşteri seçimi (?ana=<IDOS client_id>, src/data/musteri-secim.js): yalnız o ana kayda bağlı kartlar.
    const ana = anaParam(u), kosul = ana ? ' AND ana_kayit_id = ?' : '', p = ana ? [ana] : [];
    const [r, n] = await db.batch([
      db.prepare(`SELECT id, firma, ad, eposta, telefon, asama, deger, paket, kaynak, guncelleme, arsiv, ana_kayit_id FROM musteriler WHERE arsiv IS ${arsiv ? 'NOT ' : ''}NULL${kosul} ORDER BY guncelleme DESC LIMIT 500`).bind(...p),
      db.prepare(`SELECT COUNT(*) AS n FROM musteriler WHERE arsiv IS NOT NULL${kosul}`).bind(...p)
    ]);
    return json({ ok: true, musteriler: r.results, arsivde: n.results[0].n, ana: ana || null });
  }
  // Toplu işlem (toplu seçim kuralı): aşama değiştir, arşivle, arşivden çıkar. Silme yoktur; her kart günlüğüne işlenir.
  if (yol === 'musteriler/toplu' && yontem === 'POST') {
    const ids = Array.isArray(govde.ids) ? [...new Set(govde.ids.filter((x) => typeof x === 'string' && /^[\w-]{1,64}$/.test(x)))] : [];
    if (!ids.length || ids.length > 500) return hata('1 ile 500 arasında kart seçin', 422);
    const islem = govde.islem, z = simdi();
    let set, baslik, detay = null;
    if (islem === 'asama') {
      if (!ASAMALAR.includes(govde.asama)) return hata('Geçersiz aşama', 422);
      set = ['asama = ?', [govde.asama]]; baslik = 'Aşama değişti (toplu)'; detay = ASAMA_ADI[govde.asama];
    } else if (islem === 'arsivle') { set = ['arsiv = ?', [z]]; baslik = 'Arşivlendi (toplu)'; }
    else if (islem === 'arsivden_cikar') { set = ['arsiv = NULL', []]; baslik = 'Arşivden çıkarıldı (toplu)'; }
    else return hata('Geçersiz işlem', 422);
    const liste = JSON.stringify(ids);
    // Yalnız gerçekten değişecek kartlar günlüğe yazılır.
    const kosul = islem === 'asama' ? 'asama != ?' : islem === 'arsivle' ? 'arsiv IS NULL' : 'arsiv IS NOT NULL';
    const kp = islem === 'asama' ? [govde.asama] : [];
    const sonuc = await db.batch([
      db.prepare(`INSERT INTO kayitlar (id, musteri_id, zaman, tur, baslik, detay, kim) SELECT lower(hex(randomblob(16))), id, ?, 'sistem', ?, ?, ? FROM musteriler WHERE id IN (SELECT value FROM json_each(?)) AND ${kosul}`).bind(z, baslik, detay, kim.eposta, liste, ...kp),
      db.prepare(`UPDATE musteriler SET ${set[0]}, guncelleme = ? WHERE id IN (SELECT value FROM json_each(?)) AND ${kosul}`).bind(...set[1], z, liste, ...kp)
    ]);
    const n = sonuc[1].meta ? sonuc[1].meta.changes : null;
    await islemYaz(db, kim.eposta, 'musteri_toplu_' + islem, null, `${n} kart${detay ? ' · ' + detay : ''}`);
    return json({ ok: true, degisen: n });
  }
  if (yol === 'musteriler' && yontem === 'POST') {
    const ad = kirp(govde.ad, 120), firma = kirp(govde.firma, 160), eposta = kirp(govde.eposta, 160).toLowerCase(), telefon = kirp(govde.telefon, 40);
    if (!ad && !firma) return hata('Firma veya kişi adı gerekli', 422);
    if (eposta && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(eposta)) return hata('E-posta adresi geçersiz', 422);
    let var_ = null;
    if (eposta) var_ = await db.prepare('SELECT id FROM musteriler WHERE eposta = ?').bind(eposta).first();
    if (!var_ && telefon) var_ = await db.prepare('SELECT id FROM musteriler WHERE telefon = ?').bind(telefon).first();
    if (var_) return json({ ok: true, musteri_id: var_.id, mevcut: true });
    const mid = kimlik(), z = simdi();
    await db.batch([
      db.prepare(`INSERT INTO musteriler (id, olusturma, guncelleme, firma, ad, eposta, telefon, kaynak, asama, sorumlu) VALUES (?, ?, ?, ?, ?, ?, ?, 'elle', 'yeni', ?)`).bind(mid, z, z, firma || null, ad || null, eposta || null, telefon || null, kim.eposta),
      db.prepare('INSERT INTO kayitlar (id, musteri_id, zaman, tur, baslik, detay, kim) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(kimlik(), mid, z, 'sistem', 'Müşteri kartı elle oluşturuldu', null, kim.eposta)
    ]);
    await islemYaz(db, kim.eposta, 'musteri_olustur', mid);
    const idos = await tekKayitGonder(env, mid, kim);
    return json({ ok: true, musteri_id: mid, mevcut: false, idos });
  }
  m = yol.match(/^musteriler\/([\w-]+)$/);
  if (m && yontem === 'GET') {
    const mus = await db.prepare('SELECT * FROM musteriler WHERE id = ?').bind(m[1]).first();
    if (!mus) return hata('Müşteri bulunamadı', 404);
    const k = await db.prepare('SELECT * FROM kayitlar WHERE musteri_id = ? ORDER BY zaman DESC LIMIT 300').bind(m[1]).all();
    return json({ ok: true, musteri: mus, kayitlar: k.results });
  }
  m = yol.match(/^musteriler\/([\w-]+)\/(not|asama|bilgi)$/);
  if (m && yontem === 'POST') {
    const mus = await db.prepare('SELECT * FROM musteriler WHERE id = ?').bind(m[1]).first();
    if (!mus) return hata('Müşteri bulunamadı', 404);
    const z = simdi();
    if (m[2] === 'not') {
      const tur = ['not', 'gorusme', 'eposta', 'gorev'].includes(govde.tur) ? govde.tur : 'not';
      const metin = kirp(govde.metin, 4000);
      if (!metin) return hata('Not boş olamaz', 422);
      await db.batch([
        db.prepare('INSERT INTO kayitlar (id, musteri_id, zaman, tur, baslik, detay, kim) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(kimlik(), mus.id, z, tur, { not: 'Not eklendi', gorusme: 'Görüşme notu', eposta: 'E-posta notu', gorev: 'Görev' }[tur], metin, kim.eposta),
        db.prepare('UPDATE musteriler SET guncelleme = ? WHERE id = ?').bind(z, mus.id)
      ]);
    }
    if (m[2] === 'asama') {
      if (!ASAMALAR.includes(govde.asama)) return hata('Geçersiz aşama', 422);
      await db.batch([
        db.prepare('UPDATE musteriler SET asama = ?, guncelleme = ? WHERE id = ?').bind(govde.asama, z, mus.id),
        db.prepare('INSERT INTO kayitlar (id, musteri_id, zaman, tur, baslik, detay, kim) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(kimlik(), mus.id, z, 'sistem', 'Aşama değişti', (ASAMA_ADI[mus.asama] || mus.asama) + ' → ' + ASAMA_ADI[govde.asama], kim.eposta)
      ]);
    }
    if (m[2] === 'bilgi') {
      const alanlar = { firma: 160, ad: 120, eposta: 160, telefon: 40, sektor: 80, paket: 160 };
      if (typeof govde.eposta === 'string' && govde.eposta.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(govde.eposta.trim())) return hata('E-posta adresi geçersiz', 422);
      if (typeof govde.eposta === 'string') govde.eposta = govde.eposta.trim().toLowerCase();
      // Yalnız gerçekten değişen alanlar yazılır ve günlüğe işlenir.
      const deg = Object.keys(alanlar).filter((a) => typeof govde[a] === 'string' && (kirp(govde[a], alanlar[a]) || null) !== (mus[a] || null));
      let deger = govde.deger === undefined ? undefined : govde.deger === null || govde.deger === '' ? null : Number.isFinite(Number(govde.deger)) ? Math.max(0, Math.round(Number(govde.deger))) : 'hata';
      if (deger === 'hata') return hata('Değer yalnız rakam olmalı', 422);
      if (deger !== undefined && deger === (mus.deger ?? null)) deger = undefined;
      if (!deg.length && deger === undefined) return json({ ok: true, degisen: [] });
      const set = deg.map((a) => `${a} = ?`).concat(deger !== undefined ? ['deger = ?'] : []).concat(['guncelleme = ?']).join(', ');
      const deg2 = deg.map((a) => kirp(govde[a], alanlar[a]) || null).concat(deger !== undefined ? [deger] : []).concat([z]);
      await db.batch([
        db.prepare(`UPDATE musteriler SET ${set} WHERE id = ?`).bind(...deg2, mus.id),
        db.prepare('INSERT INTO kayitlar (id, musteri_id, zaman, tur, baslik, detay, kim) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(kimlik(), mus.id, z, 'sistem', 'Bilgiler güncellendi', deg.concat(deger !== undefined ? ['deger'] : []).map((a) => ALAN_ADI[a]).join(', '), kim.eposta)
      ]);
    }
    await islemYaz(db, kim.eposta, 'musteri_' + m[2], mus.id);
    return json({ ok: true });
  }
  const uyeYaniti = (await yonetimUyeApi(db, yontem, yol, govde, kim, env, istek.url)) || (await yonetimIcerikApi(db, yontem, yol, govde, kim)) || (await yonetimAsistanApi(db, yontem, yol)) || (await yonetimReklamApi(db, env, yontem, yol, kim, govde)) || (await yonetimBultenApi(db, yontem, yol, govde, kim)) || (await yonetimHaftalikBultenApi(db, yontem, yol, govde, kim)) || (await yonetimTemaApi(db, yontem, yol, govde, kim, istek)) || (await yonetimBannerApi(db, yontem, yol, govde, kim, istek)) || (await yonetimInstagramApi(db, env, yontem, yol, govde, kim)) || (await yonetimSistemApi(db, env, yontem, yol, govde, kim)) || (await yonetimYayinApi(db, env, istek, yontem, yol, govde, kim)) || (await yonetimTeklifIdosApi(db, env, yontem, yol, kim)) || (await yonetimTeklifApi(db, yontem, yol, govde, kim)) || (await yonetimTeklifDosyaApi(db, env, yontem, yol, govde, kim)) || (await yonetimBelgeSablonApi(db, env, yontem, yol, govde, kim)) || (await yonetimBelgeDosyaApi(db, env, yontem, yol, govde, kim)) || (await yonetimEtiketApi(db, yontem, yol, govde, kim, new URL(istek.url))) || (await yonetimTekKayitApi(db, env, yontem, yol, govde, kim)) || (await yonetimAnaKayitApi(db, env, yontem, yol, kim, govde)) || (await yonetimCrmApi(db, env, yontem, yol, govde, kim)) || (await yonetimPortalApi(db, yontem, yol, govde, kim, env, istek.url)) || (await yonetimDenetimApi(db, env, istek, yontem, yol, kim)) || (await yonetimOlcumApi(db, yontem, yol))
    || (await yonetimGorevApi(db, yontem, yol, govde, kim)) || (await yonetimMusteriAlaniApi(db, env, yontem, yol, govde, kim)) || (await yonetimEnvanterApi(db, yontem, yol, govde, kim)) || (await yonetimYedekApi(db, env, yontem, yol, kim)) || (await yonetimSiteSaglikApi(db, env, yontem, yol, govde, kim, new URL(istek.url))) || (await yonetimDonusumApi(db, yontem, yol, govde, kim, istek)) || (await yonetimBelgeApi(db, yontem, yol, govde, kim)) || (await yonetimMuhasebeApi(db, yontem, yol, govde, kim)) || (await yonetimEpostaApi(db, env, yontem, yol, kim));
  if (uyeYaniti) return uyeYaniti;
  return hata('Bulunamadı', 404);
}

// Bugünkü yönlendirme (panel.idexya.com ve site). os: os alanından önek ayrılmış istek ({ os: true, izinli }); yalnız
// /yonetim yönlendirmesinin kökü ve yazma kaynağı denetimi değişir, yönlendirmelerin öneki yanitOnekle'de eklenir.
async function isle(istek, env, ctx, os) {
  const url = new URL(istek.url);
  const yol = url.pathname;
  try {
    // Yönetim paneli yalnız panel.idexya.com'da, İngilizce adreslerle açılır (worker/panel-yollar.js).
    const panel = os ? true : panelAlani(url, env);
    // Tek adres: eski panel adresindeki yönetim arayüzü os.idexya.com/website'e 301 (ayar yoksa hiçbir şey; panel-yollar.js).
    const osHedef = os ? null : eskiPanelOsHedefi(url, env, istek.method);
    if (osHedef) return new Response(null, { status: 301, headers: { Location: osHedef, 'Cache-Control': 'public, max-age=300', ...GUVENLIK_BASLIKLARI } });
    if (yol === '/yonetim' || (yol.startsWith('/yonetim/') && !yol.startsWith('/yonetim/veri/'))) return Response.redirect(`${os ? url.origin : panelKoku(url, env)}${eskiYol(yol)}${eskiAramayiCevir(url.search) || url.search}`, 301);
    let panelSayfa = null;
    if (panel) {
      // Kök adres panele gider; ?tema=… (tema düzenleyici önizlemesi) sitenin kendisini açar.
      if (yol === '/' && !url.searchParams.has('tema')) return Response.redirect(`${url.origin}/dashboard`, 302);
      const m = yol.match(/^\/([a-z-]+)(\/?)$/);
      if (m && SAYFALAR.has(m[1])) {
        // Eski Türkçe seçenekler (?sekme=yeni) İngilizce adrese taşınır (?tab=new)
        const arama = eskiAramayiCevir(url.search);
        if (m[2] || arama) return Response.redirect(`${url.origin}/${m[1]}${arama || url.search}`, 301);
        panelSayfa = m[1];
      }
    }
    // Panel sayfaları arası önceden yükleme kuralları (worker/onyukleme.js); yalnız panel alanında.
    if (panel && yol === ONYUKLEME_YOL) return onyuklemeYaniti(os ? os.temel : '');
    if (yol === '/api/talep') {
      if (istek.method !== 'POST') return hata('Yöntem desteklenmiyor', 405);
      return await talepAl(istek, env);
    }
    if (yol === '/api/icerik' || yol.startsWith('/api/icerik/')) {
      await semaKur(env.DB);
      return await icerikApi(istek, env, yol.slice('/api/icerik'.length).replace(/^\/|\/$/g, ''));
    }
    if (yol.startsWith('/api/medya/')) { await semaKur(env.DB); return await medyaApi(istek, env, yol.slice('/api/medya/'.length).replace(/\/$/, '')); }
    if (yol === '/api/instagram' || yol.startsWith('/api/instagram/')) { await semaKur(env.DB); return await instagramApi(istek, env, yol.slice('/api/instagram'.length).replace(/^\/|\/$/g, ''), ctx); }
    if (yol === '/api/bulten' || yol.startsWith('/api/bulten/')) { await semaKur(env.DB); return await bultenApi(istek, env, yol.slice('/api/bulten'.length).replace(/^\/|\/$/g, '')); }
    if (yol === '/api/olcum') { await semaKur(env.DB); return await olcumAl(istek, env); }
    if (yol === '/api/bannerlar' || yol.startsWith('/api/bannerlar/')) { await semaKur(env.DB); return await bannerApi(istek, env, yol.slice('/api/bannerlar'.length).replace(/^\/|\/$/g, ''), ctx); }
    if (yol.startsWith('/api/asistan/')) { await semaKur(env.DB); return await asistanApi(istek, env, yol.slice('/api/asistan/'.length).replace(/\/$/, '')); }
    if (yol === '/tr/bulten' || yol.startsWith('/tr/bulten/')) { await semaKur(env.DB); return await bultenSayfasi(istek, env, ctx, async () => !!(await yonetici(istek, env))); }
    if (yol === '/api/tema') { await semaKur(env.DB); return await temaApi(istek, env, ctx); }
    if (yol === '/sitemap-bulten.xml') { await semaKur(env.DB); return await bultenSitemap(env); }
    // Referans sayfası (worker/referans.js): sabit adres, sitede bağlantısı yok, noindex; liste boşken 404.
    if (!panel && (yol === '/referans' || yol === '/referans/')) { await semaKur(env.DB); return await referansSayfasi(istek, env, ctx); }
    // Müşterinin teklif sayfası (worker/teklif-musteri.js): yalnız site alanında; e-postaya giden tek kullanımlık kodla açılır.
    if (!panel && (yol === '/teklif' || yol.startsWith('/teklif/'))) { await semaKur(env.DB); return await teklifMusteriSayfasi(istek, env, ctx); }
    if (yol.startsWith('/video/')) return await videoYanit(istek, env);
    if (yol.startsWith('/kabuk/')) return hata('Bulunamadı', 404);
    if (/^\/uye\/uye-icerik\/?$/.test(yol)) return Response.redirect(new URL('/icerik/', istek.url).toString(), 302);
    if (yol.startsWith('/uye/')) return env.ASSETS.fetch(istek);
    const icerikEslesme = yol.match(/^\/icerik\/([a-z0-9-]{1,80})\/?$/);
    if (icerikEslesme) { await semaKur(env.DB); return await icerikSayfasi(istek, env, icerikEslesme[1]); }
    if (yol.startsWith('/api/uye/')) {
      await semaKur(env.DB);
      const uyeYol = yol.slice('/api/uye/'.length).replace(/\/$/, '');
      return (await uyeMusteriApi(istek, env, uyeYol)) || (await uyeApi(istek, env, uyeYol, ctx));
    }
    if (yol.startsWith('/api/yonetim/') || yol.startsWith('/yonetim/') || panelSayfa) {
      const kim = await yonetici(istek, env);
      if (!kim) {
        if (yol.startsWith('/api/')) return hata('Giriş gerekli', 401);
        return new Response('Bu sayfa için giriş gerekli.', { status: 401, headers: { 'Content-Type': 'text/plain; charset=utf-8', ...GUVENLIK_BASLIKLARI } });
      }
      if (yol.startsWith('/api/yonetim/')) return await yonetimApi(istek, env, yol.slice('/api/yonetim/'.length).replace(/\/$/, ''), kim, os ? os.izinli : []);
      const yanit = await env.ASSETS.fetch(panelSayfa ? new Request(new URL(`/yonetim/${panelSayfa}/`, url), istek) : istek);
      let y = new Response(yanit.body, yanit);
      Object.entries(GUVENLIK_BASLIKLARI).forEach(([k, v]) => y.headers.set(k, v));
      if (y.status === 200 && (y.headers.get('content-type') || '').includes('text/html')) {
        // Oturumdaki kullanıcı sayfaya veri olarak yazılır (kabuk profili ilk çizimde doğru; tarayıcıda saklanmaz).
        // setAttribute değeri kaçışlar; betik eklenmez.
        y.headers.delete('etag');
        y = new HTMLRewriter().on('meta[name="idexya-kullanici"]', { element(e) { e.setAttribute('content', String(kim.eposta || '').slice(0, 200)); } }).transform(y);
        // Önceden yükleme kuralları (Chrome/Edge): imleç panel bağlantısında durunca sayfa HTML'i önceden alınır.
        y.headers.set('Speculation-Rules', onyuklemeBasligi(os ? os.temel : ''));
      }
      // Satır içi betik yok (script-src 'self'); yalnız satır içi stil izinli. Denetim: tools/test-temel-yol-sunucu.mjs.
      y.headers.set('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob:; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
      return y;
    }
    if (yol.startsWith('/api/')) return hata('Bulunamadı', 404);
    return env.ASSETS.fetch(istek);
  } catch (e) {
    console.error('hata', yol, e && e.message);
    return hata('Beklenmeyen bir hata oluştu', 500);
  }
}

// os alanı (PANEL_OS_ALAN) ve temel yol (PANEL_TEMEL_YOL) ayarlıysa: yönlendirici kapısı (X-Idexya-Kapi), sonra yalnız
// /website/* altındaki panel yolları (osYoluIzinli) bugünkü panel yönlendirmesine girer; gerisi 404. Yanıt (HTML, CSS,
// yönlendirme, çerez) önekli döner (worker/temel-yol.js).
const BULUNAMADI = () => new Response('Bulunamadı', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', ...GUVENLIK_BASLIKLARI } });
async function osIstegi(istek, env, ctx, ayar) {
  const kapi = await kapiDenetle(istek, env);
  if (kapi === 503) return new Response('Hizmet kapalı', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8', ...GUVENLIK_BASLIKLARI } });
  if (kapi) return BULUNAMADI();
  const ic = istekAyir(istek, ayar);
  if (!ic) return BULUNAMADI();
  const icUrl = new URL(ic.url);
  if (!osYoluIzinli(icUrl.pathname, icUrl.search)) return BULUNAMADI();
  const yanit = await isle(ic, env, ctx, { os: true, izinli: [`https://${icUrl.hostname}`], temel: ayar.temel });
  return await yanitOnekle(yanit, ic.url, ayar.temel, siteKoku(icUrl, env));
}

export default {
  async fetch(istek, env, ctx) {
    const ayar = temelAyar(env);
    if (ayar && osAlaniMi(new URL(istek.url), ayar)) {
      try { return await osIstegi(istek, env, ctx, ayar); }
      catch (e) { console.error('hata', 'os', e && e.message); return hata('Beklenmeyen bir hata oluştu', 500); }
    }
    return await isle(istek, env, ctx, null);
  },

  // Saatlik zamanlayıcı (wrangler.jsonc triggers, her saat başı UTC):
  // · her saat: müşteri ana kaydı (IDOS) önbelleğinde yalnız değişenler eşitlenir (worker/ana-kayit.js; ayar yoksa atlanır);
  // · 07.00 UTC'de günlük işler: ana kaydın tam eşitlemesi, saklama süresi dolan kişisel verinin silinmesi, IDOS reklam
  //   özeti, Instagram akışı, site sağlığı, yedek; pazartesileri site denetimi (worker/denetim.js).
  async scheduled(olay, env, ctx) {
    await semaKur(env.DB);
    const an = new Date(olay.scheduledTime || Date.now());
    const gunluk = an.getUTCHours() === 7;
    if (anaKayitKurulu(env)) ctx.waitUntil(anaKayitEsitle(env, 'Zamanlayıcı', { tam: gunluk }));
    if (!gunluk) return;
    ctx.waitUntil(saklamaUygula(env.DB).catch((e) => console.error('saklama', e && e.message)));
    if (reklamKurulu(env)) ctx.waitUntil(reklamCek(env, 'Zamanlayıcı'));
    if (akisKurulu(env)) ctx.waitUntil(akisCek(env, 'Zamanlayıcı'));
    ctx.waitUntil(siteSaglikCron(env).catch((e) => console.error('site sağlık', e && e.message)));
    if (yedekKurulu(env)) ctx.waitUntil(yedekAl(env, 'Zamanlayıcı').catch((e) => console.error('yedek', e && e.message)));
    // Haftalık site denetimi: pazartesi (UTC).
    if (an.getUTCDay() === 1) ctx.waitUntil(denetimCalistir(env, 'idexya.com', 'Zamanlayıcı').catch((e) => console.error('denetim', e && e.message)));
  }
};
