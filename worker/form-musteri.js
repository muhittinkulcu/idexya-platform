// Müşteri başlangıç formu (39. tur, 3. parça; çizim cizimler/39-tur/3-form.png; Muhittin onayı 23 Ara 2026).
// Adres: https://idexya.com/teklif/<anahtar>/form[/<adım>]. Teklif bağlantısının oturumunu kullanır (e-posta koduyla giriş,
// çerez yolu /teklif/<anahtar>); yalnız KABUL edilmiş teklifte açılır.
// · Şifre istenmez; şifre, TCKN, kart ve IBAN içeren yanıt kaydedilmez (yasakliVeri).
// · Yanıtlar adım adım kaydedilir (form_yanit), müşteri formu kapatıp sonra sürdürebilir. "Gönder"den sonra salt okunur olur.
// · Ön dolum: müşteri kartındaki bilgiler ("Görüşmemizden aldık; yanlışsa düzeltin").
// · "Gönder"de yanıtlar IDOS'a aktarılır (tek-kayit.js teklifFormGonder; IDOS onay ekranı). Hata müşteriyi durdurmaz, yönetici yeniden dener.
// · Sayfa betik çalıştırmaz (CSP); seçimler sıradan radyo düğmeleridir.
import { simdi, kimlik, kirp } from './ortak.js';
import { yasakliVeri, teklifFormGonder } from './tek-kayit.js';
import { ekibeBildir } from './eposta.js';

// --- Soru kataloğu (sürüm 1) ---
// tur: metin | uzun | secim | para · modul: hedef modül (IDOS onay ekranındaki kutu) · on: ön dolum için müşteri kartı alanı
// kosul: teklif kalemlerinde geçmesi gereken sözcük (küçük harf); yoksa soru sorulmaz.
export const FORM_SURUM = 1;
const YARDIM = ['yaz', 'yardim', 'yok'];
export const ADIMLAR = [
  { id: 'firma', ad: 'Firma', baslik: 'Firmanız', aciklama: 'Fatura ve iletişim için. Görüşmemizden aldıklarımızı doldurduk; yanlışsa düzeltin.', sorular: [
    { id: 'firma_adi', ad: 'Marka adı', tur: 'metin', modul: 'musteri_kaydi', on: 'firma', zorunlu: true },
    { id: 'unvan', ad: 'Ticari unvan', tur: 'metin', modul: 'muhasebe', kayit: 'unvan', ipucu: 'Faturada yazacak tam unvan' },
    { id: 'yetkili', ad: 'Yetkili kişi', tur: 'metin', modul: 'musteri_kaydi', on: 'ad', zorunlu: true },
    { id: 'telefon', ad: 'Telefon', tur: 'metin', modul: 'musteri_kaydi', on: 'telefon', zorunlu: true },
    { id: 'fatura_eposta', ad: 'Fatura e-postası', tur: 'metin', modul: 'muhasebe', on: 'eposta' },
    { id: 'vergi_dairesi', ad: 'Vergi dairesi', tur: 'metin', modul: 'muhasebe' },
    { id: 'vergi_no', ad: 'Vergi numarası', tur: 'metin', modul: 'muhasebe', ipucu: '10 hane. Şahıs şirketiyseniz boş bırakın' },
    { id: 'fatura_adresi', ad: 'Fatura adresi', tur: 'uzun', modul: 'muhasebe' }] },
  { id: 'hedef', ad: 'Hedef ve bütçe', baslik: 'Hedef ve bütçe', aciklama: 'Reklamların neyi başarmasını istediğinizi anlatın.', sorular: [
    { id: 'ana_hedef', ad: 'Ana hedef', tur: 'secim', modul: 'marketing', secenekler: ['Satış', 'Mesaj ve arama', 'Form', 'Mağaza ziyareti', 'Bilinirlik'], zorunlu: true },
    { id: 'hedef_ayrinti', ad: 'Hedefi biraz açın', tur: 'uzun', modul: 'marketing', ipucu: 'Ör. ayda 40 WhatsApp mesajı, mağazaya hafta sonu ziyaret' },
    { id: 'aylik_butce', ad: 'Aylık reklam bütçesi (TL)', tur: 'para', modul: 'marketing', ipucu: 'Platformlara ödenecek tutar; hizmet ücretimiz hariç' }] },
  { id: 'kitle', ad: 'Kitle ve bölge', baslik: 'Kitle ve bölge', aciklama: 'Kime ve nerede ulaşmak istiyorsunuz?', sorular: [
    { id: 'hedef_bolge', ad: 'Hedef bölge', tur: 'metin', modul: 'marketing', ipucu: 'İl, ilçe ya da "Türkiye geneli"', zorunlu: true },
    { id: 'hedef_kitle', ad: 'Hedef kitle', tur: 'uzun', modul: 'marketing', ipucu: 'Yaş, ilgi, meslek; tahmini de olur' },
    { id: 'satis_modeli', ad: 'Kime satıyorsunuz?', tur: 'secim', modul: 'musteri_kaydi', secenekler: ['İşletmelere', 'Tüketicilere', 'İkisine de'] }] },
  { id: 'hesaplar', ad: 'Hesaplar', baslik: 'Hesaplarınız', aciklama: 'Teklifte seçtiğiniz hizmetlere göre soruyoruz. Numarayı bilmiyorsanız sorun değil, birlikte buluruz.', sifre: true, sorular: [
    { id: 'meta_business', ad: 'Meta Business numarası', tur: 'metin', modul: 'marketing', ipucu: 'İşletme ayarlarında, adın altında yazar', kosul: ['meta', 'facebook', 'instagram', 'sosyal'] },
    { id: 'meta_reklam', ad: 'Meta reklam hesabı', tur: 'metin', modul: 'marketing', kosul: ['meta', 'facebook', 'instagram', 'sosyal'] },
    { id: 'google_ads_durum', ad: 'Google Ads müşteri numarası', tur: 'secim', modul: 'marketing', secenekler: ['Numarayı yazacağım', 'Bilmiyorum, yardım istiyorum', 'Hesabım yok'], degerler: YARDIM, kosul: ['google'] },
    { id: 'google_ads', ad: 'Google Ads numarası', tur: 'metin', modul: 'marketing', ipucu: '123-456-7890 biçiminde', kosul: ['google'] },
    { id: 'web_sitesi', ad: 'Web sitesi', tur: 'metin', modul: 'musteri_kaydi', kayit: 'web_sitesi' },
    { id: 'instagram', ad: 'Instagram', tur: 'metin', modul: 'musteri_kaydi', kayit: 'instagram' },
    { id: 'whatsapp', ad: 'WhatsApp iş hattınız var mı?', tur: 'secim', modul: 'marketing', secenekler: ['Evet, firma telefonuyla aynı', 'Evet, farklı numara', 'Yok'] }] },
  { id: 'marka', ad: 'Marka ve kurallar', baslik: 'Marka ve kurallar', aciklama: 'İçerik ve reklam metinlerini size uygun yazmamız için.', sorular: [
    { id: 'ses_tonu', ad: 'Markanızın konuşma tonu', tur: 'secim', modul: 'ai_tanimi', secenekler: ['Samimi', 'Kurumsal', 'Eğlenceli', 'Lüks ve sade'] },
    { id: 'kurallar', ad: 'Kullanılmasın dediğiniz söz, görsel ya da konu', tur: 'uzun', modul: 'ai_tanimi' },
    { id: 'rakipler', ad: 'Rakipleriniz', tur: 'uzun', modul: 'ai_tanimi', ipucu: 'Ad ya da web sitesi' },
    { id: 'urunler', ad: 'Öne çıkmasını istediğiniz ürün ya da hizmetler', tur: 'uzun', modul: 'ai_tanimi' }] }
];
const KONTROL = { id: 'kontrol', ad: 'Kontrol' };
// IDOS kataloğundaki uzunluk sınırları (app/services/musteri_formu.py LIMITLER).
const UZUNLUK = { firma_adi: 200, yetkili: 120, fatura_eposta: 254, vergi_dairesi: 100, fatura_adresi: 500 };

export function sorulanAdimlar(t) {
  const metin = JSON.parse(t.kalemler || '[]').map((k) => `${k.ad || ''} ${k.aciklama || ''}`).join(' ').toLocaleLowerCase('tr-TR');
  return ADIMLAR.map((a) => ({ ...a, sorular: a.sorular.filter((s) => !s.kosul || s.kosul.some((k) => metin.includes(k))) })).filter((a) => a.sorular.length);
}
const tumSorular = (adimlar) => adimlar.flatMap((a) => a.sorular);

// --- Doğrulama ---
export function dogrula(s, ham) {
  let v = kirp(ham, s.tur === 'uzun' ? 2000 : 300);
  if (!v) return { deger: '' };
  if (/(^|[^a-zçğıöşü])(şifre|sifre|parola|password|passwd|pw)/i.test(v)) return { hata: 'Forma şifre yazmayın.' };
  if (yasakliVeri(v)) return { hata: 'Kimlik, kart ya da IBAN numarası yazmayın.' };
  if (s.tur === 'secim') return s.secenekler.includes(v) ? { deger: v } : { hata: 'Listeden seçin.' };
  if (s.tur === 'para') { const rakam = v.replace(/\./g, '').replace(',', '.').replace(/[^\d.]/g, ''); if (!/\d/.test(rakam)) return { hata: 'Tutarı rakamla yazın.' }; const n = Number(rakam); return Number.isFinite(n) && n >= 0 && n < 1e9 ? { deger: String(Math.round(n)) } : { hata: 'Tutarı rakamla yazın.' }; }
  if (s.id === 'vergi_no') { v = v.replace(/\s/g, ''); if (!/^\d{10}$/.test(v)) return { hata: 'Vergi numarası 10 hanedir.' }; }
  const sinir = UZUNLUK[s.id]; if (sinir && v.length > sinir) return { hata: `En çok ${sinir} karakter yazın.` };
  if (s.id === 'telefon' && !/^[+0-9 ()-]{6,40}$/.test(v)) return { hata: 'Telefonu rakamla yazın.' };
  if ((s.id === 'meta_business' || s.id === 'meta_reklam')) { v = v.replace(/\s/g, ''); if (!/^\d{5,20}$/.test(v)) return { hata: 'Numara yalnız rakamdan oluşur.' }; }
  if (s.id === 'google_ads') { v = v.replace(/\s/g, ''); if (!/^(\d{10}|\d{3}-\d{3}-\d{4})$/.test(v)) return { hata: '123-456-7890 biçiminde yazın.' }; }
  if (s.id === 'web_sitesi') { if (!/^https?:\/\//i.test(v)) v = 'https://' + v; if (!/^https?:\/\/[^\s/]+\.[^\s/]+(\/\S*)?$/i.test(v)) return { hata: 'Geçerli bir web adresi yazın.' }; }
  if (s.id === 'instagram') { const ad = v.replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/.*$/, ''); if (!/^[A-Za-z0-9._]{1,30}$/.test(ad)) return { hata: 'Instagram kullanıcı adını yazın.' }; v = 'https://www.instagram.com/' + ad; }
  if (s.id === 'fatura_eposta' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return { hata: 'Geçerli bir e-posta yazın.' };
  return { deger: v };
}

// --- Veri ---
async function yanitlar(db, t) {
  const r = await db.prepare('SELECT soru, deger, kaynak, zaman FROM form_yanit WHERE teklif_id = ?').bind(t.id).all();
  return Object.fromEntries(r.results.map((x) => [x.soru, x]));
}
const onDolum = (s, mus) => (s.on && mus && mus[s.on] ? String(mus[s.on]) : s.kayit && mus && mus.kayit && mus.kayit[s.kayit] ? String(mus.kayit[s.kayit]) : '');
// IDOS kaydından yalnız firmanın kendi açık bilgileri (unvan, site, Instagram) önerilir. Hedef, bölge, kitle ve kural
// alanları ekibin iç notlarını taşıyabilir; müşteriye gösterilmez. Kayıt okunamazsa form boş alanla açılır.
async function kayitBilgisi(db, mus) {
  try {
    const r = await db.prepare('SELECT a.veri FROM musteriler m JOIN ana_musteri a ON a.musteri_id = m.ana_kayit_id WHERE m.id = ?').bind(mus.id).first();
    const v = r ? JSON.parse(r.veri) : null;
    return v && { unvan: v.unvan, web_sitesi: v.web_sitesi, instagram: v.sosyal && v.sosyal.instagram };
  } catch (e) { console.error('form ön dolum', e && e.message); return null; }
}
// 0'ı, 1'i, 3'ü, 6'sı, 17'si, 20'si: sayının okunuşuna göre belirtme eki.
export function belirtme(n) {
  const son = n % 10;
  if (son) return `${n}'${['', 'i', 'si', 'ü', 'ü', 'i', 'sı', 'si', 'i', 'u'][son]}`;
  return `${n}'${{ 0: 'ı', 10: 'u', 20: 'si', 30: 'u' }[n] || 'ı'}`;
}
const gorunenYanit = (s, v) => (s.tur === 'para' && /^\d+(\.\d+)?$/.test(v) ? `${Number(v).toLocaleString('tr-TR')} TL` : v);

// --- HTML ---
const EK_STIL = `main{max-width:1180px}.duzen{display:grid;grid-template-columns:300px 1fr;gap:24px;align-items:start}@media (max-width:760px){.duzen{grid-template-columns:1fr}}
.yan{background:#0F1A2E;color:#E6EAF0;border-radius:14px;padding:20px;display:flex;flex-direction:column;gap:10px}.yan h2{color:#fff;font-size:18px}
.cubuk{height:6px;border-radius:3px;background:#394352;overflow:hidden}.cubuk i{display:block;height:100%;background:#F7894A}
.yan a{color:#E6EAF0;text-decoration:none;padding:8px 10px;border-radius:8px;display:block}.yan a[aria-current]{background:#2A3546;font-weight:700}
.alan{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px}.yardim{font-size:13px;color:var(--tx2);font-weight:400}
.cipler{display:flex;gap:8px;flex-wrap:wrap}.cip{position:relative}.cip input{position:absolute;opacity:0;inset:0;margin:0;cursor:pointer}
.cip span{display:block;padding:10px 14px;border:1px solid var(--line);border-radius:10px;font-weight:500}.cip input:checked+span{border-color:#2563EB;background:#E8F0FE;color:#1D4ED8;font-weight:600}
.cip input:focus-visible+span{outline:2px solid #2563EB;outline-offset:2px}.alt{display:flex;justify-content:space-between;gap:10px;border-top:1px solid var(--line);padding-top:16px}`;

function cerceve(kac, sayfa, t, mus, adimlar, aktif, sayilar, govde) {
  const yuzde = sayilar.toplam ? Math.round((sayilar.dolu / sayilar.toplam) * 100) : 0;
  const nav = [...adimlar, KONTROL].map((a) => { const tamam = a.sorular && a.sorular.every((s) => !s.zorunlu || (sayilar.y[s.id] && sayilar.y[s.id].deger)) && a.sorular.some((s) => sayilar.y[s.id]);
    return `<a href="/teklif/${t.musteri_anahtari}/form/${a.id}"${a.id === aktif ? ' aria-current="step"' : ''}>${tamam ? '✓ ' : ''}${kac(a.ad)}</a>`; }).join('');
  return sayfa(`<style>${EK_STIL}</style><div class="duzen"><nav class="yan" aria-label="Form adımları"><h2>${kac((mus && (mus.firma || mus.ad)) || 'Firmanız')} için başlangıç formu</h2>
<span class="ince" style="color:#B4BECB">Yaklaşık 10 dakika. ${sayilar.toplam} sorunun ${belirtme(sayilar.dolu)} tamam.</span>
<div class="cubuk" role="progressbar" aria-valuenow="${yuzde}" aria-valuemin="0" aria-valuemax="100"><i style="width:${yuzde}%"></i></div>${nav}</nav>
<div style="display:flex;flex-direction:column;gap:16px">${govde}</div></div>`, { baslik: 'Başlangıç formu · Idexya' });
}

function soruHtml(kac, s, y, mus, hata) {
  const deger = y ? y.deger : onDolum(s, mus);
  const kaynak = !y && deger ? (s.kayit ? 'Kayıtlarımızdan aldık; yanlışsa düzeltin' : 'Görüşmemizden aldık; yanlışsa düzeltin') : s.ipucu || '';
  const not = `${hata ? `<span class="yardim" style="color:var(--err)" role="alert">${kac(hata)}</span>` : ''}${kaynak ? `<span class="yardim">${kac(kaynak)}</span>` : ''}`;
  if (s.tur === 'secim') return `<fieldset style="border:0;padding:0;margin:0;display:flex;flex-direction:column;gap:8px;grid-column:1/-1"><legend style="font-size:14px;font-weight:600;margin-bottom:8px">${kac(s.ad)}</legend>
<div class="cipler">${s.secenekler.map((o) => `<label class="cip"><input type="radio" name="${s.id}" value="${kac(o)}"${o === deger ? ' checked' : ''}><span>${kac(o)}</span></label>`).join('')}</div>${not}</fieldset>`;
  const giris = s.tur === 'uzun' ? `<textarea name="${s.id}" rows="3" maxlength="2000">${kac(deger)}</textarea>`
    : `<input name="${s.id}" value="${kac(deger)}" maxlength="300"${s.tur === 'para' ? ' inputmode="numeric"' : ''} autocomplete="off">`;
  return `<label${s.tur === 'uzun' ? ' style="grid-column:1/-1"' : ''}><span>${kac(s.ad)}${s.zorunlu ? '' : ' <span class="yardim">(isteğe bağlı)</span>'}</span>${giris}${not}</label>`;
}

// --- İstek ---
// ctx: { db, env, istek, t, mus, kac, sayfa, git, formOku, yol (teklif yolu) }; adim: null | adım kimliği
export async function formIstegi(ctx, adim) {
  const { db, env, istek, t, kac, sayfa, git } = ctx;
  const mus = ctx.mus ? { ...ctx.mus, kayit: await kayitBilgisi(db, ctx.mus) } : ctx.mus;
  const adimlar = sorulanAdimlar(t), sorular = tumSorular(adimlar);
  const tabanYol = `${ctx.yol}/form`;
  const y = await yanitlar(db, t);
  const sayilar = { toplam: sorular.length, dolu: sorular.filter((s) => y[s.id] && y[s.id].deger).length, y };
  const gonderildi = !!t.form_gonderim;
  if (!adim) return git(`${tabanYol}/${gonderildi ? 'kontrol' : (adimlar.find((a) => a.sorular.some((s) => !(y[s.id] && y[s.id].deger))) || KONTROL).id}`);

  if (adim === 'kontrol') {
    if (istek.method === 'POST') {
      if (gonderildi) return git(`${tabanYol}/kontrol`);
      const eksik = sorular.filter((s) => s.zorunlu && !(y[s.id] && y[s.id].deger));
      if (eksik.length) return kontrolSayfasi(ctx, adimlar, y, sayilar, `Göndermeden önce şunları doldurun: ${eksik.map((s) => s.ad).join(', ')}.`);
      const z = simdi();
      const r = await db.prepare('UPDATE teklifler SET form_gonderim = ?, form_surum = ? WHERE id = ? AND form_gonderim IS NULL').bind(z, FORM_SURUM, t.id).run();
      if (r.meta && r.meta.changes) {
        await db.prepare('INSERT INTO kayitlar (id, musteri_id, zaman, tur, baslik, detay, kim) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(kimlik(), t.musteri_id, z, 'teklif', 'Müşteri başlangıç formunu gönderdi', `${t.no} · ${sayilar.dolu}/${sayilar.toplam} yanıt`, 'Müşteri (teklif bağlantısı)').run();
        if (ctx.arkada) await ctx.arkada(teklifFormGonder(env, t.id).catch((e) => console.error('form idos', e && e.message)));
        await ekibeBildir(env, 'Başlangıç formu geldi', [['Müşteri', (mus && (mus.firma || mus.ad)) || '—'], ['Teklif', t.no], ['Yanıt', `${sayilar.dolu}/${sayilar.toplam}`]]).catch(() => {});
      }
      return git(`${tabanYol}/kontrol?s=gonderildi`);
    }
    return kontrolSayfasi(ctx, adimlar, y, { ...sayilar }, null, new URL(istek.url).searchParams.get('s') === 'gonderildi');
  }

  const i = adimlar.findIndex((a) => a.id === adim);
  if (i < 0) return git(tabanYol);
  const a = adimlar[i], sonraki = (adimlar[i + 1] || KONTROL).id, onceki = i > 0 ? adimlar[i - 1].id : null;
  let hatalar = {};
  if (istek.method === 'POST') {
    if (gonderildi) return git(`${tabanYol}/kontrol`);
    const f = await ctx.formOku(istek);
    if (!f) return git(`${tabanYol}/${adim}`);
    const yazilacak = [];
    for (const s of a.sorular) {
      const sonuc = dogrula(s, f.get(s.id));
      if (sonuc.hata) { hatalar[s.id] = sonuc.hata; continue; }
      const eski = y[s.id];
      if (!sonuc.deger && !eski) continue;
      if (eski && eski.deger === sonuc.deger) continue;
      const kaynak = !eski && sonuc.deger === onDolum(s, mus) ? 'on_dolum' : 'musteri';
      // Gönderilmiş forma yazılmaz (eşzamanlı "Gönder" ile yarışta da): koşul aynı ifadede.
      yazilacak.push(db.prepare(`INSERT INTO form_yanit (teklif_id, soru, deger, kaynak, zaman)
        SELECT ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM teklifler WHERE id = ? AND form_gonderim IS NULL)
        ON CONFLICT(teklif_id, soru) DO UPDATE SET deger = excluded.deger, kaynak = excluded.kaynak, zaman = excluded.zaman`).bind(t.id, s.id, sonuc.deger, kaynak, simdi(), t.id));
    }
    if (yazilacak.length) await db.batch(yazilacak);
    if (!Object.keys(hatalar).length) return git(`${tabanYol}/${f.get('geri') ? onceki || adim : sonraki}`);
    Object.assign(y, await yanitlar(db, t));
  }
  const kayit = Object.values(y).map((x) => x.zaman).sort().pop();
  const saat = kayit ? new Date(new Date(kayit).getTime() + 3 * 3600000).toISOString().slice(11, 16).replace(':', '.') : null;
  return cerceve(kac, sayfa, t, mus, adimlar, adim, sayilar, `<section class="kart"><h1>${kac(a.baslik)}</h1><p class="ince">${kac(a.aciklama)}</p>
${a.sifre ? '<p class="not ok">Şifre istemiyoruz. Forma şifre yazmayın.</p>' : ''}
${gonderildi ? '<p class="not">Formu gönderdiniz; yanıtlar artık değiştirilemez. Düzeltme için Idexya ile iletişime geçin.</p>' : ''}
<form method="post" action="${tabanYol}/${adim}" style="display:flex;flex-direction:column;gap:18px"><div class="alan">${a.sorular.map((s) => soruHtml(kac, s, y[s.id], mus, hatalar[s.id])).join('')}</div>
${gonderildi ? '' : `<div class="alt">${onceki ? '<button type="submit" name="geri" value="1">‹ Geri</button>' : '<span></span>'}<button class="ana" type="submit">Kaydet ve ilerle</button></div>`}</form>
${saat ? `<p class="ince" style="text-align:center">Yanıtlarınız saat ${saat} itibarıyla kaydedildi. Formu kapatıp sonra sürdürebilirsiniz.</p>` : ''}</section>`);
}

function kontrolSayfasi(ctx, adimlar, y, sayilar, hata, yeniGonderildi = false) {
  const { kac, sayfa, t, mus } = ctx;
  const tabanYol = `${ctx.yol}/form`;
  const gonderildi = !!t.form_gonderim || yeniGonderildi;
  const bolumler = adimlar.map((a) => `<section class="kart"><div style="display:flex;justify-content:space-between;gap:10px"><h2>${kac(a.ad)}</h2>${gonderildi ? '' : `<a href="${tabanYol}/${a.id}">Düzelt</a>`}</div>
<dl>${a.sorular.map((s) => `<dt>${kac(s.ad)}</dt><dd style="text-align:left">${y[s.id] && y[s.id].deger ? kac(gorunenYanit(s, y[s.id].deger)) : '<span class="ince">—</span>'}</dd>`).join('')}</dl></section>`).join('');
  return cerceve(kac, sayfa, t, mus, adimlar, 'kontrol', sayilar, `${yeniGonderildi || t.form_gonderim ? '<p class="not ok" role="status">Formunuz bize ulaştı. Teşekkür ederiz; yanıtları inceleyip kurulum için sizinle iletişime geçeceğiz.</p>' : ''}
${hata ? `<p class="not hata" role="alert">${kac(hata)}</p>` : ''}<section class="kart"><h1>Kontrol</h1><p class="ince">Yanıtlarınızı gözden geçirin. Gönderdikten sonra değiştirilemez.</p></section>${bolumler}
${gonderildi ? '' : `<form method="post" action="${tabanYol}/kontrol"><button class="ana" type="submit">Formu gönder</button></form>`}`);
}
