// Ortak tarih seçici (IDOS geliştirme standardı §4; Muhittin, 2 Ara 2026: "tarih alanı her modülde farklı görünüyor").
// IDOS'taki TarihSecici.tsx'in birebir karşılığı, çatıdan bağımsız: solda "Popüler" hazır aralıklar (Meta sırası), sağda iki
// aylık takvim, başlangıç-bitiş alanları, "Karşılaştır" (önceki dönem, geçen yıl aynı dönem, özel aralık), "İptal" ve "Güncelle".
// "Maksimum" her sayfada listede durur; sayfa uzun aralığı okuyamıyorsa seçilemez görünür ve nedenini yazar (sessizce başka
// aralığa düşmez). Metinler textContent ile yazılır; innerHTML yok. Sınıflar ik-ta- önekli; stiller kabuk-tarih.css.

// ------------------------------------------------------------------ saf işlevler (DOM'a dokunmaz; test edilir)
export const HAZIR = [
  { k: 'bugun', ad: 'Bugün' }, { k: 'dun', ad: 'Dün' }, { k: '7', ad: 'Son 7 gün' }, { k: 'gecenceyrek', ad: 'Geçen çeyrek' },
  { k: 'bugundun', ad: 'Bugün ve dün' }, { k: '14', ad: 'Son 14 gün' }, { k: '28', ad: 'Son 28 gün' }, { k: '30', ad: 'Son 30 gün' }, { k: '90', ad: 'Son 90 gün' },
  { k: 'buhafta', ad: 'Bu hafta' }, { k: 'gecenhafta', ad: 'Geçen hafta' }, { k: 'buay', ad: 'Bu ay' }, { k: 'gecenay', ad: 'Geçen ay' },
  { k: 'buceyrek', ad: 'Bu çeyrek' }, { k: 'buyil', ad: 'Bu yıl' }, { k: 'gecenyil', ad: 'Geçen yıl' },
];
export const POPULER = 4;
export const MAKSIMUM = { k: 'tum', ad: 'Maksimum' };
export const MAKSIMUM_BASI = '2015-01-01';
export const KARSILASTIRMA = [{ k: 'onceki', ad: 'Önceki dönem' }, { k: 'yil', ad: 'Geçen yıl aynı dönem' }, { k: 'ozel', ad: 'Özel aralık' }];
const SON_N = [7, 14, 28, 30, 90];
const GUN_MS = 86400000;
const TARIH = /^\d{4}-\d{2}-\d{2}$/;
export const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const GUNLER = ['Pzt', 'Sal', 'Çrş', 'Prş', 'Cum', 'Cts', 'Paz'];

export const istGun = (t = new Date()) => t.toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
const ekle = (t, n) => new Date(new Date(`${t}T12:00:00Z`).getTime() + n * GUN_MS).toISOString().slice(0, 10);
export const tarihYaz = (s) => (TARIH.test(s || '') ? `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)}` : '—');

/** Anahtardan dönem {from, to, ad}. Bilinmeyen anahtar → son 30 gün. simdi: testte sabit an. */
export function donemHesapla(k, d1, d2, simdi = new Date()) {
  const bugun = istGun(simdi), dun = istGun(new Date(simdi.getTime() - GUN_MS));
  if (k === 'ozel' && TARIH.test(d1 || '') && TARIH.test(d2 || '')) {
    const [a, b] = d1 <= d2 ? [d1, d2] : [d2, d1]; const son = b > bugun ? bugun : b;
    return { from: a > son ? son : a, to: son, ad: 'Özel aralık' };
  }
  if (k === 'tum') return { from: MAKSIMUM_BASI, to: bugun, ad: MAKSIMUM.ad };
  if (k === 'dun') return { from: dun, to: dun, ad: 'Dün' };
  if (k === 'bugun') return { from: bugun, to: bugun, ad: 'Bugün (gün sürüyor)' };
  if (k === 'bugundun') return { from: dun, to: bugun, ad: 'Bugün ve dün (gün sürüyor)' };
  const acik = (from, ad) => ({ from, to: from > dun ? bugun : dun, ad: from > dun ? `${ad} (gün sürüyor)` : ad });
  const pazartesi = ekle(bugun, -((new Date(`${bugun}T12:00:00Z`).getUTCDay() + 6) % 7));
  const yil = Number(bugun.slice(0, 4)), ceyrek = Math.floor((Number(bugun.slice(5, 7)) - 1) / 3);
  const ceyrekBasi = (y, c) => `${y + Math.floor(c / 4)}-${String((((c % 4) + 4) % 4) * 3 + 1).padStart(2, '0')}-01`;
  if (k === 'buhafta') return acik(pazartesi, 'Bu hafta');
  if (k === 'gecenhafta') return { from: ekle(pazartesi, -7), to: ekle(pazartesi, -1), ad: 'Geçen hafta' };
  if (k === 'buceyrek') return acik(ceyrekBasi(yil, ceyrek), 'Bu çeyrek');
  if (k === 'gecenceyrek') return { from: ceyrekBasi(yil, ceyrek - 1), to: ekle(ceyrekBasi(yil, ceyrek), -1), ad: 'Geçen çeyrek' };
  if (k === 'buyil') return acik(`${yil}-01-01`, 'Bu yıl');
  if (k === 'gecenyil') return { from: `${yil - 1}-01-01`, to: `${yil - 1}-12-31`, ad: 'Geçen yıl' };
  if (k === 'buay') return acik(`${bugun.slice(0, 7)}-01`, 'Bu ay');
  if (k === 'gecenay') { const son = ekle(`${bugun.slice(0, 7)}-01`, -1); return { from: `${son.slice(0, 7)}-01`, to: son, ad: 'Geçen ay' }; }
  const n = SON_N.includes(Number(k)) ? Number(k) : 30;
  return { from: ekle(dun, -(n - 1)), to: dun, ad: `Son ${n} gün` };
}

/** Dönemin eşit uzunluktaki önceki dönemi. */
export function oncekiDonem(d) {
  const gun = Math.round((new Date(`${d.to}T12:00:00Z`) - new Date(`${d.from}T12:00:00Z`)) / GUN_MS) + 1;
  return { from: ekle(d.from, -gun), to: ekle(d.from, -1), ad: 'Önceki dönem' };
}

/** Karşılaştırma dönemi; Maksimumun önceki dönemi yoktur (yalnız özel aralık). */
export function karsilastirmaDonemi(d, k, k1, k2) {
  if (k === 'ozel') {
    if (!(TARIH.test(k1 || '') && TARIH.test(k2 || ''))) return null;
    const [a, b] = k1 <= k2 ? [k1, k2] : [k2, k1]; return { from: a, to: b, ad: 'Özel aralık' };
  }
  if (!k || k === 'yok' || d.ad === MAKSIMUM.ad) return null;
  if (k === 'yil') { const g = (s) => `${Number(s.slice(0, 4)) - 1}${s.slice(4)}`.replace(/-02-29$/, '-02-28'); return { from: g(d.from), to: g(d.to), ad: 'Geçen yıl' }; }
  return oncekiDonem(d);
}

/** Düğmede ve alt başlıkta görünen kısa ad: özel aralıkta tarihler. */
export const donemMetni = (d) => (d.ad === 'Özel aralık' ? `${tarihYaz(d.from)} – ${tarihYaz(d.to)}` : d.ad);

// ------------------------------------------------------------------ bileşen
function h(etiket, oz = {}, ...cocuk) {
  const e = document.createElement(etiket);
  for (const [k, v] of Object.entries(oz)) {
    if (k === 'metin') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...cocuk.flat().filter((x) => x != null && x !== false));
  return e;
}
const SVG = 'http://www.w3.org/2000/svg';
function simge(yollar, boy = 15) {
  const s = document.createElementNS(SVG, 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: boy, height: boy, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v);
  for (const d of yollar) { const p = document.createElementNS(SVG, 'path'); p.setAttribute('d', d); s.append(p); }
  return s;
}
const TAKVIM = ['M8 2v4', 'M16 2v4', 'M3 10h18', 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z'];
const ASAGI = ['M6 9l6 6 6-6'], SOL = ['M15 6l-6 6 6 6'], SAG = ['M9 6l6 6-6 6'];
const ayKaydir = (y, a, n) => { const t = a + n; return [y + Math.floor(t / 12), ((t % 12) + 12) % 12]; };
const iso = (y, a, g) => `${y}-${String(a + 1).padStart(2, '0')}-${String(g).padStart(2, '0')}`;

/**
 * Tarih seçiciyi yuvaya kurar.
 * secenek: {
 *   durum: { d, d1?, d2?, k?, k1?, k2? }   // geçerli seçim (adres ya da ortak anahtar)
 *   degisti(yeni)                         // "Güncelle": aynı biçimde yeni seçim; sayfa adrese / ortak anahtara yazar
 *   maksimum: true | 'neden metni'        // true: seçilir; metin: seçilemez görünür, neden yazar (varsayılan: neden yok, seçilir)
 *   kiyas: boolean                        // sayfa değişim gösteriyor mu (göstermiyorsa karşılaştırma yine seçilir, not düşer)
 *   etkisiz: 'metin'                      // sayfa tarihe göre değişmiyorsa (soluk nokta ve açıklama)
 * }
 * Dönüş: { guncelle(durum), kaldir() }
 */
export function tarihSeciciKur(yuva, secenek = {}) {
  let durum = { ...(secenek.durum || { d: '30' }) };
  const maksNeden = typeof secenek.maksimum === 'string' ? secenek.maksimum : '';
  const metin = h('span', { class: 'ik-ta-metin' }), kiyasMetin = h('span', { class: 'ik-ta-kiyas' });
  const dugme = h('button', { type: 'button', class: 'ik-ta-dugme', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-label': 'Tarih aralığı ve karşılaştırma' },
    simge(TAKVIM), h('span', { class: 'ik-ta-yazi' }, metin, kiyasMetin),
    secenek.etkisiz ? h('span', { class: 'ik-ta-nokta', role: 'img', 'aria-label': 'Bu sayfa tarih aralığına göre değişmez' }) : null, simge(ASAGI, 14));
  const kap = h('div', { class: 'ik-ta' }, dugme);
  yuva.replaceChildren(kap);
  let pencere = null;

  const ciz = () => {
    const d = donemHesapla(durum.d, durum.d1, durum.d2), kd = karsilastirmaDonemi(d, durum.k || 'onceki', durum.k1, durum.k2);
    metin.textContent = durum.d === 'tum' ? `Maksimum – ${tarihYaz(d.to)}` : `${tarihYaz(d.from)} – ${tarihYaz(d.to)}`;
    kiyasMetin.textContent = kd && secenek.kiyas ? `Kıyas: ${tarihYaz(kd.from)} – ${tarihYaz(kd.to)}` : '';
    kiyasMetin.hidden = !kiyasMetin.textContent;
    dugme.title = [`${donemMetni(d)}.`, secenek.etkisiz || ''].filter(Boolean).join(' ');
  };

  const kapat = () => { if (!pencere) return; pencere.remove(); pencere = null; dugme.setAttribute('aria-expanded', 'false'); document.removeEventListener('mousedown', disari, true); document.removeEventListener('keydown', tus, true); };
  const disari = (e) => { if (!kap.contains(e.target)) kapat(); };
  const tus = (e) => { if (e.key === 'Escape') { kapat(); dugme.focus(); } };

  const ac = () => {
    const bugun = istGun(), dun = istGun(new Date(Date.now() - GUN_MS));
    const d0 = donemHesapla(durum.d, durum.d1, durum.d2);
    // Taslak: "Güncelle"ye kadar sayfa değişmez.
    const t = { a: durum.d, d1: d0.from, d2: d0.to, kAcik: (durum.k || 'onceki') !== 'yok', kTur: !durum.k || durum.k === 'yok' ? 'onceki' : durum.k, k1: durum.k1 || '', k2: durum.k2 || '', ustte: '', hepsi: true };
    let [gy, ga] = ayKaydir(Number(d0.to.slice(0, 4)), Number(d0.to.slice(5, 7)) - 1, -1);
    const liste = h('ul', { class: 'ik-ta-liste', role: 'radiogroup', 'aria-label': 'Hazır aralıklar' });
    const aylar = h('div', { class: 'ik-ta-aylar' });
    const secim = h('select', { class: 'ik-ta-alan', 'aria-label': 'Hazır aralık' });
    const g1 = h('input', { type: 'date', class: 'ik-ta-alan', 'aria-label': 'Başlangıç' }), g2 = h('input', { type: 'date', class: 'ik-ta-alan', 'aria-label': 'Bitiş' });
    const anahtar = h('button', { type: 'button', role: 'switch', class: 'ik-ta-anahtar', 'aria-label': 'Karşılaştır' }, h('span'));
    const turler = h('div', { class: 'ik-ta-turler', role: 'radiogroup', 'aria-label': 'Karşılaştırma' });
    const kNot = h('p', { class: 'ik-ta-not' });
    const ozet = h('div', { class: 'ik-ta-ozet' });
    const guncelleD = h('button', { type: 'button', class: 'ik-ta-ana' , metin: 'Güncelle' });

    const hazirlar = [...HAZIR, MAKSIMUM];
    const taslak = () => (t.d1 && t.d2 ? donemHesapla(t.a, t.d1, t.d2) : null);
    const taslakKiyas = () => { const d = taslak(); return d && t.kAcik ? karsilastirmaDonemi(d, t.kTur, t.k1, t.k2) : null; };
    const gecerli = () => Boolean(t.d1 && t.d2 && t.d1 <= t.d2) && !(t.kAcik && t.kTur === 'ozel' && !(t.k1 && t.k2 && t.k1 <= t.k2 && t.k2 <= dun));
    const hazirSec = (k) => { if (k === 'tum' && maksNeden) return; const p = donemHesapla(k); t.a = k; t.d1 = p.from; t.d2 = p.to; [gy, ga] = ayKaydir(Number(p.to.slice(0, 4)), Number(p.to.slice(5, 7)) - 1, -1); yenile(); };
    const gunSec = (g) => { if (!t.d1 || t.d2) { t.a = 'ozel'; t.d1 = g; t.d2 = ''; } else { const [a, b] = g < t.d1 ? [g, t.d1] : [t.d1, g]; t.d1 = a; t.d2 = b; } yenile(); };

    const ay = (y, a) => {
      const ilk = (new Date(Date.UTC(y, a, 1)).getUTCDay() + 6) % 7, gunSay = new Date(Date.UTC(y, a + 1, 0)).getUTCDate();
      const son = t.d2 || t.ustte; const [bas, bit] = t.d1 && son ? (t.d1 <= son ? [t.d1, son] : [son, t.d1]) : [t.d1, t.d1];
      const kd = taslakKiyas();
      const ays = h('select', { class: 'ik-ta-ay-sec', 'aria-label': 'Ay', onchange: (e) => { [gy, ga] = a === ga && y === gy ? [gy, Number(e.target.value)] : ayKaydir(y, Number(e.target.value), -1); yenile(); } },
        AYLAR.map((x, i) => h('option', { value: i, selected: i === a, disabled: iso(y, i, 1) > bugun, metin: x })));
      const yils = h('select', { class: 'ik-ta-ay-sec', 'aria-label': 'Yıl', onchange: (e) => { [gy, ga] = a === ga && y === gy ? [Number(e.target.value), ga] : ayKaydir(Number(e.target.value), a, -1); yenile(); } },
        Array.from({ length: Number(bugun.slice(0, 4)) - 2014 }, (_, i) => Number(bugun.slice(0, 4)) - i).map((x) => h('option', { value: x, selected: x === y, metin: String(x) })));
      const izgara = h('div', { class: 'ik-ta-gunler' }, Array.from({ length: ilk }, () => h('span')));
      for (let i = 1; i <= gunSay; i++) {
        const g = iso(y, a, i), ileri = g > bugun, icinde = Boolean(bas && bit && g >= bas && g <= bit), uc = Boolean(bas) && (g === bas || g === bit);
        const kiyasta = Boolean(kd && g >= kd.from && g <= kd.to);
        izgara.append(h('button', { type: 'button', class: 'ik-ta-gun' + (icinde && !uc ? ' ik-icinde' : '') + (uc ? ' ik-uc' : '') + (g === bugun && !uc ? ' ik-bugun' : ''),
          disabled: ileri, 'aria-label': tarihYaz(g), 'aria-pressed': String(uc), onclick: () => gunSec(g), onmouseenter: () => { if (t.d1 && !t.d2) { t.ustte = g; yenileAylar(); } } },
          String(i), kiyasta ? h('span', { class: 'ik-ta-kiyas-cizgi', 'aria-hidden': 'true' }) : null));
      }
      return h('div', { class: 'ik-ta-ay' }, h('div', { class: 'ik-ta-ay-bas' }, ays, yils),
        h('div', { class: 'ik-ta-hafta' }, GUNLER.map((x) => h('span', { metin: x }))), izgara);
    };
    const yenileAylar = () => {
      const [sy, sa] = ayKaydir(gy, ga, 1);
      aylar.replaceChildren(h('button', { type: 'button', class: 'ik-ta-ok ik-sol', 'aria-label': 'Önceki ay', onclick: () => { [gy, ga] = ayKaydir(gy, ga, -1); yenileAylar(); } }, simge(SOL, 16)),
        ay(gy, ga), ay(sy, sa), h('button', { type: 'button', class: 'ik-ta-ok ik-sag', 'aria-label': 'Sonraki ay', onclick: () => { [gy, ga] = ayKaydir(gy, ga, 1); yenileAylar(); } }, simge(SAG, 16)));
    };
    const yenile = () => {
      const ogeler = [...hazirlar.slice(0, POPULER), ...(t.hepsi ? hazirlar.slice(POPULER) : []), ...(t.hepsi || t.a === 'ozel' ? [{ k: 'ozel', ad: 'Özel' }] : [])];
      liste.replaceChildren(h('li', { class: 'ik-ta-baslik', role: 'presentation', metin: 'Popüler' }),
        ...ogeler.map((x, i) => {
          const kapali = x.k === 'tum' && maksNeden;
          return h('li', { role: 'presentation', class: i === POPULER ? 'ik-ta-ayrac' : null }, h('button', { type: 'button', role: 'radio', class: 'ik-ta-oge', 'aria-checked': String(t.a === x.k),
            'aria-disabled': kapali ? 'true' : null, 'aria-label': kapali ? `${x.ad}: seçilemez. ${maksNeden}` : null, onclick: () => (x.k === 'ozel' ? (t.a = 'ozel', t.d2 = '', yenile()) : hazirSec(x.k)) },
            h('span', { class: 'ik-ta-radyo', 'aria-hidden': 'true' }), h('span', { metin: x.ad }), kapali ? h('small', { metin: maksNeden }) : null));
        }),
        h('li', { role: 'presentation' }, h('button', { type: 'button', class: 'ik-ta-daha', 'aria-expanded': String(t.hepsi), onclick: () => { t.hepsi = !t.hepsi; yenile(); } }, t.hepsi ? 'Daha az gör' : 'Daha fazla gör')));
      secim.replaceChildren(...[...hazirlar, { k: 'ozel', ad: 'Özel' }].map((x) => h('option', { value: x.k, selected: t.a === x.k, disabled: x.k === 'tum' && maksNeden ? true : null, metin: x.ad })));
      g1.value = t.d1 || ''; g1.max = t.d2 || bugun; g2.value = t.d2 || ''; g2.min = t.d1 || ''; g2.max = bugun;
      anahtar.setAttribute('aria-checked', String(t.kAcik));
      turler.hidden = !t.kAcik;
      turler.replaceChildren(...[...KARSILASTIRMA.map((x) => h('button', { type: 'button', role: 'radio', class: 'ik-ta-tur', 'aria-checked': String(t.kTur === x.k), onclick: () => { t.kTur = x.k; yenile(); }, metin: x.ad })),
        t.kTur === 'ozel' ? h('span', { class: 'ik-ta-ozel' },
          h('input', { type: 'date', class: 'ik-ta-alan ik-kucuk', 'aria-label': 'Karşılaştırma başlangıcı', value: t.k1, max: dun, onchange: (e) => { t.k1 = e.target.value; yenile(); } }), h('span', { metin: '–' }),
          h('input', { type: 'date', class: 'ik-ta-alan ik-kucuk', 'aria-label': 'Karşılaştırma bitişi', value: t.k2, max: dun, onchange: (e) => { t.k2 = e.target.value; yenile(); } })) : null].filter(Boolean));
      kNot.textContent = !secenek.kiyas ? 'Bu sayfa değişim göstermiyor; seçim, değişim gösteren sayfalara taşınır.'
        : t.a === 'tum' && t.kAcik && t.kTur !== 'ozel' ? 'Maksimum aralığın önceki dönemi yoktur; karşılaştırmak için özel aralık seç.' : '';
      kNot.hidden = !kNot.textContent;
      const kd = taslakKiyas();
      ozet.replaceChildren(h('p', { class: 'ik-ta-ozet-tarih', metin: `${t.d1 ? tarihYaz(t.d1) : '—'} – ${t.d2 ? tarihYaz(t.d2) : 'bitişi seç'}` }),
        ...(kd ? [h('p', { class: 'ik-ta-ozet-kiyas', metin: `Kıyas: ${tarihYaz(kd.from)} – ${tarihYaz(kd.to)}` })] : []),
        t.d2 >= bugun ? h('p', { class: 'ik-ta-uyari', metin: 'Bugün sürüyor: günün verisi eksiktir, karşılaştırma düşük görünebilir.' }) : h('p', { class: 'ik-ta-ozet-not', metin: 'Tarihler İstanbul saatine göre.' }));
      guncelleD.disabled = !gecerli();
      yenileAylar();
    };
    secim.addEventListener('change', (e) => (e.target.value === 'ozel' ? (t.a = 'ozel', yenile()) : hazirSec(e.target.value)));
    g1.addEventListener('change', (e) => { if (e.target.value) { t.a = 'ozel'; t.d1 = e.target.value; yenile(); } });
    g2.addEventListener('change', (e) => { if (e.target.value) { t.a = 'ozel'; t.d2 = e.target.value; yenile(); } });
    anahtar.addEventListener('click', () => { t.kAcik = !t.kAcik; yenile(); });
    aylar.addEventListener('mouseleave', () => { if (t.ustte) { t.ustte = ''; yenileAylar(); } });
    guncelleD.addEventListener('click', () => {
      if (!gecerli()) return;
      const yeni = { d: t.a };
      if (t.a === 'ozel') { yeni.d1 = t.d1; yeni.d2 = t.d2; }
      yeni.k = t.kAcik ? t.kTur : 'yok';
      if (yeni.k === 'ozel') { yeni.k1 = t.k1; yeni.k2 = t.k2; }
      durum = yeni; ciz(); kapat();
      if (typeof secenek.degisti === 'function') secenek.degisti({ ...yeni });
    });

    pencere = h('div', { class: 'ik-ta-pencere', role: 'dialog', 'aria-label': 'Tarih aralığı' },
      secenek.etkisiz ? h('p', { class: 'ik-ta-etkisiz', metin: secenek.etkisiz }) : null,
      h('div', { class: 'ik-ta-govde' }, liste,
        h('div', { class: 'ik-ta-sag' }, aylar,
          h('div', { class: 'ik-ta-alanlar' }, h('span', { class: 'ik-ta-renk', 'aria-hidden': 'true' }), secim, g1, h('span', { class: 'ik-ta-tire', metin: '–' }), g2),
          h('div', { class: 'ik-ta-karsilastir' }, h('div', { class: 'ik-ta-k-bas' }, anahtar, h('span', { metin: 'Karşılaştır' }), h('span', { class: 'ik-ta-k-cizgi', 'aria-hidden': 'true' })), kNot, turler))),
      h('div', { class: 'ik-ta-alt' }, ozet, h('button', { type: 'button', class: 'ik-ta-hayalet', metin: 'İptal', onclick: () => { kapat(); dugme.focus(); } }), guncelleD));
    kap.append(pencere);
    dugme.setAttribute('aria-expanded', 'true');
    yenile();
    document.addEventListener('mousedown', disari, true);
    document.addEventListener('keydown', tus, true);
  };

  dugme.addEventListener('click', () => (pencere ? kapat() : ac()));
  ciz();
  return {
    guncelle(yeniDurum) { durum = { ...yeniDurum }; ciz(); },
    kaldir() { kapat(); kap.remove(); },
  };
}
