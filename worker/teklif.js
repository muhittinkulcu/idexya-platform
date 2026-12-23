// Teklifler (Muhittin, 23 Eki 2026): CRM müşterisine kalem kalem fiyat teklifi hazırlanır, yazdırılır / PDF olarak kaydedilir.
// Bu uygulama e-posta GÖNDERMEZ: "Gönderildi" yalnızca yöneticinin teklifi kendisi ilettiğini işaretlemesidir.
// Tutarlar sunucuda kuruş (tam sayı) üzerinden hesaplanır; istemcinin gönderdiği toplamlar dikkate alınmaz.
// Durum akışı: taslak → gonderildi → kabul | red. Yalnız taslak düzenlenir ve silinir.
import { json, hata, simdi, kimlik, kirp, islemYaz } from './ortak.js';
import { teklifReferansi } from './referans.js';
import { baglantiHazirla, musteriBaglantisi, PENCERE_DK } from './teklif-musteri.js';
// Aylık ve tek seferlik tutarlar toplanmaz (12 Kas 2026): hesap ekran önizlemesiyle ortak modülde.
import { teklifHesapla, toplamSutunlari, teklifBloklari, bloklarMetni } from '../src/scripts/yonetim/teklif-toplam.js';

export const TEKLIF_DURUM = { taslak: 'Taslak', gonderildi: 'Gönderildi', kabul: 'Kabul edildi', red: 'Reddedildi' };
const ASAMA_ADI = { yeni: 'Yeni', gorusme: 'Görüşülüyor', teklif: 'Teklif gönderildi', goruldu: 'Teklif görüldü', kazanildi: 'Kazanıldı', kaybedildi: 'Kaybedildi' };
const EN_FAZLA_KALEM = 50;
const BIRIM_SINIR = 10000000; // TL, tek kalemin birim fiyatı
const ADET_SINIR = 10000;
const TOPLAM_SINIR_KURUS = 100000000000; // 1 milyar TL (kuruş taşmasını önler)
// Kalemin katalog bağı (12 Kas 2026): hizmet_id hizmet kataloğundaki kimlik (katalog dışı kalemde null), tur ödeme biçimi.
// Yalnız bu iki alan eklenir (beyaz liste); katalogda varlığı aranmaz, çünkü hizmet sonradan pasife alınabilir ya da adı değişebilir.
const KALEM_TUR = ['aylik', 'tek_seferlik'];
const HIZMET_ID = /^[\w-]{1,64}$/;

const SUTUNLAR = 't.id, t.no, t.musteri_id, t.baslik, t.kdv_orani, t.indirim, t.para, t.gecerlilik, t.durum, t.ara_toplam, t.kdv, t.toplam, t.ara_aylik, t.kdv_aylik, t.toplam_aylik, t.ara_tek, t.kdv_tek, t.toplam_tek, t.olusturma, t.guncelleme, t.gonderim_zamani, t.karar_zamani, t.olusturan, t.baslangic_tarihi, t.sozlesme_ay, t.odeme_gunu';
// Müşteri bağlantısının durumu (worker/teklif-musteri.js): yalnız ayrıntıda okunur.
const BAGLANTI_SUTUNLARI = 't.musteri_anahtari, t.ilk_acilis, t.degisiklik_istek, t.degisiklik_zamani, t.kabul_ad, t.kabul_unvan, t.kabul_ozet, t.red_nedeni, t.idos_sozlesme_id, t.idos_sozlesme_hata, t.idos_sozlesme_zamani, t.form_gonderim, t.form_idos_durum, t.form_idos_hata, t.form_idos_zamani';
const tl = (kurus) => new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(kurus / 100) + ' TL';

// Sayı: number ya da "1250,50" / "1250.50" gibi metin. Geçersizse NaN.
function sayi(v) {
  if (typeof v === 'number') return v;
  if (typeof v === 'string' && /^\s*\d+([.,]\d+)?\s*$/.test(v)) return Number(v.trim().replace(',', '.'));
  return NaN;
}

function gecerliTarih(v) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === v;
}

// Gövdeyi doğrular ve tutarları hesaplar. { veri } ya da { hata } döner.
function dogrula(g) {
  const baslik = kirp(g.baslik, 160);
  if (!baslik) return { hata: 'Teklif başlığı gerekli' };
  if (!Array.isArray(g.kalemler) || !g.kalemler.length) return { hata: 'En az bir kalem ekleyin' };
  if (g.kalemler.length > EN_FAZLA_KALEM) return { hata: `Bir teklifte en fazla ${EN_FAZLA_KALEM} kalem olabilir` };
  const kalemler = [];
  let araKurus = 0;
  for (let i = 0; i < g.kalemler.length; i++) {
    const k = g.kalemler[i] || {}, sira = i + 1;
    const ad = kirp(k.ad, 200), aciklama = kirp(k.aciklama, 1000);
    if (!ad) return { hata: `${sira}. kalemin adı gerekli` };
    const hizmetId = k.hizmet_id === undefined || k.hizmet_id === null || k.hizmet_id === '' ? null : k.hizmet_id;
    if (hizmetId !== null && (typeof hizmetId !== 'string' || !HIZMET_ID.test(hizmetId))) return { hata: `${sira}. kalemin hizmet kimliği geçersiz` };
    const tur = k.tur === undefined || k.tur === null || k.tur === '' ? null : k.tur;
    if (tur !== null && !KALEM_TUR.includes(tur)) return { hata: `${sira}. kalemin türü “Aylık” ya da “Tek seferlik” olmalı` };
    const adet = sayi(k.adet), birim = sayi(k.birim_fiyat);
    if (!Number.isFinite(adet) || adet <= 0 || adet > ADET_SINIR) return { hata: `${sira}. kalemin adedi 0'dan büyük ve en fazla ${ADET_SINIR} olmalı` };
    if (!Number.isFinite(birim) || birim < 0 || birim > BIRIM_SINIR) return { hata: `${sira}. kalemin birim fiyatı 0 ile ${new Intl.NumberFormat('tr-TR').format(BIRIM_SINIR)} TL arasında olmalı` };
    const adetYuz = Math.round(adet * 100), birimKurus = Math.round(birim * 100);
    if (adetYuz <= 0) return { hata: `${sira}. kalemin adedi en az 0,01 olmalı` };
    const tutarKurus = Math.round((adetYuz * birimKurus) / 100);
    araKurus += tutarKurus;
    kalemler.push({ ad, aciklama, adet: adetYuz / 100, birim_fiyat: birimKurus / 100, tutar: tutarKurus / 100, hizmet_id: hizmetId, tur });
  }
  if (araKurus > TOPLAM_SINIR_KURUS) return { hata: 'Teklif toplamı çok büyük' };
  const oran = g.kdv_orani === undefined || g.kdv_orani === '' || g.kdv_orani === null ? 20 : sayi(g.kdv_orani);
  if (!Number.isFinite(oran) || oran < 0 || oran > 100) return { hata: 'KDV oranı 0 ile 100 arasında olmalı' };
  const indirim = g.indirim === undefined || g.indirim === '' || g.indirim === null ? 0 : sayi(g.indirim);
  if (!Number.isFinite(indirim) || indirim < 0) return { hata: 'İndirim 0 ya da daha büyük bir tutar olmalı' };
  const h = teklifHesapla(kalemler, indirim, oran);
  if (h.hata) return { hata: h.hata };
  const gecerlilik = kirp(g.gecerlilik, 10);
  if (gecerlilik && !gecerliTarih(gecerlilik)) return { hata: 'Geçerlilik tarihi geçersiz' };
  // Koşullar (39. tur): kabulde müşteri kaydına giden başlangıç tarihi, sözleşme süresi ve ödeme günü. Hepsi isteğe bağlı.
  const baslangic = kirp(g.baslangic_tarihi, 10);
  if (baslangic && !gecerliTarih(baslangic)) return { hata: 'Başlangıç tarihi geçersiz' };
  const tamSayi = (v, en, ad) => {
    if (v === undefined || v === null || v === '') return { d: null };
    const n = sayi(v);
    return Number.isInteger(n) && n >= 1 && n <= en ? { d: n } : { hata: `${ad} 1 ile ${en} arasında tam sayı olmalı` };
  };
  const sure = tamSayi(g.sozlesme_ay, 60, 'Sözleşme süresi (ay)'), odeme = tamSayi(g.odeme_gunu, 28, 'Ödeme günü');
  if (sure.hata || odeme.hata) return { hata: sure.hata || odeme.hata };
  return { veri: {
    baslik, kalemler, kdv_orani: h.oranYuz / 100, gecerlilik: gecerlilik || null, notlar: kirp(g.notlar, 4000) || null, ...toplamSutunlari(h),
    baslangic_tarihi: baslangic || null, sozlesme_ay: sure.d, odeme_gunu: odeme.d
  } };
}

// IDX-2026-0001: yıl İstanbul saatine göre; sayaç yıl başına artar, silinen taslağın numarası yeniden kullanılmaz.
async function yeniNo(db) {
  const yil = new Date(Date.now() + 3 * 3600000).getUTCFullYear();
  const r = await db.prepare('INSERT INTO teklif_sayac (yil, son) VALUES (?, 1) ON CONFLICT(yil) DO UPDATE SET son = son + 1 RETURNING son').bind(yil).first();
  return `IDX-${yil}-${String(r.son).padStart(4, '0')}`;
}

// İki türlü teklifte eski ara_toplam/kdv/toplam sütunları 0'dır; tutarlar tür sütunlarındadır (src/scripts/yonetim/teklif-toplam.js).
const TUR_SUTUN = ['ara_aylik', 'kdv_aylik', 'toplam_aylik', 'ara_tek', 'kdv_tek', 'toplam_tek'];
const KOSUL_SUTUN = ['baslangic_tarihi', 'sozlesme_ay', 'odeme_gunu'];
const kayitEkle = (db, musteriId, z, baslik, detay, kim) =>
  db.prepare('INSERT INTO kayitlar (id, musteri_id, zaman, tur, baslik, detay, kim) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(kimlik(), musteriId, z, 'teklif', baslik, detay, kim);

async function ekle(db, v, musteriId, kim) {
  const id = kimlik(), z = simdi();
  // Numara çakışırsa (sayaç dışında elle eklenmiş kayıt) bir sonraki numara denenir.
  for (let deneme = 0; deneme < 5; deneme++) {
    const no = await yeniNo(db);
    try {
      await db.prepare(`INSERT INTO teklifler (id, no, musteri_id, baslik, kalemler, kdv_orani, indirim, para, gecerlilik, notlar, durum, ara_toplam, kdv, toplam, ${TUR_SUTUN.join(', ')}, ${KOSUL_SUTUN.join(', ')}, olusturma, guncelleme, olusturan)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'TRY', ?, ?, 'taslak', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(id, no, musteriId, v.baslik, JSON.stringify(v.kalemler), v.kdv_orani, v.indirim, v.gecerlilik, v.notlar, v.ara_toplam, v.kdv, v.toplam, ...TUR_SUTUN.map((a) => v[a]), ...KOSUL_SUTUN.map((a) => v[a]), z, z, kim).run();
      return { id, no };
    } catch (e) {
      if (!/UNIQUE/i.test(String(e && e.message))) throw e;
    }
  }
  throw new Error('Teklif numarası alınamadı');
}

// Durum geçişi (yönetici ve müşteri bağlantısı ortak): taslak → gonderildi → kabul | red. `ek`: aynı UPDATE'te yazılan alanlar
// (kabul eden, içerik özeti, ret nedeni). Müşteri günlüğü ve CRM aşaması güncellenir. Dönüş: {} ya da { hata }.
const GECIS = { gonderildi: 'taslak', kabul: 'gonderildi', red: 'gonderildi' };
const EK_ALAN = new Set(['kabul_ad', 'kabul_unvan', 'kabul_ozet', 'red_nedeni']);
export async function durumGecir(db, t, ne, kimMetni, ek = {}, ekDetay = '') {
  if (t.durum !== GECIS[ne]) return { hata: `Bu teklif “${TEKLIF_DURUM[t.durum] || t.durum}” durumunda; bu işlem yapılamaz` };
  const alanlar = Object.keys(ek).filter((a) => EK_ALAN.has(a));
  const z = simdi(), zamanAlan = ne === 'gonderildi' ? 'gonderim_zamani' : 'karar_zamani';
  const r = await db.prepare(`UPDATE teklifler SET durum = ?, ${zamanAlan} = ?, guncelleme = ?${alanlar.map((a) => `, ${a} = ?`).join('')} WHERE id = ? AND durum = ?`)
    .bind(ne, z, z, ...alanlar.map((a) => ek[a]), t.id, GECIS[ne]).run();
  if (!r.meta || !r.meta.changes) return { hata: 'Teklif bu arada değişti; sayfayı yenileyin' };
  const mus = await musteriVar(db, t.musteri_id);
  if (mus) {
    const detay = `${t.no} · ${t.baslik} · Toplam ${bloklarMetni(teklifBloklari(t))} (KDV dâhil)${ekDetay ? ' · ' + ekDetay : ''}`;
    const baslik = { gonderildi: 'Teklif gönderildi olarak işaretlendi', kabul: 'Teklif kabul edildi', red: 'Teklif reddedildi' }[ne];
    const sorgular = [kayitEkle(db, mus.id, z, baslik, detay, kimMetni)];
    let yeniAsama = null;
    if (ne === 'gonderildi' && (mus.asama === 'yeni' || mus.asama === 'gorusme')) yeniAsama = 'teklif';
    if (ne === 'kabul' && mus.asama !== 'kazanildi') yeniAsama = 'kazanildi';
    if (yeniAsama) {
      sorgular.push(db.prepare('UPDATE musteriler SET asama = ?, guncelleme = ? WHERE id = ?').bind(yeniAsama, z, mus.id));
      sorgular.push(db.prepare('INSERT INTO kayitlar (id, musteri_id, zaman, tur, baslik, detay, kim) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(kimlik(), mus.id, z, 'sistem', 'Aşama değişti', `${ASAMA_ADI[mus.asama] || mus.asama} → ${ASAMA_ADI[yeniAsama]} (teklif ${t.no})`, kimMetni));
    } else {
      sorgular.push(db.prepare('UPDATE musteriler SET guncelleme = ? WHERE id = ?').bind(z, mus.id));
    }
    await db.batch(sorgular);
  }
  await islemYaz(db, kimMetni, 'teklif_' + ne, t.id, t.no);
  return {};
}

const musteriVar = (db, id) => (id ? db.prepare('SELECT id, asama FROM musteriler WHERE id = ?').bind(id).first() : null);

export async function yonetimTeklifApi(db, yontem, yol, govde, kim) {
  if (!(yol === 'teklifler' || yol.startsWith('teklifler/'))) return null;

  // Liste: tümü, duruma göre (teklifler/durum/taslak) ya da müşteriye göre (teklifler/musteri/<id>)
  const f = yol === 'teklifler' ? [] : yol.match(/^teklifler\/(durum|musteri)\/([\w-]+)$/);
  if (f && yontem === 'GET') {
    if (f[1] === 'durum' && !TEKLIF_DURUM[f[2]]) return hata('Geçersiz durum', 422);
    const kosul = !f.length ? '' : f[1] === 'durum' ? 'WHERE t.durum = ?' : 'WHERE t.musteri_id = ?';
    const s = db.prepare(`SELECT ${SUTUNLAR}, m.firma, m.ad FROM teklifler t LEFT JOIN musteriler m ON m.id = t.musteri_id ${kosul} ORDER BY t.guncelleme DESC LIMIT 1000`);
    const r = await (f.length ? s.bind(f[2]) : s).all();
    return json({ ok: true, teklifler: r.results });
  }

  if (yol === 'teklifler' && yontem === 'POST') {
    const mus = await musteriVar(db, kirp(govde.musteri_id, 64));
    if (!mus) return hata('Müşteri seçin (CRM’de kayıtlı olmalı)', 422);
    const { veri, hata: h } = dogrula(govde);
    if (h) return hata(h, 422);
    const { id, no } = await ekle(db, veri, mus.id, kim.eposta);
    await islemYaz(db, kim.eposta, 'teklif_olustur', id, no);
    return json({ ok: true, id, no });
  }

  let m = yol.match(/^teklifler\/([\w-]+)$/);
  if (m && yontem === 'GET') {
    const t = await db.prepare(`SELECT ${SUTUNLAR}, ${BAGLANTI_SUTUNLARI}, t.kalemler, t.notlar FROM teklifler t WHERE t.id = ?`).bind(m[1]).first();
    if (!t) return hata('Teklif bulunamadı', 404);
    t.kalemler = JSON.parse(t.kalemler || '[]');
    const mus = await db.prepare('SELECT id, firma, ad, eposta, telefon, asama FROM musteriler WHERE id = ?').bind(t.musteri_id).first();
    // Karışık teklifte iki gelir kaydı olur (aylık ilk ay, tek seferlik); gelir ilk kayıttır (eski istemcilerle uyum).
    const gelirler = (await db.prepare("SELECT id, durum, vade, odeme_tarihi, tutar, aciklama FROM muhasebe WHERE tur = 'gelir' AND belge_no = ? ORDER BY olusturma, aciklama LIMIT 10").bind(t.no).all()).results;
    // Referans sayfası bağlantısı ve QR (kod tanımlı değilse null): teklif çıktısında gösterilir.
    const referans = await teklifReferansi(db, t.id);
    // Müşteri bağlantısı: adres, son 15 dakikadaki yanlış giriş sayısı; anahtarın kendisi yalnız adresin içinde döner.
    let baglanti = null;
    if (t.musteri_anahtari) {
      const once = new Date(Date.now() - PENCERE_DK * 60000).toISOString();
      const y = await db.prepare('SELECT COUNT(*) AS toplam, SUM(CASE WHEN zaman > ? THEN 1 ELSE 0 END) AS yakin FROM teklif_giris WHERE teklif_id = ? AND anahtar = ?').bind(once, t.id, t.musteri_anahtari).first();
      baglanti = { adres: musteriBaglantisi(t.musteri_anahtari), ilk_acilis: t.ilk_acilis, yanlis_toplam: Number(y.toplam) || 0, yanlis_yakin: Number(y.yakin) || 0 };
    }
    delete t.musteri_anahtari;
    return json({ ok: true, teklif: t, musteri: mus || null, gelir: gelirler[0] || null, gelirler, referans, baglanti });
  }

  // Güncelleme: yalnız taslak
  if (m && yontem === 'POST') {
    const t = await db.prepare('SELECT id, no, durum, musteri_id FROM teklifler WHERE id = ?').bind(m[1]).first();
    if (!t) return hata('Teklif bulunamadı', 404);
    if (t.durum !== 'taslak') return hata('Yalnız taslak teklif düzenlenebilir; gerekirse kopyalayıp yeni taslak açın', 409);
    const mus = await musteriVar(db, govde.musteri_id === undefined ? t.musteri_id : kirp(govde.musteri_id, 64));
    if (!mus) return hata('Müşteri seçin (CRM’de kayıtlı olmalı)', 422);
    const { veri, hata: h } = dogrula(govde);
    if (h) return hata(h, 422);
    const r = await db.prepare(`UPDATE teklifler SET musteri_id = ?, baslik = ?, kalemler = ?, kdv_orani = ?, indirim = ?, gecerlilik = ?, notlar = ?, ara_toplam = ?, kdv = ?, toplam = ?, ${TUR_SUTUN.map((a) => a + ' = ?').join(', ')}, ${KOSUL_SUTUN.map((a) => a + ' = ?').join(', ')}, guncelleme = ?
      WHERE id = ? AND durum = 'taslak'`).bind(mus.id, veri.baslik, JSON.stringify(veri.kalemler), veri.kdv_orani, veri.indirim, veri.gecerlilik, veri.notlar, veri.ara_toplam, veri.kdv, veri.toplam, ...TUR_SUTUN.map((a) => veri[a]), ...KOSUL_SUTUN.map((a) => veri[a]), simdi(), t.id).run();
    if (!r.meta || !r.meta.changes) return hata('Teklif bu arada değişti; sayfayı yenileyin', 409);
    await islemYaz(db, kim.eposta, 'teklif_guncelle', t.id, t.no);
    return json({ ok: true, id: t.id });
  }

  // Kabul edilen tekliften gelir (alacak) kaydı: muhasebede belge_no = teklif no. Aynı teklif için ikinci kez kayıt açılmaz.
  // Aylık ve tek seferlik kalemli teklifte (Muhittin, 12 Kas 2026) iki ayrı kayıt açılır: "<no> · aylık (ilk ay)" tutarı aylık toplam,
  // "<no> · tek seferlik" tutarı tek seferlik toplam (ikisi de KDV dâhil). İki tutar toplanmaz; iki kayıt tek seferde (batch) yazılır.
  m = yol.match(/^teklifler\/([\w-]+)\/gelir$/);
  if (m && yontem === 'POST') {
    const t = await db.prepare('SELECT * FROM teklifler WHERE id = ?').bind(m[1]).first();
    if (!t) return hata('Teklif bulunamadı', 404);
    if (t.durum !== 'kabul') return hata('Gelir kaydı yalnız kabul edilen tekliften oluşturulur', 409);
    const var_ = await db.prepare("SELECT id FROM muhasebe WHERE tur = 'gelir' AND belge_no = ? LIMIT 1").bind(t.no).first();
    if (var_) return hata('Bu teklif için gelir kaydı zaten var', 409);
    const bugun = new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10);
    const vade = kirp(govde.vade, 10);
    if (vade && (!gecerliTarih(vade) || vade < bugun)) return hata('Vade bugün ya da sonrası geçerli bir tarih olmalı', 422);
    const bloklar = teklifBloklari(t);
    const ETIKET = { aylik: 'aylık (ilk ay)', tek_seferlik: 'tek seferlik' };
    const kayitlar = bloklar.length > 1
      ? bloklar.map((b) => ({ tutar: Math.round(b.toplam * 100), aciklama: `${t.no} · ${ETIKET[b.tur]} · ${t.baslik}` }))
      : [{ tutar: Math.round(t.toplam * 100), aciklama: `${t.no} · ${t.baslik}` }];
    if (kayitlar.some((x) => !(x.tutar > 0))) return hata(bloklar.length > 1 ? 'Aylık ya da tek seferlik toplam sıfır; gelir kaydı oluşturulamaz' : 'Teklif toplamı sıfır; gelir kaydı oluşturulamaz', 422);
    const z = simdi();
    const idler = kayitlar.map(() => kimlik());
    // Her satır, bu teklif için gelir kaydı yokken yazılır (aynı anda gelen iki istekte de mükerrer açılmaz; batch tek işlemdir).
    const sonuc = await db.batch(kayitlar.map((x, i) => db.prepare(`INSERT INTO muhasebe (id, tur, tarih, tutar, kdv_orani, aciklama, kategori, musteri_id, belge_no, durum, vade, odeme_tarihi, olusturma, ekleyen)
      SELECT ?, 'gelir', ?, ?, ?, ?, 'Hizmet geliri', ?, ?, 'bekliyor', ?, NULL, ?, ?
      WHERE NOT EXISTS (SELECT 1 FROM muhasebe WHERE tur = 'gelir' AND belge_no = ? AND id NOT IN (${idler.map(() => '?').join(', ')}))`)
      .bind(idler[i], bugun, x.tutar, Math.round(t.kdv_orani), kirp(x.aciklama, 300), t.musteri_id, t.no, vade || null, z, kim.eposta, t.no, ...idler)));
    if (!sonuc.every((x) => x && x.meta && x.meta.changes)) {
      // Başka bir istek araya girdi: bu istekte yazılan satır varsa geri alınır.
      await db.prepare(`DELETE FROM muhasebe WHERE id IN (${idler.map(() => '?').join(', ')})`).bind(...idler).run();
      return hata('Bu teklif için gelir kaydı zaten var', 409);
    }
    await islemYaz(db, kim.eposta, 'teklif_gelir', t.id, `${t.no} → gelir kaydı ${kayitlar.map((x) => tl(x.tutar)).join(' · ')}${vade ? ' · vade ' + vade : ''}`);
    return json({ ok: true, id: idler[0], idler });
  }

  // Müşteri bağlantısı (worker/teklif-musteri.js): hazırla ya da yenile. Bağlantıyı yönetici kendisi iletir; burası hiçbir şey göndermez.
  m = yol.match(/^teklifler\/([\w-]+)\/baglanti$/);
  if (m && yontem === 'POST') {
    const t = await db.prepare('SELECT id, no, durum, musteri_id, musteri_anahtari FROM teklifler WHERE id = ?').bind(m[1]).first();
    if (!t) return hata('Teklif bulunamadı', 404);
    const yenile = govde && govde.yenile === true;
    const r = await baglantiHazirla(db, t, yenile);
    if (r.hata) return hata(r.hata, r.kod);
    if (r.yeni) await islemYaz(db, kim.eposta, yenile ? 'teklif_baglanti_yenile' : 'teklif_baglanti', t.id, t.no);
    return json({ ok: true, adres: musteriBaglantisi(r.anahtar) });
  }

  m = yol.match(/^teklifler\/([\w-]+)\/(gonderildi|kabul|red|kopyala|sil)$/);
  if (m && yontem === 'POST') {
    const t = await db.prepare('SELECT * FROM teklifler WHERE id = ?').bind(m[1]).first();
    if (!t) return hata('Teklif bulunamadı', 404);
    const ne = m[2], z = simdi();

    if (ne === 'kopyala') {
      const mus = await musteriVar(db, t.musteri_id);
      if (!mus) return hata('Teklifin müşterisi CRM’de bulunamadı', 422);
      const bugun = new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10);
      const { veri, hata: h } = dogrula({ ...t, kalemler: JSON.parse(t.kalemler || '[]'), gecerlilik: t.gecerlilik && t.gecerlilik >= bugun ? t.gecerlilik : '' });
      if (h) return hata(h, 422);
      const { id, no } = await ekle(db, veri, mus.id, kim.eposta);
      await islemYaz(db, kim.eposta, 'teklif_kopyala', id, `${t.no} → ${no}`);
      return json({ ok: true, id, no });
    }

    if (ne === 'sil') {
      if (t.durum !== 'taslak') return hata('Yalnız taslak teklif silinebilir', 409);
      const r = await db.prepare("DELETE FROM teklifler WHERE id = ? AND durum = 'taslak'").bind(t.id).run();
      if (!r.meta || !r.meta.changes) return hata('Teklif bu arada değişti; sayfayı yenileyin', 409);
      await db.prepare('DELETE FROM referans_acilis WHERE teklif_id = ?').bind(t.id).run();
      await islemYaz(db, kim.eposta, 'teklif_sil', t.id, t.no);
      return json({ ok: true });
    }

    const r = await durumGecir(db, t, ne, kim.eposta);
    return r.hata ? hata(r.hata, 409) : json({ ok: true });
  }
  return hata('Bulunamadı', 404);
}
