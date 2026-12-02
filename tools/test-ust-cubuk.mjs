// Üst çubuk kapsamı (idexya-ortak arayuz-kabugu.md; Muhittin, 28 Kas 2026): müşteri, platform ve tarih seçicisi her yönetim
// sayfasında aynı yerde. Sınanan:
//   1. Ortak dönem hesabı (src/data/donem.js) IDOS kuralıyla aynı; ay görünümü (Muhasebe) ve ölçüm ucunun aralık çözümü.
//   2. Her yönetim sayfası (src/pages/yonetim, kabuksuz yazdırma sayfası hariç) Yonetim yerleşimini kullanır; yerleşim
//      seçicileri kuran kabuk paketini yükler; sayfa içinde ikinci müşteri, platform ya da tarih/ay seçicisi yoktur.
//   3. Her sayfanın kapsam ayarıyla (müşteri/platform/dönem süzülür mü) seçiciler küçük bir DOM benzetiminde kurulur: sol
//      yuvada müşteri sonra platform, sağ yuvada tarih; süzülmeyen sayfada soluk ve açıklamalı; seçim ortak anahtara yazılır.
// Kullanım: node tools/test-ust-cubuk.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { setMaxListeners } from 'node:events';
import { join } from 'node:path';
import { donemHesapla, donemMetni, donemAyi, aySecimi, donemPenceresi, gunSayisi, donemde } from '../src/data/donem.js';
import { olcumDonemi } from '../worker/olcum.js';

const h = [];
const k = (ad, x) => { console.log((x ? 'GEÇTİ ' : 'KALDI ') + ad); if (!x) h.push(ad); };
const kok = new URL('..', import.meta.url).pathname;
const oku = (p) => readFileSync(join(kok, p), 'utf8');

// --- 1. Dönem hesabı ---
const B = '2026-11-28';
const es = (x, from, to) => { const p = donemHesapla(x, B); return p.from === from && p.to === to; };
k('son 30 gün dünle biter (bugün hariç)', es({ d: '30' }, '2026-10-29', '2026-11-27'));
k('son 7 gün', es({ d: '7' }, '2026-11-21', '2026-11-27'));
k('bu ay: ayın başından düne', es({ d: 'buay' }, '2026-11-01', '2026-11-27'));
k('geçen ay: ayın tamamı', es({ d: 'gecenay' }, '2026-10-01', '2026-10-31'));
k('özel aralık bugünü geçmez', es({ d: 'ozel', d1: '2026-11-01', d2: '2026-12-31' }, '2026-11-01', '2026-11-28'));
k('geçersiz kayıt son 30 güne düşer', es({ d: 'yok' }, '2026-10-29', '2026-11-27') && es(null, '2026-10-29', '2026-11-27'));
k('ay ilk günü "bu ay" bugündür', (() => { const p = donemHesapla({ d: 'buay' }, '2026-12-01'); return p.from === '2026-12-01' && p.to === '2026-12-01'; })());
k('düğme metni IDOS biçiminde', donemMetni({ from: '2026-11-01', to: '2026-11-28' }) === '01.11.2026 – 28.11.2026');
k('gün sayısı iki uç dahil', gunSayisi({ from: '2026-11-01', to: '2026-11-28' }) === 28);
k('zaman damgası İstanbul gününe göre dönemde', donemde({ from: '2026-11-01', to: '2026-11-27' }, '2026-10-31T21:30:00Z') && !donemde({ from: '2026-11-01', to: '2026-11-27' }, '2026-10-31T20:30:00Z'));
k('Muhasebe: bu ay tam ay', JSON.stringify(donemAyi({ d: 'buay' }, B)) === JSON.stringify({ ay: '2026-11', tam: true }));
k('Muhasebe: son 30 günde bitiş ayı, tam değil', JSON.stringify(donemAyi({ d: '30' }, B)) === JSON.stringify({ ay: '2026-11', tam: false }));
k('Muhasebe: eski bir ayın tamamı', JSON.stringify(donemAyi({ d: 'ozel', d1: '2026-03-01', d2: '2026-03-31' }, B)) === JSON.stringify({ ay: '2026-03', tam: true }));
k('ay seçimi → kayıt (bu ay, geçen ay, eski ay, gelecek ay yok)', JSON.stringify([aySecimi('2026-11', B), aySecimi('2026-10', B), aySecimi('2026-02', B), aySecimi('2026-12', B)])
  === JSON.stringify([{ d: 'buay' }, { d: 'gecenay' }, { d: 'ozel', d1: '2026-02-01', d2: '2026-02-28' }, null]));
k('reklam penceresi en çok 28 gün, bugünü kapsamaz', (() => { const w = donemPenceresi({ from: '2026-08-01', to: '2026-11-28' }, '2026-11-27', 28); return w.n === 28 && w.bitis === '2026-11-27' && w.kirpildi; })());
k('ölçüm ucu: eski "n gün" biçimi ve tarih aralığı', olcumDonemi('ziyaret/30', 'ziyaret', [7, 30, 90])?.n === 30 && olcumDonemi('hiz/2026-11-01/2026-11-07', 'hiz', [7, 28])?.n === 7);
k('ölçüm ucu: ters, çok uzun ve izinsiz aralık reddedilir', !olcumDonemi('ziyaret/2026-11-10/2026-11-01', 'ziyaret', [7]) && !olcumDonemi('ziyaret/2020-01-01/2026-11-01', 'ziyaret', [7]) && !olcumDonemi('hiz/5', 'hiz', [7, 28]));

// --- 2. Sayfalar ve yerleşim ---
const SAYFALAR = readdirSync(join(kok, 'src/pages/yonetim')).filter((d) => d.endsWith('.astro') && d !== 'proposal-print.astro');
const yer = oku('src/layouts/Yonetim.astro');
k('yerleşim kapsam özelliklerini yazar', ['data-musteri-suzgec=', 'data-platform-suzgec=', 'data-donem-suzgec='].every((x) => yer.includes(x)));
k('yerleşim kabuk paketini <head>de yükler', yer.includes('<script is:inline src="/panel-kabuk.js"></script>'));
const giris = oku('src/scripts/yonetim/kabuk-giris.js');
k('kabuk paketi üç seçiciyi kurar', giris.includes("import './musteri-secici.js';") && giris.includes("import './ust-secici.js';"));
const kapsam = {};
for (const d of SAYFALAR) {
  const s = oku('src/pages/yonetim/' + d);
  const ac = s.match(/<Yonetim\b[^>]*>/);
  k(`${d}: Yonetim yerleşimini kullanır`, !!ac);
  const a = ac ? ac[0] : '';
  kapsam[d] = { musteri: /\bmusteriSuzgec\b/.test(a), platform: /\bplatformSuzgec\b/.test(a), donem: /donemSuzgec="ay"/.test(a) ? 'ay' : /\bdonemSuzgec\b/.test(a) ? 'evet' : '' };
  // Sayfa içinde ikinci seçici yok: ay/dönem bölmesi, müşteri ya da platform süzgeç kutusu. Kayıt formu alanları (name=) seçici değildir.
  const ikinci = [/type="month"/, /data-donem[\s>=]/, /data-musteri-suz/, /data-platform-suz/, /aria-label="(Dönem|Tarih aralığı|Platform)"/, /data-ust-sag/]
    .filter((r) => r.test(s)).map(String);
  k(`${d}: sayfa içinde ikinci müşteri/platform/tarih seçicisi yok`, !ikinci.length || (console.log('   bulunan: ' + ikinci.join(', ')), false));
}
k('tarih seçimini kullanan sayfalar', ['dashboard', 'leads', 'conversions', 'visitors', 'performance', 'accounting'].every((x) => kapsam[x + '.astro'].donem));
k('Muhasebe ay görünümüyle', kapsam['accounting.astro'].donem === 'ay');
k('reklam verisi gösteren sayfalar platforma göre süzer', ['dashboard', 'conversions', 'accounts'].every((x) => kapsam[x + '.astro'].platform));
for (const d of ['src/scripts/yonetim/reklam-tablo.js']) {
  const s = oku(d);
  k(`${d}: tabloda ikinci dönem/platform seçicisi yok`, !/aria-label': 'Dönem'|aria-label': 'Platform'/.test(s));
}

// --- 3. Seçiciler her sayfada: küçük DOM benzetimi ---
const ALANLAR = new Set();
class Oge extends EventTarget {
  constructor(etiket) { super(); this.tagName = etiket.toUpperCase(); this.ozellik = new Map(); this.cocuklar = []; this.ebeveyn = null; this.metin = ''; this.value = ''; this.disabled = false; }
  setAttribute(a, v) { this.ozellik.set(a, String(v)); if (a === 'disabled') this.disabled = true; }
  getAttribute(a) { return this.ozellik.has(a) ? this.ozellik.get(a) : null; }
  hasAttribute(a) { return this.ozellik.has(a); }
  removeAttribute(a) { this.ozellik.delete(a); }
  get hidden() { return this.ozellik.has('hidden'); }
  set hidden(v) { if (v) this.ozellik.set('hidden', ''); else this.ozellik.delete('hidden'); }
  get title() { return this.getAttribute('title') || ''; }
  set title(v) { this.setAttribute('title', v); }
  get className() { return this.getAttribute('class') || ''; }
  set className(v) { this.setAttribute('class', v); }
  get classList() { const o = this; const l = () => o.className.split(/\s+/).filter(Boolean); return { contains: (c) => l().includes(c), toggle: (c, z) => { const s = new Set(l()); (z ?? !s.has(c)) ? s.add(c) : s.delete(c); o.className = [...s].join(' '); } }; }
  get dataset() { const o = this; return new Proxy({}, { get: (_, p) => o.getAttribute('data-' + String(p).replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())) ?? undefined, set: (_, p, v) => { o.setAttribute('data-' + String(p).replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()), v); return true; } }); }
  get textContent() { return this.metin + this.cocuklar.map((c) => c.textContent).join(''); }
  set textContent(v) { this.cocuklar = []; this.metin = String(v); }
  get style() { return { setProperty() {} }; }
  _ekle(c, i) { if (c === null || c === undefined || typeof c === 'number') c = String(c); if (typeof c === 'string') { const t = new Oge('#metin'); t.metin = c; c = t; } if (c.ebeveyn) c.remove(); c.ebeveyn = this; this.cocuklar.splice(i ?? this.cocuklar.length, 0, c); }
  append(...c) { c.forEach((x) => this._ekle(x)); }
  prepend(...c) { c.reverse().forEach((x) => this._ekle(x, 0)); }
  after(...c) { const e = this.ebeveyn; let i = e.cocuklar.indexOf(this) + 1; c.forEach((x) => { e._ekle(x, i++); }); }
  replaceChildren(...c) { this.cocuklar.forEach((x) => { x.ebeveyn = null; }); this.cocuklar = []; this.metin = ''; this.append(...c); }
  remove() { if (this.ebeveyn) { this.ebeveyn.cocuklar.splice(this.ebeveyn.cocuklar.indexOf(this), 1); this.ebeveyn = null; } }
  contains(o) { for (let x = o; x; x = x.ebeveyn) if (x === this) return true; return false; }
  click() { this.dispatchEvent(new Event('click')); }
  focus() { belge.activeElement = this; }
  *_hepsi() { for (const c of this.cocuklar) { yield c; yield* c._hepsi(); } }
  _uyar(sec) {
    const m = sec.match(/^([a-z-]+)?((?:\.[\w-]+|\[[\w-]+(?:=[^\]]+)?\]|:not\(\[[\w-]+\]\))*)$/);
    if (!m) throw new Error('desteklenmeyen seçici: ' + sec);
    if (m[1] && this.tagName !== m[1].toUpperCase()) return false;
    for (const p of m[2].match(/\.[\w-]+|\[[^\]]+\]|:not\(\[[\w-]+\]\)/g) || []) {
      if (p[0] === '.') { if (!this.classList.contains(p.slice(1))) return false; }
      else if (p.startsWith(':not')) { if (this.hasAttribute(p.slice(6, -2))) return false; }
      else { const [a, v] = p.slice(1, -1).split('='); if (!this.hasAttribute(a) || (v !== undefined && this.getAttribute(a) !== v.replace(/"/g, ''))) return false; }
    }
    return true;
  }
  querySelectorAll(sec) { return [...this._hepsi()].filter((x) => x.tagName !== '#METIN' && x._uyar(sec)); }
  querySelector(sec) { return this.querySelectorAll(sec)[0] || null; }
}
const belge = new Oge('#document');
belge.readyState = 'complete';
belge.activeElement = null;
belge.createElement = (e) => { ALANLAR.add(e); return new Oge(e); };
belge.createElementNS = (_, e) => new Oge(e);
const depo = () => { const m = new Map(); return { getItem: (a) => (m.has(a) ? m.get(a) : null), setItem: (a, v) => m.set(a, String(v)), removeItem: (a) => m.delete(a), clear: () => m.clear() }; };
const pencere = new EventTarget();
// Her sayfa kurulumu belgeye ve pencereye dinleyici ekler (tarayıcıdaki gibi); sınırsız olsun.
setMaxListeners(0, belge, pencere);
Object.assign(globalThis, {
  document: belge, localStorage: depo(), sessionStorage: depo(),
  location: { protocol: 'http:', origin: 'http://panel.localhost', host: 'panel.localhost', hostname: 'panel.localhost', pathname: '/dashboard', search: '', hash: '' },
  addEventListener: pencere.addEventListener.bind(pencere), removeEventListener: pencere.removeEventListener.bind(pencere),
  fetch: async () => new Response(JSON.stringify({ ok: true, musteriler: [{ id: 'c1', ad: 'Örnek Müşteri', durum: 'aktif' }] }))
});

let sira = 0;
async function sayfaKur(kps) {
  belge.replaceChildren();
  const kabuk = new Oge('idexya-kabuk');
  kabuk.ustYuva = new Oge('div'); kabuk.ustYuvaSag = new Oge('div');
  const sargi = new Oge('div'); sargi.setAttribute('class', 'yonetim');
  if (kps.musteri) sargi.setAttribute('data-musteri-suzgec', 'evet');
  if (kps.platform) sargi.setAttribute('data-platform-suzgec', 'evet');
  if (kps.donem) sargi.setAttribute('data-donem-suzgec', kps.donem);
  kabuk.append(sargi); belge.append(kabuk, kabuk.ustYuva, kabuk.ustYuvaSag);
  // Her sayfa ayrı yüklenir (modül örneği sorgu dizgisiyle ayrılır); ortak durum localStorage'dadır.
  sira++;
  await import(`../src/scripts/yonetim/musteri-secici.js?s=${sira}`);
  await import(`../src/scripts/yonetim/ust-secici.js?s=${sira}`);
  await new Promise((r) => setTimeout(r, 0));
  return kabuk;
}

for (const d of SAYFALAR) {
  const kps = kapsam[d], kabuk = await sayfaKur(kps);
  const sol = kabuk.ustYuva.cocuklar, sag = kabuk.ustYuvaSag.cocuklar;
  const ms = sol[0], ps = sol[1], ds = sag[0];
  const yerinde = ms && ms.hasAttribute('data-musteri-secici') && ps && ps.hasAttribute('data-platform-secici') && ds && ds.hasAttribute('data-donem-secici') && sol.length === 2 && sag.length === 1;
  k(`${d}: müşteri, platform (sol yuva) ve tarih (sağ yuva) yerinde`, yerinde);
  if (!yerinde) continue;
  const msd = ms.querySelector('.ms-dugme');
  k(`${d}: müşteri ${kps.musteri ? 'süzer' : 'soluk ve açıklamalı'}`, kps.musteri ? msd.getAttribute('data-suzulur') === 'evet' : msd.getAttribute('data-suzulur') === 'hayir' && msd.title === 'Bu sayfa müşteriye göre süzülmez; seçim sonraki sayfalara taşınır.');
  k(`${d}: platform ${kps.platform ? 'süzer' : 'soluk ve açıklamalı'}`, kps.platform ? ps.getAttribute('data-suzulur') === 'evet' : ps.getAttribute('data-suzulur') === 'hayir' && ps.title === 'Bu sayfa platforma göre süzülmez; seçim sonraki sayfalara taşınır.');
  k(`${d}: tarih ${kps.donem ? 'süzer' : 'soluk ve açıklamalı'}`, kps.donem ? ds.getAttribute('data-suzulur') === 'evet' : ds.getAttribute('data-suzulur') === 'hayir' && ds.querySelector('.ik-ta-dugme').title.includes('Bu sayfa tarih aralığına göre değişmez; seçim sonraki sayfalara taşınır.'));
}

// Seçim: platform ve dönem ortak anahtara (IDOS biçiminde) yazılır; soluk seçici de seçer.
localStorage.clear();
{
  const kabuk = await sayfaKur({ musteri: false, platform: false, donem: '' });
  const ms = kabuk.ustYuva.cocuklar[0], ps = kabuk.ustYuva.cocuklar[1], ds = kabuk.ustYuvaSag.cocuklar[0];
  k('müşteri boşken "Tüm müşteriler"', ms.querySelector('.ms-ad').textContent === 'Tüm müşteriler');
  k('platform bölmeleri: Tümü · Meta · Google Ads, Tümü seçili', ps.cocuklar.map((b) => b.textContent).join('|') === 'Tümü|Meta|Google Ads' && ps.cocuklar[0].getAttribute('aria-checked') === 'true');
  ps.cocuklar[1].click();
  k('soluk platform seçicisi de seçer: idx-platform = meta_ads', localStorage.getItem('idx-platform') === 'meta_ads' && ps.cocuklar[1].getAttribute('aria-checked') === 'true');
  ps.cocuklar[0].click();
  k('Tümü seçilince anahtar silinir', localStorage.getItem('idx-platform') === null);
  // Ortak tarih seçici (idexya-ortak kabuk-tarih.js; IDOS geliştirme standardı §4, 2 Ara 2026).
  const dugme = ds.querySelector('.ik-ta-dugme');
  k('tarih düğmesi "GG.AA.YYYY – GG.AA.YYYY"', /^\d{2}\.\d{2}\.\d{4} – \d{2}\.\d{2}\.\d{4}$/.test(ds.querySelector('.ik-ta-metin').textContent));
  dugme.click();
  k('açılır kutuda boş öğe yazısı (null) yok', !ds.querySelector('.ik-ta-pencere').textContent.includes('null'));
  const hazir = ds.querySelectorAll('[role=radio]').map((b) => b.textContent);
  k('hazır dönemler IDOS ile aynı (Meta sırası, Maksimum ve Özel dahil)', ['Bugün', 'Dün', 'Son 7 gün', 'Geçen çeyrek', 'Bugün ve dün', 'Son 14 gün', 'Son 28 gün', 'Son 30 gün', 'Son 90 gün', 'Bu hafta', 'Geçen hafta', 'Bu ay', 'Geçen ay', 'Bu çeyrek', 'Bu yıl', 'Geçen yıl', 'Maksimum', 'Özel'].every((x) => hazir.includes(x)));
  ds.querySelectorAll('[role=radio]').find((b) => b.textContent === 'Son 7 gün').click();
  ds.querySelector('.ik-ta-ana').click();
  k('Güncelle: idx-donem = {"d":"7"}', localStorage.getItem('idx-donem') === '{"d":"7"}');
  dugme.click();
  const [bas, bit] = ds.querySelectorAll('input').filter((x) => x.getAttribute('type') === 'date');
  bas.value = '2026-11-01'; bas.dispatchEvent(new Event('change'));
  bit.value = '2026-11-15'; bit.dispatchEvent(new Event('change'));
  ds.querySelector('.ik-ta-ana').click();
  k('özel aralık IDOS biçiminde yazılır', localStorage.getItem('idx-donem') === '{"d":"ozel","d1":"2026-11-01","d2":"2026-11-15"}' && ds.querySelector('.ik-ta-metin').textContent === '01.11.2026 – 15.11.2026');
}
{
  // Muhasebe: ay görünümü; ay seçimi döneme yazılır.
  const kabuk = await sayfaKur({ donem: 'ay' });
  const ds = kabuk.ustYuvaSag.cocuklar[0];
  k('Muhasebe: seçici ay kipinde, özel aralığın ayı', ds.getAttribute('data-kip') === 'ay' && ds.querySelector('.ds-metin').textContent === '01.11.2026 – 30.11.2026');
  ds.querySelector('.ds-dugme').click();
  ds.querySelectorAll('[role=radio]').find((b) => b.textContent === 'Eki').click();
  const x = JSON.parse(localStorage.getItem('idx-donem'));
  k('Muhasebe: ay seçimi ortak döneme yazılır (Ekim)', x && (x.d === 'gecenay' || (x.d === 'ozel' && x.d1.endsWith('-10-01'))));
}

console.log(h.length ? `\n${h.length} sınama kaldı` : '\nÜst çubuk kapsamı: bütün sınamalar geçti');
process.exit(h.length ? 1 : 0);
