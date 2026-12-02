// Üst çubuk kapsamı (idexya-ortak arayuz-kabugu.md "Üst çubuk kapsamı"; Muhittin, 28 Kas 2026): müşteri, platform ve tarih
// her sayfada aynı yerde ve IDOS'taki görünüşte. Müşteri seçicisi musteri-secici.js'tedir; bu dosya öteki ikisini kurar:
//   · Platform (sol yuva, müşterinin sağı): bölmeli "Tümü | Meta | Google Ads" (IDOS UstCubuk.tsx: 36 px, raised zemin,
//     seçili bölme card zemin ve gölgeli, 13 px).
//   · Tarih aralığı (sağ yuva, aramanın sağı): takvim simgesi + "01.11.2026 – 28.11.2026" + ok (IDOS TarihSecici.tsx).
//     Hazır dönemler ve özel aralık; aylık sayfada (Muhasebe) aynı seçici ay görünümüyle açılır.
// Sayfa seçime göre süzülmüyorsa seçici gizlenmez: soluk (%60) görünür, nedenini söyler ve yine seçilir; seçim ortak
// anahtara (idx-platform, idx-donem) yazılır, sonraki sayfaya ve öteki ürünlere taşınır. Sayfanın ne süzdüğünü Yonetim.astro
// `.yonetim` üzerindeki data-platform-suzgec ve data-donem-suzgec ("evet" ya da aylık sayfa için "ay") ile bildirir.
// Metinler textContent ile yazılır; satır içi stil ve innerHTML yok.
import { PLATFORM_ANAHTARI, DONEM_ANAHTARI } from '../../idexya-kabuk/kabuk-cekirdek.js';
import { tarihSeciciKur } from '../../idexya-kabuk/kabuk-tarih.js';
import { HAZIR, bugunIst, donemHesapla, donemMetni, donemAyi, aySecimi, ayGorunumu, ayKaydir, tarihYaz } from '../../data/donem.js';
import { PLATFORM_OLAY, DONEM_OLAY, PLATFORM_AD, seciliPlatform, platformSec, donemKaydi, donemSec } from './kapsam.js';

export const PLATFORM_SUZULMEZ = 'Bu sayfa platforma göre süzülmez; seçim sonraki sayfalara taşınır.';
export const DONEM_SUZULMEZ = 'Bu sayfa tarih aralığına göre değişmez; seçim sonraki sayfalara taşınır.';
const AY_KISA = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const SVG = 'http://www.w3.org/2000/svg';

function h(etiket, ozellik = {}, ...cocuk) {
  const e = document.createElement(etiket);
  for (const [k, v] of Object.entries(ozellik)) {
    if (k === 'metin') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...cocuk.flat().filter(Boolean));
  return e;
}
function simge(sinif, yollar) {
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', sinif); s.setAttribute('aria-hidden', 'true');
  for (const d of yollar) { const p = document.createElementNS(SVG, 'path'); p.setAttribute('d', d); s.append(p); }
  return s;
}
const takvim = () => simge('ds-simge', ['M8 2v4', 'M16 2v4', 'M3 10h18', 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', 'M8 14h.01', 'M12 14h.01', 'M16 14h.01', 'M8 18h.01', 'M12 18h.01', 'M16 18h.01']);
const ok = () => simge('ds-ok', ['m6 9 6 6 6-6']);

// --- Platform -----------------------------------------------------------------------------------------------------------
function platformKur(yuva, suzulur) {
  const kutu = h('div', { class: 'ps', role: 'radiogroup', 'aria-label': 'Platform', 'data-platform-secici': '', 'data-suzulur': suzulur ? 'evet' : 'hayir', title: suzulur ? null : PLATFORM_SUZULMEZ });
  const dugmeler = Object.entries(PLATFORM_AD).map(([p, ad]) => h('button', { type: 'button', role: 'radio', 'data-p': p, metin: ad, onclick: () => { if (p !== seciliPlatform()) platformSec(p); } }));
  kutu.append(...dugmeler);
  const ciz = () => { const s = seciliPlatform(); dugmeler.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.p === s))); };
  // Ok tuşları seçimi gezdirir (radiogroup).
  kutu.addEventListener('keydown', (o) => {
    if (o.key !== 'ArrowRight' && o.key !== 'ArrowLeft') return;
    const i = dugmeler.indexOf(document.activeElement);
    if (i < 0) return;
    o.preventDefault();
    const j = (i + (o.key === 'ArrowRight' ? 1 : -1) + dugmeler.length) % dugmeler.length;
    dugmeler[j].focus(); dugmeler[j].click();
  });
  document.addEventListener(PLATFORM_OLAY, ciz);
  ciz();
  const ms = yuva.querySelector('.ms');
  if (ms) ms.after(kutu); else yuva.append(kutu);
}

// --- Tarih aralığı --------------------------------------------------------------------------------------------------------
function donemKur(yuva, kip) {
  const suzulur = kip === 'evet' || kip === 'ay', ayKip = kip === 'ay';
  // Aralık görünümü ortak tarih seçicidir (IDOS geliştirme standardı §4, 2 Ara 2026): IDOS'takiyle aynı Popüler listesi,
  // iki aylık takvim, Maksimum. Panel sayfaları değişim göstermez (kiyas: false). Muhasebe'nin ay görünümü aşağıda kalır.
  if (!ayKip) {
    const kutu = h('div', { 'data-donem-secici': '', 'data-suzulur': suzulur ? 'evet' : 'hayir', 'data-kip': 'aralik' });
    yuva.append(kutu);
    const secici = tarihSeciciKur(kutu, { durum: donemKaydi(), kiyas: false, maksimum: true, etkisiz: suzulur ? '' : DONEM_SUZULMEZ,
      degisti: (x) => donemSec(x.d === 'ozel' ? { d: 'ozel', d1: x.d1, d2: x.d2 } : { d: x.d }) });
    document.addEventListener(DONEM_OLAY, () => secici.guncelle(donemKaydi()));
    return;
  }
  const metin = h('span', { class: 'ds-metin' });
  const dugme = h('button', { type: 'button', class: 'ds-dugme', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-label': 'Tarih aralığı' },
    takvim(), metin, suzulur ? null : h('span', { class: 'ds-nokta', role: 'img', 'aria-label': 'Bu sayfa tarih aralığına göre değişmez' }), ok());
  const acilir = h('div', { class: 'ds-acilir' + (ayKip ? ' ds-ay' : ''), role: 'dialog', 'aria-label': 'Tarih aralığı', hidden: true });
  const kutu = h('div', { class: 'ds', 'data-donem-secici': '', 'data-suzulur': suzulur ? 'evet' : 'hayir', 'data-kip': ayKip ? 'ay' : 'aralik' }, dugme, acilir);
  yuva.append(kutu);

  function dugmeYaz() {
    const bugun = bugunIst(), x = donemKaydi(), p = donemHesapla(x, bugun);
    if (ayKip) {
      const { ay, tam } = donemAyi(x, bugun);
      metin.textContent = donemMetni(ayGorunumu(ay));
      dugme.title = tam ? 'Muhasebe ayı' : `Muhasebe aylık çalışır: seçili dönemin (${donemMetni(p)}) bitiş ayı gösteriliyor.`;
    } else {
      metin.textContent = donemMetni(p);
      dugme.title = [`${p.ad}: ${donemMetni(p)}.`, suzulur ? '' : DONEM_SUZULMEZ].filter(Boolean).join(' ');
    }
  }

  // Aralık görünümü: solda hazır dönemler, sağda özel aralık (iki gün alanı); "Güncelle" ile yazılır (IDOS gibi taslak).
  function aralikCiz() {
    const bugun = bugunIst(), x = donemKaydi(), p = donemHesapla(x, bugun);
    let tA = p.k, t1 = p.from, t2 = p.to;
    const ozet = h('p', { class: 'ds-ozet' });
    const bas = h('input', { type: 'date', 'aria-label': 'Başlangıç', max: bugun });
    const bit = h('input', { type: 'date', 'aria-label': 'Bitiş', max: bugun });
    const guncelle = h('button', { type: 'button', class: 'ds-guncelle', metin: 'Güncelle' });
    const radyolar = [];
    const tazele = () => {
      radyolar.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.k === tA)));
      bas.value = t1; bit.value = t2; bit.min = t1 || '';
      const gecerli = Boolean(t1 && t2 && t1 <= t2);
      guncelle.disabled = !gecerli;
      ozet.textContent = gecerli ? `${tarihYaz(t1)} – ${tarihYaz(t2)}` : 'Başlangıç ve bitişi seçin';
    };
    const hazirSec = (k) => { const q = donemHesapla({ d: k }, bugun); tA = k; t1 = q.from; t2 = q.to; tazele(); };
    const liste = h('ul', { class: 'ds-hazir', role: 'radiogroup', 'aria-label': 'Hazır aralıklar' },
      ...[...HAZIR, { k: 'ozel', ad: 'Özel aralık' }].map((x2) => {
        const b = h('button', { type: 'button', role: 'radio', 'data-k': x2.k, metin: x2.ad, onclick: () => (x2.k === 'ozel' ? ((tA = 'ozel'), tazele(), bas.focus()) : hazirSec(x2.k)) });
        radyolar.push(b);
        return h('li', {}, b);
      }));
    bas.addEventListener('change', () => { if (bas.value) { tA = 'ozel'; t1 = bas.value; if (t2 && t2 < t1) t2 = t1; tazele(); } });
    bit.addEventListener('change', () => { if (bit.value) { tA = 'ozel'; t2 = bit.value; tazele(); } });
    guncelle.addEventListener('click', () => {
      if (guncelle.disabled) return;
      donemSec(tA === 'ozel' ? { d: 'ozel', d1: t1, d2: t2 } : { d: tA });
      ac(false); dugme.focus();
    });
    acilir.replaceChildren(...[
      suzulur ? null : h('p', { class: 'ds-ipucu', metin: DONEM_SUZULMEZ }),
      h('div', { class: 'ds-govde' }, liste,
        h('div', { class: 'ds-ozel' },
          h('b', { metin: 'Özel aralık' }),
          h('div', { class: 'ds-gunler' }, bas, h('span', { 'aria-hidden': 'true', metin: '–' }), bit),
          h('small', { metin: 'Tarihler İstanbul saatine göre. “Son n gün” bugünü kapsamaz.' }))),
      h('div', { class: 'ds-alt' }, ozet,
        h('button', { type: 'button', class: 'ds-vazgec', metin: 'İptal', onclick: () => { ac(false); dugme.focus(); } }), guncelle)].filter(Boolean));
    tazele();
    (radyolar.find((b) => b.dataset.k === tA) || radyolar[0]).focus();
  }

  // Ay görünümü (Muhasebe): yıl ve 12 ay; seçim hemen yazılır. Gelecek aylar seçilmez.
  function ayCiz() {
    const bugun = bugunIst(), { ay, tam } = donemAyi(donemKaydi(), bugun);
    let yil = Number(ay.slice(0, 4));
    const yilYaz = h('span', { 'aria-live': 'polite' });
    const izgara = h('div', { class: 'ds-izgara', role: 'radiogroup', 'aria-label': 'Ay' });
    const sec = (a) => { const x = aySecimi(a, bugun); if (!x) return; donemSec(x); ac(false); dugme.focus(); };
    const ciz = () => {
      yilYaz.textContent = String(yil);
      izgara.replaceChildren(...AY_KISA.map((ad, i) => {
        const a = `${yil}-${String(i + 1).padStart(2, '0')}`;
        return h('button', { type: 'button', role: 'radio', 'aria-checked': String(a === ay), disabled: `${a}-01` > bugun, metin: ad, onclick: () => sec(a) });
      }));
    };
    acilir.replaceChildren(...[
      tam ? null : h('p', { class: 'ds-ipucu', metin: 'Muhasebe aylık çalışır: seçili dönemin bitiş ayı gösteriliyor. Ay seçince dönem o ay olur.' }),
      h('div', { class: 'ds-yil' },
        h('button', { type: 'button', 'aria-label': 'Önceki yıl', metin: '‹', onclick: () => { yil -= 1; ciz(); } }),
        yilYaz,
        h('button', { type: 'button', 'aria-label': 'Sonraki yıl', metin: '›', onclick: () => { if (yil < Number(bugun.slice(0, 4))) { yil += 1; ciz(); } } })),
      izgara,
      h('div', { class: 'ds-ay-alt' },
        h('button', { type: 'button', metin: 'Önceki ay', onclick: () => sec(ayKaydir(ay, -1)) }),
        h('button', { type: 'button', metin: 'Bu ay', onclick: () => sec(bugun.slice(0, 7)) }),
        h('button', { type: 'button', metin: 'Sonraki ay', disabled: ay >= bugun.slice(0, 7), onclick: () => sec(ayKaydir(ay, 1)) }))].filter(Boolean));
    ciz();
    const s = izgara.querySelector('[aria-checked=true]') || izgara.querySelector('button:not([disabled])');
    if (s) s.focus();
  }

  function ac(acik) {
    acilir.hidden = !acik;
    dugme.setAttribute('aria-expanded', String(acik));
    if (acik) (ayKip ? ayCiz : aralikCiz)();
    else acilir.replaceChildren();
  }
  dugme.addEventListener('click', () => ac(acilir.hidden));
  kutu.addEventListener('keydown', (o) => { if (o.key === 'Escape' && !acilir.hidden) { o.stopPropagation(); ac(false); dugme.focus(); } });
  document.addEventListener('mousedown', (o) => { if (!acilir.hidden && !kutu.contains(o.target)) ac(false); });
  document.addEventListener(DONEM_OLAY, dugmeYaz);
  dugmeYaz();
}

function kur(kabuk) {
  const sol = kabuk && kabuk.ustYuva, sag = kabuk && kabuk.ustYuvaSag;
  if (!sol || !sag || sol.querySelector('.ps')) return;
  const sargi = document.querySelector('.yonetim');
  const d = (k) => (sargi && sargi.getAttribute(k)) || '';
  platformKur(sol, d('data-platform-suzgec') === 'evet');
  donemKur(sag, d('data-donem-suzgec'));
  // Başka sekmede (IDOS, Creative ya da başka panel sekmesi) seçim değişti: bu sekme de izler.
  addEventListener('storage', (o) => {
    if (o.key === PLATFORM_ANAHTARI || o.key === null) document.dispatchEvent(new CustomEvent(PLATFORM_OLAY, { detail: { platform: seciliPlatform() } }));
    if (o.key === DONEM_ANAHTARI || o.key === null) document.dispatchEvent(new CustomEvent(DONEM_OLAY, { detail: { donem: donemKaydi() } }));
  });
}

function baslat() {
  const kabuk = document.querySelector('idexya-kabuk');
  if (!kabuk) return;
  if (kabuk.ustYuva) kur(kabuk);
  else kabuk.addEventListener('idexya-kabuk:hazir', () => kur(kabuk), { once: true });
}
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', baslat, { once: true });
  else baslat();
}
