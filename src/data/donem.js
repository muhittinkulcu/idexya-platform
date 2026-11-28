// Ortak dönem (Muhittin, 28 Kas 2026: "Müşteriler / Platformlar / Tarih tüm yazılım genelinde aynı yerde navbarda").
// Seçim kabuğun `idx-donem` anahtarında, IDOS adres biçimindedir: { d: '30' } ya da { d: 'ozel', d1, d2 } (kabuk-cekirdek.js
// donemOku / donemYaz). Bu dosya saf işlevlerdir (DOM yok): üst çubuktaki tarih seçicisi, sayfa betikleri ve testler aynı
// hesabı kullanır. Hesap IDOS web/src/lib/donem.ts dönemHesapla ile aynıdır: "Son n gün" dünle biter (bugün hariç),
// "Bu ay" ayın ilk gününden düne kadardır (ay bugün başladıysa bugün), tarihler İstanbul saatine göredir.

// Panelin seçicide gösterdiği hazır dönemler (sıra seçicideki sıradır). Öteki IDOS adları da okunur ve hesaplanır.
export const HAZIR = [
  { k: '7', ad: 'Son 7 gün' }, { k: '14', ad: 'Son 14 gün' }, { k: '28', ad: 'Son 28 gün' }, { k: '30', ad: 'Son 30 gün' },
  { k: '90', ad: 'Son 90 gün' }, { k: 'buay', ad: 'Bu ay' }, { k: 'gecenay', ad: 'Geçen ay' }
];
export const VARSAYILAN = { d: '30' };
const GUN_MS = 86400000;
const GUN = /^\d{4}-\d{2}-\d{2}$/;
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

// İstanbul'da bugünün tarihi (YYYY-AA-GG). Testler sabit gün verir.
export const bugunIst = (t = Date.now()) => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
export const gunEkle = (g, n) => new Date(new Date(`${g}T12:00:00Z`).getTime() + n * GUN_MS).toISOString().slice(0, 10);
export const gunFarki = (a, b) => Math.round((new Date(`${b}T12:00:00Z`) - new Date(`${a}T12:00:00Z`)) / GUN_MS);
// 2026-11-01 → 01.11.2026
export const tarihYaz = (g) => (GUN.test(g || '') ? g.split('-').reverse().join('.') : '—');
const ayinSonGunu = (ay) => new Date(Date.UTC(Number(ay.slice(0, 4)), Number(ay.slice(5, 7)), 0)).toISOString().slice(0, 10);

// Kayıttan dönem: { k, from, to, ad }. Bilinmeyen ya da geçersiz kayıt → son 30 gün (IDOS gibi).
export function donemHesapla(x, bugun = bugunIst()) {
  const k = x && typeof x.d === 'string' ? x.d : '30';
  const dun = gunEkle(bugun, -1);
  if (k === 'ozel' && GUN.test(x.d1 || '') && GUN.test(x.d2 || '')) {
    const [a, b] = x.d1 <= x.d2 ? [x.d1, x.d2] : [x.d2, x.d1];
    const son = b > bugun ? bugun : b;
    return { k: 'ozel', from: a > son ? son : a, to: son, ad: 'Özel aralık' };
  }
  if (k === 'dun') return { k, from: dun, to: dun, ad: 'Dün' };
  if (k === 'bugun') return { k, from: bugun, to: bugun, ad: 'Bugün' };
  if (k === 'bugundun') return { k, from: dun, to: bugun, ad: 'Bugün ve dün' };
  const acik = (from, ad) => ({ k, from, to: from > dun ? bugun : dun, ad });
  const pazartesi = gunEkle(bugun, -((new Date(`${bugun}T12:00:00Z`).getUTCDay() + 6) % 7));
  const yil = Number(bugun.slice(0, 4)), ceyrek = Math.floor((Number(bugun.slice(5, 7)) - 1) / 3);
  const ceyrekBasi = (y, c) => `${y + Math.floor(c / 4)}-${String((((c % 4) + 4) % 4) * 3 + 1).padStart(2, '0')}-01`;
  if (k === 'buhafta') return acik(pazartesi, 'Bu hafta');
  if (k === 'gecenhafta') return { k, from: gunEkle(pazartesi, -7), to: gunEkle(pazartesi, -1), ad: 'Geçen hafta' };
  if (k === 'buceyrek') return acik(ceyrekBasi(yil, ceyrek), 'Bu çeyrek');
  if (k === 'gecenceyrek') return { k, from: ceyrekBasi(yil, ceyrek - 1), to: gunEkle(ceyrekBasi(yil, ceyrek), -1), ad: 'Geçen çeyrek' };
  if (k === 'buyil') return acik(`${yil}-01-01`, 'Bu yıl');
  if (k === 'gecenyil') return { k, from: `${yil - 1}-01-01`, to: `${yil - 1}-12-31`, ad: 'Geçen yıl' };
  if (k === 'tum') return { k, from: '2015-01-01', to: bugun, ad: 'Maksimum' };
  if (k === 'buay') return acik(`${bugun.slice(0, 7)}-01`, 'Bu ay');
  if (k === 'gecenay') { const son = gunEkle(`${bugun.slice(0, 7)}-01`, -1); return { k, from: `${son.slice(0, 7)}-01`, to: son, ad: 'Geçen ay' }; }
  const n = [7, 14, 28, 30, 90].includes(Number(k)) ? Number(k) : 30;
  return { k: String(n), from: gunEkle(dun, -(n - 1)), to: dun, ad: `Son ${n} gün` };
}

// Seçicinin düğmesindeki metin: "01.11.2026 – 28.11.2026".
export const donemMetni = (p) => `${tarihYaz(p.from)} – ${tarihYaz(p.to)}`;
// Dönemdeki gün sayısı (iki uç dahil).
export const gunSayisi = (p) => gunFarki(p.from, p.to) + 1;
// Dönemin günleri, eskiden yeniye.
export const donemGunleri = (p) => Array.from({ length: gunSayisi(p) }, (_, i) => gunEkle(p.from, i));
// Zaman damgası ya da gün dönemin içinde mi? Zaman damgası İstanbul gününe çevrilir.
export function donemde(p, zaman) {
  if (!zaman) return false;
  const g = GUN.test(zaman) ? zaman : bugunIst(new Date(zaman).getTime());
  return g >= p.from && g <= p.to;
}

// Aylık sayfa (Muhasebe) için dönemin ayı (YYYY-AA): "Bu ay", "Geçen ay" ve tek aya düşen özel aralık o aydır; öteki
// dönemlerde bitiş gününün ayı. tam: dönem tam olarak bu ay mı (değilse seçici bunu söyler).
export function donemAyi(x, bugun = bugunIst()) {
  const p = donemHesapla(x, bugun);
  const ay = p.to.slice(0, 7);
  const tam = p.k === 'buay' || p.k === 'gecenay' || (p.k === 'ozel' && p.from === `${ay}-01` && (p.to === ayinSonGunu(ay) || p.to === bugun));
  return { ay, tam };
}
// Ay seçimi → kayıt: bu ay ve geçen ay hazır adlarıyla, öteki aylar o ayın tamamı (bugünü geçmez) özel aralık olarak.
export function aySecimi(ay, bugun = bugunIst()) {
  if (!/^\d{4}-\d{2}$/.test(ay || '')) return null;
  if (ay === bugun.slice(0, 7)) return { d: 'buay' };
  if (ay === gunEkle(`${bugun.slice(0, 7)}-01`, -1).slice(0, 7)) return { d: 'gecenay' };
  if (`${ay}-01` > bugun) return null;
  return { d: 'ozel', d1: `${ay}-01`, d2: ayinSonGunu(ay) };
}
export const ayGorunumu = (ay) => ({ from: `${ay}-01`, to: ayinSonGunu(ay) });
export const ayAdi = (ay) => `${AYLAR[Number(ay.slice(5, 7)) - 1]} ${ay.slice(0, 4)}`;
export const ayKaydir = (ay, n) => { const t = Number(ay.slice(0, 4)) * 12 + Number(ay.slice(5, 7)) - 1 + n; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`; };

// Verisi sınırlı bir kaynakta dönemin çizilebilen parçası: bitiş en geç sonGun (ör. dün), uzunluk en çok enCok gün.
// kirpildi: seçili dönemin bir kısmı dışarıda kaldı (sayfa bunu yazar).
export function donemPenceresi(p, sonGun, enCok) {
  const bitis = p.to < sonGun ? p.to : sonGun;
  const bas = p.from < bitis ? p.from : bitis;
  const tam = gunFarki(bas, bitis) + 1;
  const n = Math.max(1, Math.min(enCok, tam));
  return { n, bitis, kirpildi: bitis !== p.to || n !== gunSayisi(p) };
}
