// <idexya-kabuk>: ortak kabuk. Kurallar README.md: innerHTML ve dış istek yok, veri textContent ile.
import {
  SIMGE, TEMA, temaCoz, sonrakiTema, sinirBekle, ayarDogrula, etkinBul, etkinKatman, katmanRozeti, aramaHavuzu,
  sekmeEkle, sekmeKapat, sekmeListesi, gorunumCoz, olcekCoz, sayiBicim, saatKisa, rozetSay, guvenliUrl, osAdresi, durumCoz, kediKonum, OS_ALANLARI, sikSay, sikSirala, menuSirasi } from './kabuk-cekirdek.js';

export const D = document;
const R = D.documentElement;
export const MQ = matchMedia('(prefers-color-scheme: dark)');
const TEL = matchMedia('(max-width: 860px)');
export const oku = (k, v) => { try { const x = localStorage.getItem(k); return x === null ? v : JSON.parse(x); } catch (e) { return v; } };
export const yaz = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* gizli kip */ } };

// Görünüm (idx-gorunum): tema açık | koyu | sistem | zaman, zaman sınırları, hareketi azalt. Eski kayıt (oto, yazı, kalınlık)
// okunurken yeni biçime çevrilip yazılır.
const gorunumOku = () => { const ham = oku('idx-gorunum', null), g = gorunumCoz(ham); if (ham && JSON.stringify(ham) !== JSON.stringify(g)) yaz('idx-gorunum', g); return g; };
let GOR = gorunumOku(), OLC, zZaman;
// Ölçek: html yakınlaşır; ekran ölçüsünden stil yazan yer Z() ile böler.
const Z = () => +R.style.zoom || 1;
function olcekUygula(g) {
  OLC = olcekCoz(g);
  R.style.zoom = OLC.o / 100;
  [['olcek', OLC.o / 100], ['tablo-yazi', OLC.yazi + 'px'], ['tablo-satir', OLC.satir + 'px']].forEach(([k, v]) => R.style.setProperty('--ik-' + k, v));
  R.dataset.ikOlcek = Object.keys(OLC).filter((k) => OLC[k] === true).join(' ');
}
olcekUygula(oku('idx-olcek'));
const azHareket = () => GOR.azHareket || matchMedia('(prefers-reduced-motion: reduce)').matches;
function gorunumUygula() {
  R.dataset.tema = temaCoz(GOR, MQ.matches, new Date());
  R.dataset.temaSecim = GOR.tema;
  if (GOR.azHareket) R.dataset.hareket = 'az'; else delete R.dataset.hareket;
  clearTimeout(zZaman);
  if (GOR.tema === 'zaman') zZaman = setTimeout(gorunumUygula, sinirBekle(new Date(), GOR.zamanAcik, GOR.zamanKoyu));
}
gorunumUygula();
MQ.addEventListener('change', gorunumUygula);
D.addEventListener('visibilitychange', () => { if (!D.hidden) gorunumUygula(); });
const gorunumYayinla = () => D.querySelectorAll('idexya-kabuk').forEach((k) => k.temaDugme && (k.temaCiz(), olay(k, 'gorunum', Object.assign({}, GOR))));
addEventListener('storage', (e) => { if (e.key === 'idx-olcek') { olcekUygula(oku(e.key)); gorunumYayinla(); } if (e.key === 'idx-gorunum') { GOR = gorunumOku(); gorunumUygula(); gorunumYayinla(); } });

export function h(tag, a, ...c) {
  const e = D.createElement(tag);
  for (const k in a) {
    const v = a[k];
    if (v == null || v === false) continue;
    if (k[0] === 'o' && k[1] === 'n') e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k === 'css') for (const p in v) e.style.setProperty(p, v[p]);
    else e.setAttribute(k, v === true ? '' : v);
  }
  c.flat(3).forEach((x) => x != null && x !== false && e.append(x));
  return e;
}
const NS = 'http://www.w3.org/2000/svg';
function svg(yollar, boy = 16, kalin = 1.8, sinif, kutu = 24) {
  const s = D.createElementNS(NS, 'svg');
  Object.entries({ width: boy, height: boy, viewBox: `0 0 ${kutu} ${kutu}`, fill: 'none', stroke: 'currentColor', 'stroke-width': kalin, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }).forEach((x) => s.setAttribute(x[0], x[1]));
  if (sinif) s.setAttribute('class', sinif);
  yollar.forEach((d) => { const p = D.createElementNS(NS, 'path'); p.setAttribute('d', d); s.append(p); });
  return s;
}
// Idexya X'i (idexya.com logosundaki X; koordinatlar 1/4 ölçekte tam sayı, bütçe için). IDOS'ta her yerde siyah (Muhittin, 24 Ara 2026).
const X_LOGO = 'M201 235c-4 0-8-1-10-1c-2-1-2-1-5-4c-6-6-19-22-44-51c-9-11-17-21-17-21c-1 0-33 38-54 64l-11 13l-19 0c-10 0-20 0-21 0c-4 0-6-1-7-2c-3-3-5-10-3-13c1-1 8-9 50-60c23-26 42-49 59-69c7-9 25-30 40-46l26-31l11 0c24 0 31 1 35 3c2 2 5 5 6 7l1 1l-1 1c-2 4-19 25-33 41c-10 12-39 46-44 52c-2 3-2 3-2 4c0 0 9 10 16 19c10 11 26 31 30 35c16 19 34 41 36 46c1 1 1 2 0 4c-1 2-4 6-6 6c-1 1-4 2-8 2c-3 0-21 1-25 0zM52 72c-21-24-25-29-29-35c-8-12-9-17-3-20c2-1 6-2 10-2c4 0 36 0 36 0c0 1 14 17 29 34c17 19 21 24 23 28c0 2 1 2 1 4c0 2 0 2-1 4c-2 2-3 4-5 5c-3 1-5 1-25 1l-20 0l-16-19z';
const SAG = ['M9 6l6 6-6 6'];
const I = {
  x: ['M5 5l14 14M19 5L5 19'], ara: ['M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z', 'M20 20l-3.5-3.5'],
  raptiye: ['M12 17v5M9 3h6l-1 6 4 4H6l4-4z'], zil: ['M6 16V11a6 6 0 0 1 12 0v5l2 2H4z', 'M10 20a2 2 0 0 0 4 0'],
  acik: ['M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4'],
  koyu: ['M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z'], sistem: ['M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z', 'M8 21h8M12 17v4'],
  zaman: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7v5l3 2'], menu: ['M4 6h16M4 12h16M4 18h16'],
  daralt: ['M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', 'M9 4v16'],
  cikis: ['M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3', 'M10 17l5-5-5-5', 'M15 12H4'],
  kalem: ['M12 20h9', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z'],
  ayar: SIMGE.ayar
};
// Tembel parça (Muhittin, 29 Kas 2026: "Küçült"): mega menü, önizleme kartı ve arama sonuçları kabuk-tembel.js ile
// kabuk-tembel.css'tedir, ilk boyamada yüklenmez. Boşta önceden ya da ilk kullanımda bir kez yüklenir; yöntemler IdexyaKabuk'a eklenir.
let TEMBEL;
// Klasik betik paketinde (esbuild iife, Website/CRM panel-kabuk.js) import.meta.url yoktur: orada ürün kabuk-tembel.css'i
// kabuk.css'in hemen ardından kendisi yükler, burada bağlantı eklenmez (README "Dosyalar").
const tembel = () => TEMBEL || (TEMBEL = Promise.all([import('./kabuk-tembel.js'), new Promise((bitti) => import.meta.url
  ? D.head.append(h('link', { rel: 'stylesheet', href: new URL('./kabuk-tembel.css', import.meta.url).href, onload: bitti, onerror: bitti })) : bitti())])
  .then(([m]) => { Object.assign(IdexyaKabuk.prototype, m.kur({ D, h, svg, I, Z, TEL, yaz })); }, (e) => { TEMBEL = null; throw e; }));
const sonra = (f) => tembel().then(f, (e) => console.warn('idexya-kabuk: kabuk-tembel.js yüklenemedi', e));
const olay = (el, ad, detail, iptal) => el.dispatchEvent(new CustomEvent('idexya-kabuk:' + ad, { detail, bubbles: true, cancelable: !!iptal }));

class IdexyaKabuk extends HTMLElement {
  kaynaklar = []; kd = new Map(); uyari = {};
  connectedCallback() {
    if (this._kuruldu) return;
    // Ayrıştırılırken: öğe kapanınca, ilk boyamadan önce kurulur (README).
    if (D.readyState === 'loading' && !this.nextSibling) {
      const g = new MutationObserver(() => this.nextSibling && this.connectedCallback());
      g.observe(this.parentNode, { childList: true });
      D.addEventListener('DOMContentLoaded', () => this.connectedCallback(), { once: true });
      return this._g = g;
    }
    if (this._g) this._g.disconnect();
    this._kuruldu = true;
    olay(this, 'kur', {});
    try { this._sakin = sessionStorage.getItem('idx-acildi'); sessionStorage.setItem('idx-acildi', 1); } catch (e) { /* gizli kip */ }
    let ham = null;
    try { ham = JSON.parse((D.querySelector('script#idexya-kabuk-ayar[type="application/json"]') || {}).textContent || 'null'); } catch (e) { ham = null; }
    const { ayar, hatalar } = ayarDogrula(ham);
    if (hatalar.length) console.warn('idexya-kabuk ayarı:', hatalar.join('; '));
    this.a = ayar;
    // Tek gezinme: sol menüde bütün maddeler; açık madde adrese göre bulunur (etkinYap), yoksa ürünün varsayılanı (`katman`).
    this.k = etkinKatman(ayar.katmanlar, ayar.etkin, ayar.katman);
    this.ana = ayar.katmanlar.find((x) => x.anahtar === 'genel') || ayar.katmanlar[0] || null;
    this.acik = null;
    this.dar = !!oku('idx-yan-dar', false);
    this.havuz = aramaHavuzu(ayar);
    this.rozet = {}; this.oz = new Map(); this._oz = 0;
    this.gorulen = new Set(this.havuz.map((x) => x.url));
    ayar.katmanlar.forEach((k) => k.gruplar.forEach((g) => g.moduller.forEach((m) => [m].concat(m.sayfalar).forEach((x) => { if (x.rozet) this.rozet[x.url] = x.rozet; }))));
    this.kur();
    this.etkinYap(ayar.etkin);
    this._ilk = 1;
    addEventListener('storage', (e) => { if (e.key === 'idx-musteri') this.onizlemeSifirla(); });
    D.addEventListener('keydown', (e) => {
      const t = e.target;
      if (e.defaultPrevented || e.isComposing || !(e.metaKey || e.ctrlKey) || e.altKey || e.key.toLowerCase() !== 'k') return;
      if (t !== this.giris && t.closest && t.closest('input,textarea,select,[contenteditable]:not([contenteditable=false])')) return;
      e.preventDefault(); this.giris.focus(); this.aramaAc();
    });
    olay(this, 'hazir', { ayar });
    (window.requestIdleCallback || setTimeout)(() => sonra(() => {}), { timeout: 3000 });
  }

  kur() {
    const a = this.a, kok = this.ana;
    const icerik = [...this.childNodes];
    this.classList.add('ik');
    this.renkYap();
    const menuVar = a.katmanlar.length > 0;

    this.giris = h('input', {
      type: 'search', role: 'combobox', 'aria-expanded': 'false', 'aria-controls': 'ik-ara-sonuc', 'aria-autocomplete': 'list',
      'aria-label': 'IDOS içinde ara', placeholder: 'Ara: sayfa, modül, eylem', autocomplete: 'off', spellcheck: 'false',
      onfocus: () => this.aramaAc(), onclick: () => this.aramaAc(),
      oninput: () => { this.secim = 0; this.aramaAc(); this.kaynakBaslat(); this.aramaCiz(); },
      onkeydown: (e) => this.aramaTus(e)
    });
    this.sonuc = h('div', { id: 'ik-ara-sonuc', class: 'ik-ara-sonuc', role: 'listbox', 'aria-label': 'Arama sonuçları', hidden: true });
    this.kDurum = h('div', { class: 'ik-ara-durum', role: 'status' });
    this.kapsul = h('div', { class: 'ik-kapsul' });
    this.sabitDugme = h('button', { type: 'button', class: 'ik-ikon ik-masa', onclick: () => this.sabitle(!this.sabit) }, svg(I.raptiye, 16, 1.9));
    this.temaDugme = h('button', { type: 'button', class: 'ik-ikon ik-tema-dugme', onclick: () => this.gorunumYap({ tema: sonrakiTema(GOR.tema) }) });
    this.profilDugme = h('button', { type: 'button', class: 'ik-profil', 'aria-haspopup': 'true', 'aria-expanded': 'false', 'aria-controls': 'ik-profil-menu', onclick: (e) => this.degistir('profil', e.currentTarget) });
    this.profil = h('div', { id: 'ik-profil-menu', class: 'ik-acilir ik-profil-menu', hidden: true });
    this.perde = h('div', { class: 'ik-perde', hidden: true, onclick: () => { this.kapat(false); this.cekmece(false); } });
    // Üst alandaki ürün yuvası (aktif müşteri seçimi, tarih aralığı): ürün kendi denetimlerini buraya koyar (README "Üst alan").
    this.yuva = h('div', { class: 'ik-ust-yuva' });
    // Sağ yuva (Muhittin, 20 Kas 2026): tarih aralığı aramanın sağında; sol yuvada müşteri ve platform kalır.
    this.yuvaSag = h('div', { class: 'ik-ust-yuva ik-ust-yuva-sag' });
    this.menuDugme = menuVar ? h('button', { type: 'button', class: 'ik-ikon ik-tel', 'aria-label': 'Menüyü aç', 'aria-expanded': 'false', 'aria-controls': 'ik-yan', onclick: () => this.cekmece(!this.cekmeceAcik) }, svg(I.menu, 18)) : null;

    // Üst alan (talimat 4.2): IDOS kimliği, ürün yuvası (müşteri, tarih), arama, eşitleme durumu, bildirimler, tema, kullanıcı.
    // Modül sekmesi ve mega menü yoktur: modül gezinmesi yalnız sol menüdedir.
    this.ust = h('header', { class: 'ik-ust' },
      this.menuDugme,
      h('a', { class: 'ik-logo', href: kok ? kok.url : '/', 'data-ik-git': '', 'aria-label': 'IDOS ana ekranı' },
        h('span', { class: 'ik-logo-x' }, svg([X_LOGO], 22, 0, '', 250)), h('span', { class: 'ik-logo-ad' }, 'IDOS')),
      this.yuva,
      h('div', { class: 'ik-ara-kap' }, h('div', { class: 'ik-ara-alan' },
        h('label', { class: 'ik-ara' }, svg(I.ara, 15, 2), this.giris, h('kbd', { class: 'ik-masa' }, /Mac|iP/.test(navigator.platform) ? '⌘K' : 'Ctrl K')),
        this.sonuc)),
      this.yuvaSag,
      h('div', { class: 'ik-arac' },
        this.kapsul, this.sabitDugme,
        a.bildirimUrl ? h('a', { class: 'ik-ikon', href: a.bildirimUrl, 'data-ik-git': '', 'aria-label': 'Bildirimler', title: 'Bildirimler' }, svg(I.zil, 17)) : null,
        this.temaDugme,
        h('div', { class: 'ik-profil-kap' }, this.profilDugme, this.profil)),
      this.perde);

    this.icerik = h('div', { class: 'ik-icerik' }, icerik);
    const ana = h('main', { class: 'ik-ana' });
    if (menuVar) {
      this.yan = h('aside', { id: 'ik-yan', class: 'ik-yan', 'aria-label': 'IDOS menüsü' });
      this.sekmeKur();
      ana.append(this.sekmeSatir);
    }
    ana.append(this.icerik);
    this.replaceChildren(this.ust, h('div', { class: 'ik-govde' }, this.yan, ana));
    if (a.asistan) {
      // Görsel kabuğun kedisidir (kabuk.css .ik-kedi → kedi.webp); üç üründe aynı.
      // Sürükle bırak (Muhittin, 20 Kas 2026): kedi bırakıldığı yere yapışır (idx-asistan-konum, ekran oranı olarak);
      // 5 px'ten az kayma tıklamadır. Çift tık eski yerine (sağ alt) döndürür.
      const düğme = h('button', { type: 'button', class: 'ik-asistan', 'aria-label': a.asistan.etiket + ': asistanı aç (sürükleyerek taşıyabilirsin)', 'aria-haspopup': 'dialog' },
        h('span', { class: 'ik-kedi', 'aria-hidden': 'true' }));
      // Gizle / geri çağır (Muhittin, 26 Kas 2026): × kediyi sağ kenarda IDOST sekmesine indirir; sekmeye basınca kedi döner.
      const gizle = h('button', { type: 'button', class: 'ik-kedi-gizle', 'aria-label': 'Kediyi gizle', title: 'Gizle' }, '×');
      const gizli = (v) => { this.asistanKap.classList.toggle('ik-kedi-gizli', v); düğme.title = v ? 'Kediyi geri çağır' : ''; yaz('idx-kedi-gizli', v); };
      this.asistanKap = h('div', { class: 'ik-asistan-kap' }, h('span', { class: 'ik-asistan-ipucu', 'aria-hidden': 'true' }, a.asistan.etiket), düğme, gizle);
      gizle.addEventListener('click', () => { gizli(true); düğme.focus(); });
      gizli(oku('idx-kedi-gizli', false) === true);
      this.append(this.asistanKap);
      this.kediYerlestir(oku('idx-asistan-konum', null));
      // Sürükleme kabuk-tembel.js'te (kediTut): basınca o sürüklemenin dinleyicileri kurulur, bırakınca kalkar.
      düğme.addEventListener('pointerdown', (e) => { if (!e.button && !düğme.title) this.kediTut(e, düğme); });
      düğme.addEventListener('click', (e) => { if (this._kediSuruk) { this._kediSuruk = false; e.preventDefault(); return; } if (düğme.title) gizli(false); else olay(this, 'asistan', {}); });
      düğme.addEventListener('dblclick', () => { yaz('idx-asistan-konum', null); this.kediYerlestir(null); });
      // Pencere boyu değişince kedi yerinde kalır; kare başına bir kez ve yalnız serbest konumdayken (yerleşim okunur).
      let rk = 0;
      addEventListener('resize', () => { if (this._kediKonum && !rk) rk = requestAnimationFrame(() => { rk = 0; this.kediYerlestir(this._kediKonum); }); }, { passive: true });
    }

    this.addEventListener('click', (e) => this.tikla(e));
    this.addEventListener('keydown', (e) => this.tus(e));
    this.profil.addEventListener('focusout', (e) => {
      const r = e.relatedTarget;
      if (r && !this.profil.contains(r) && r !== this._donus) this.kapat(false);
    });
    this.giris.addEventListener('blur', (e) => { const r = e.relatedTarget; if (r && !this.sonuc.contains(r) && this.acik === 'arama') this.kapat(false); });
    this.sabitle(oku('idx-ust-sabit', true));
    TEL.addEventListener('change', () => { if (this.yan) { this.kapat(false); this.cekmece(false); this.ucanKapat(); this.yanCiz(); this.sekmeOlc(); } });
    this.durumYap(a.durum); this.kullaniciYap(a.kullanici); this.temaCiz();
  }
  // Ürünün denetimlerinin yuvası (üst alan). Ürün içine kendi öğelerini koyar (React: createPortal); kabuk içine dokunmaz.
  get ustYuva() { return this.yuva; }
  get ustYuvaSag() { return this.yuvaSag; }
  renkYap() { const k = this.k; if (k) { this.style.setProperty('--ik-renk', k.renk); this.style.setProperty('--ik-renk-koyu', k.renkKoyu); this.style.setProperty('--ik-ton', k.ton); } }

  // Adres doğrulama: tek adreste eski köken yol önekine çevrilir, yalnız izinli köken geçer.
  U(x) { return guvenliUrl(osAdresi(x), this.a.kokenler); }
  // `idexya-kabuk:git` iptal edilirse yönlendirmeyi ürün yapar.
  tikla(e) {
    const l = e.target.closest('a[data-ik-git]');
    if (!l || !this.contains(l) || this.icerik.contains(l)) return;
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (this.sonuc.contains(l)) this.giris.value = '';
    this.kapat(false); this.cekmece(false); this.ucanKapat(); this.sekmePanelKapat();
    if (l.classList.contains('ik-profil-cikis')) try { Object.keys(localStorage).forEach((k) => /^idx-(sekme|musteri|platform|donem|sik|yan-(kapali|acik|modul))/.test(k) && localStorage.removeItem(k)); Object.keys(sessionStorage).forEach((k) => /^idx-/.test(k) && sessionStorage.removeItem(k)); } catch (x) { /* gizli kip */ }
    const url = guvenliUrl(l.getAttribute('href'), this.a.kokenler);
    if (!url || !olay(this, 'git', { url }, true)) e.preventDefault();
  }
  git(url) { this.kapat(false); url = this.U(url); if (url && olay(this, 'git', { url }, true)) location.assign(url); }

  tus(e) {
    if (e.key !== 'Escape') return;
    if (this.ucanGrup != null) { const b = this._sekmeD || this.rayDugmeleri && this.rayDugmeleri[this.ucanGrup]; this.ucanKapat(); if (b) { this._sessiz = 1; b.focus(); this._sessiz = 0; } }
    else if (this.acik) this.kapat(this.acik !== 'arama');
    else if (this.cekmeceAcik) { this.cekmece(false); this.menuDugme.focus(); }
    else return;
    e.preventDefault();
  }

  // Açılırlardan (arama, profil) yalnız biri açık.
  ac(tur, donus) {
    if (this.acik && this.acik !== tur) this.kapat(false);
    this.acik = tur; this._donus = donus;
    this.cekmece(false); this.ucanKapat();
    const r = this.ust.getBoundingClientRect();
    this.perde.style.setProperty('top', Math.max(0, r.bottom) / Z() + 'px');
    this.perde.className = 'ik-perde' + (tur === 'profil' ? ' ik-perde-saydam' : '');
    this.perde.hidden = false;
  }
  degistir(tur, dugme) {
    if (this.acik === tur) return this.kapat(true);
    this.ac(tur, dugme);
    const p = this.profil;
    p.hidden = false; dugme.setAttribute('aria-expanded', 'true');
    const ilk = p.querySelector('a, button');
    if (ilk) ilk.focus();
  }
  kapat(odak) {
    const t = this.acik;
    if (!t) return;
    this.acik = null; this.perde.hidden = true;
    if (t === 'arama') { this.sonuc.hidden = true; this.giris.setAttribute('aria-expanded', 'false'); this.giris.removeAttribute('aria-activedescendant'); this.ust.classList.remove('ik-arama-acik'); if (this.kIptal) this.kIptal(); this.kd.clear(); }
    if (t === 'profil') { this.profil.hidden = true; this.profilDugme.setAttribute('aria-expanded', 'false'); }
    const d = this._donus; this._donus = null;
    if (odak && d && d.isConnected) d.focus();
  }

  sabitle(v) {
    this.sabit = !!v; yaz('idx-ust-sabit', this.sabit);
    this.ust.classList.toggle('ik-sabit', this.sabit); this.sekmeOlc();
    this.sabitDugme.setAttribute('aria-pressed', this.sabit);
    const t = this.sabit ? 'Üst çubuk sabit: kaydırınca da görünür. Serbest bırakmak için tıkla' : 'Üst çubuk serbest: sayfayla kayar. Sabitlemek için tıkla';
    this.sabitDugme.setAttribute('aria-label', t); this.sabitDugme.title = t;
  }

  // Durum kapsülü: Bağlı | Bağlantı yok | uyarı (ürünün kısa metni, sarı nokta; yalnız renkle anlatılmaz) | bilinmiyor.
  // `url` varsa kapsül o adrese gider (idexya-kabuk:git olayıyla). Eski değerler (true, false, null) aynen çalışır.
  durumYap(d) {
    const g = Object.assign({}, this.a.durum, d);
    this.a.durum = durumCoz(g, (x) => this.U(x));
    const { baglanti, esitleme, metin, url } = this.a.durum;
    const b = baglanti === true ? 'Bağlı' : baglanti === false ? 'Bağlantı yok' : baglanti === 'uyari' ? metin : 'Bağlantı bilinmiyor';
    const t = 'Veri eşitleme: ' + b + '. Son eşitleme ' + (esitleme || '—') + (url ? '. Ayrıntı için tıkla' : '');
    const ic = [h('span', { class: 'ik-canli', 'data-durum': String(baglanti) }), h('span', { class: 'ik-kapsul-ana' }, b),
      h('span', { class: 'ik-ayrac' }), h('span', null, 'Eşitleme ' + saatKisa(esitleme))];
    this.kapsul.classList.toggle('ik-kapsul-uyari', baglanti === 'uyari');
    this.kapsul.title = t;
    this.kapsul.replaceChildren(url ? h('a', { href: url, 'data-ik-git': '', class: 'ik-kapsul-bag', 'aria-label': t }, ic) : h('span', { class: 'ik-kapsul-bag' }, ic));
  }

  // Rozet: 0 ise görünmez; bağlantı adına "N yeni" eklenir.
  rz(x) { return h('span', { class: 'ik-rozet', 'aria-hidden': 'true', 'data-r': x.url, 'data-ad': x.ad }); }
  rozetTazele(kok) {
    kok.querySelectorAll('.ik-rozet').forEach((s) => {
      const km = s.dataset.k && this.a.katmanlar.find((x) => x.anahtar === s.dataset.k);
      const n = km ? katmanRozeti(km, this.rozet) : this.rozet[s.dataset.r] || 0;
      s.textContent = n > 99 ? '99+' : n; s.hidden = !n;
      s.parentNode.setAttribute('aria-label', s.dataset.ad + (n ? ', ' + n + ' yeni' : ''));
    });
  }
  rozetYap(url, sayi) { this.rozet[url] = rozetSay(sayi); this.rozetTazele(this); }

  kullaniciYap(k) {
    const kul = this.a.kullanici = { ad: String(k && k.ad || 'Kullanıcı').slice(0, 120), rol: String(k && k.rol || '').slice(0, 120), eposta: String(k && k.eposta || '').slice(0, 254) };
    const t = kul.ad + (kul.rol ? ', ' + kul.rol : '');
    this.profilDugme.setAttribute('aria-label', 'Profil: ' + t); this.profilDugme.title = t;
    this.profilDugme.textContent = kul.ad.charAt(0).toLocaleUpperCase('tr-TR');
    this.profil.replaceChildren(...this.hesapOge());
    this.hesapCiz();
  }

  // Hesap sol menünün altında (Muhittin, 20 Kas 2026): baş harf + ad + rol, yanında Çıkış. Daraltılmış menüde alt alta iki
  // simge. Üst çubuktaki profil düğmesi telefonda kalır (menü orada çekmece); masaüstünde CSS ile gizlenir.
  // Kedinin yeri: null = varsayılan (sağ alt, kenara yarı gizli); {x, y} = ekran oranı. İpucu boş tarafa açılır.
  kediYerlestir(o, sürüklerken = false) {
    const kap = this.asistanKap;
    if (!kap) return;
    this._kediKonum = o && Number.isFinite(o.x) && Number.isFinite(o.y) ? { x: o.x, y: o.y } : null;
    kap.classList.toggle('ik-serbest', !!this._kediKonum);
    if (!this._kediKonum) { kap.style.removeProperty('left'); kap.style.removeProperty('top'); kap.classList.remove('ik-ipucu-sag'); return; }
    const d = kap.querySelector('.ik-asistan'), w = d.offsetWidth || 52, hh = d.offsetHeight || 52, W = innerWidth / Z(), H = innerHeight / Z();
    const p = kediKonum(this._kediKonum.x * W, this._kediKonum.y * H, w, hh, W, H);
    const sağa = p.x < W / 2;
    kap.classList.toggle('ik-ipucu-sag', sağa);
    const ipucu = sağa ? 0 : (kap.querySelector('.ik-asistan-ipucu').offsetWidth + 10);
    kap.style.left = (p.x - ipucu) + 'px'; kap.style.top = p.y + 'px';
    if (!sürüklerken) this._kediKonum = { x: p.x / W, y: p.y / H };
  }

  // Profil (telefon) ve hesap (sol alt) menüsünün ortak içeriği.
  hesapOge() {
    const kul = this.a.kullanici || { ad: 'Kullanıcı', rol: '' };
    return [h('div', { class: 'ik-profil-ad' }, kul.ad), kul.rol ? h('div', { class: 'ik-soluk' }, kul.rol) : null,
      this.a.ayarlarUrl ? h('a', { href: this.a.ayarlarUrl, 'data-ik-git': '', class: 'ik-profil-ayar' }, svg(I.ayar, 14), 'Ayarlar') : null,
      this.a.cikisUrl ? h('a', { href: this.a.cikisUrl, 'data-ik-git': '', class: 'ik-profil-cikis' }, 'Çıkış yap') : null].filter(Boolean);
  }

  hesapCiz() {
    if (!this.hesapKap) return;
    const kul = this.a.kullanici || { ad: 'Kullanıcı', rol: '' }, dar = this.yan.classList.contains('ik-dar');
    const t = kul.ad + (kul.rol ? ', ' + kul.rol : '');
    // Hesap düğmesi profil menüsünü açar (Muhittin, 13 Ara 2026: "i işlevsiz; açık olan kişinin profilini göstersin").
    const kim = h('button', { type: 'button', class: 'ik-hesap-kim', title: t, 'aria-label': t + ': hesap menüsü',
      'aria-haspopup': 'true', 'aria-expanded': 'false', 'aria-controls': 'ik-hesap-menu', onclick: (ev) => { const d = ev.currentTarget; sonra(() => this.hesapMenu(d)); } },
      h('span', { class: 'ik-hesap-harf', 'aria-hidden': 'true' }, kul.ad.charAt(0).toLocaleUpperCase('tr-TR')),
      dar ? null : h('span', { class: 'ik-hesap-yazi' }, h('span', { class: 'ik-hesap-ad' }, kul.ad), kul.rol ? h('span', { class: 'ik-hesap-rol' }, kul.rol) : null));
    const çıkış = this.a.cikisUrl ? h('a', { href: this.a.cikisUrl, 'data-ik-git': '', class: 'ik-profil-cikis ik-hesap-cikis', 'aria-label': 'Çıkış yap', title: 'Çıkış yap' },
      svg(I.cikis, 16)) : null;
    this.hesapKap.replaceChildren(...[kim, çıkış].filter(Boolean));
  }


  aramaAc() {
    if (this.acik === 'arama') return;
    this.ac('arama', null);
    this.ust.classList.add('ik-arama-acik');
    this.secim = 0; this.sonuc.hidden = false; this.giris.setAttribute('aria-expanded', 'true');
    this.kaynakBaslat(); this.aramaCiz();
  }
  aramaKaynagiEkle(k) {
    const ad = k && typeof k.ara === 'function' && String(k.ad || '').trim();
    if (!ad || ad === 'Sayfalar' || ad === 'Eylemler') return () => {};
    const y = { ad, ara: k.ara };
    this.kaynaklar = this.kaynaklar.filter((x) => x.ad !== ad).concat(y);
    return () => { this.kaynaklar = this.kaynaklar.filter((x) => x !== y); if (this.kIptal) this.kIptal(); };
  }
  // Tembel parça yüklenene kadar (kabuk-tembel.js gerçek yöntemleri yazar): yükle, sonra hâlâ gerekiyorsa çağır.
  // Sonuç kutusu yüklenene dek gizli kalır (boş kutu görünmez).
  kaynakBaslat() { sonra(() => this.acik === 'arama' && this.kaynakBaslat()); }
  aramaCiz(sakin) { this.sonuc.hidden = true; sonra(() => { if (this.acik === 'arama') { this.sonuc.hidden = false; this.aramaCiz(sakin); } }); }
  kediTut(e, d) { sonra(() => this.kediTut(e, d)); }
  ucanAc(ki, odak) { this._istek = ki; sonra(() => this._istek === ki && this.ucanAc(ki, odak)); }
  aramaTus(e) {
    const n = (this.bulunan || []).length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); this.aramaAc();
      this.secim = Math.max(0, Math.min(n - 1, this.secim + (e.key === 'ArrowDown' ? 1 : -1)));
      this.sonuc.querySelectorAll('[role=option]').forEach((o) => o.setAttribute('aria-selected', o.id === 'ik-ara-' + this.secim));
      const s = D.getElementById('ik-ara-' + this.secim);
      if (s) { this.giris.setAttribute('aria-activedescendant', s.id); s.scrollIntoView({ block: 'nearest' }); }
    } else if (e.key === 'Enter' && n && this.acik === 'arama') {
      e.preventDefault();
      const x = this.bulunan[this.secim];
      this.giris.value = ''; this.giris.blur(); this.git(x.url);
    }
  }

  // Üst çubuktaki tema düğmesi açılır pencere açmaz: tıklayınca dört tema arasında sırayla geçer (Muhittin, 15 Kas 2026).
  temaCiz() {
    const ad = TEMA[GOR.tema], t = 'Tema: ' + ad + ' (değiştirmek için tıkla)';
    this.temaDugme.setAttribute('aria-label', t); this.temaDugme.title = t;
    this.temaDugme.replaceChildren(svg(I[GOR.tema], 17));
  }
  // Görünümü değiştirir (tema düğmesi ve <idexya-ayarlar>): kaydeder, uygular, `idexya-kabuk:gorunum` yayar.
  gorunumYap(p) {
    GOR = gorunumCoz(Object.assign({}, GOR, p)); yaz('idx-gorunum', GOR); gorunumUygula(); gorunumYayinla();
  }
  olcekYap(p) { olcekUygula(Object.assign({}, OLC, p)); yaz('idx-olcek', OLC); gorunumYayinla(); }
  get olcek() { return Object.assign({}, OLC); }
  get gorunum() { return Object.assign({}, GOR); }
  darYap(v) { this.dar = !!v; yaz('idx-yan-dar', this.dar); this.ucanKapat(); if (this.yan) this.yanCiz(); }

  etkinYap(etkin) {
    const U = (x) => this.U(x);
    if (this._ilk) this._sakin = 0;
    etkin = etkin || {};
    this.a.etkin = { modulUrl: U(etkin.modulUrl), sayfaUrl: U(etkin.sayfaUrl), ad: String(etkin.ad || '').slice(0, 120) };
    const k = etkinKatman(this.a.katmanlar, this.a.etkin, this.a.katman);
    // Başka maddeye geçince o maddenin yolu açılır (kullanıcı daha önce kapatmış olsa da).
    if (k !== this.k) { this.k = k; this.renkYap(); }
    this.e = etkinBul(this.k, this.a.etkin);
    this.ayarda = !!this.a.ayarlarUrl && [this.a.etkin.sayfaUrl, this.a.etkin.modulUrl].includes(this.a.ayarlarUrl);
    if (this.ayarda && !this.e.ad) this.e.ad = 'Ayarlar';
    if (!this.e.ad && this.k && [this.a.etkin.sayfaUrl, this.a.etkin.modulUrl].includes(this.k.url)) this.e.ad = this.k.ad;
    if (this.yan) {
      this.sekmePanelKapat();
      // Sekmeler tek listedir (idx-sekme): bütün maddeler tek gezinmede; ilk sekme ana ekrandır.
      const genel = this.genelSekme();
      // Tek adresin kökü sekme olmaz: operasyon merkezine geçer (25 Kas 2026).
      const ham = this.a.etkin.sayfaUrl || this.a.etkin.modulUrl, u = OS_ALANLARI.some((x) => ham === 'https://' + x + '/') && ham !== genel.url ? null : ham;
      if (u) this.gorulen.add(u);
      if (u && u !== genel.url && this.e.ad) yaz('idx-sik', sikSay(oku('idx-sik', []), u, this.e.ad, Date.now()));
      // Adı bilinmeyen adres (menüde yok, ürün ad vermedi) sekme olmaz: sekmede ham adres görünmez.
      this.sekmeler = sekmeEkle(oku('idx-sekme', []), u && u !== genel.url && this.e.ad ? { ad: this.e.ad, url: u } : null, genel, 16, this.gorulen);
      yaz('idx-sekme', this.sekmeler);
      this.yanCiz(); this.sekmeCiz();
    } else this.sekmeler = [];
    this.sahneOynat();
  }

  genelSekme() { return { ad: 'Genel bakış', url: this.ana ? this.ana.url : '/' }; }
  get konum() {
    const g = this.k && this.e && this.k.gruplar[this.e.grup];
    return { katman: this.k ? this.k.ad : '', grup: g ? g.baslik : '', ad: this.e ? this.e.ad : '' };
  }

  sekmeKur() {
    const asagi = ['M6 9l6 6 6-6'];
    const dugme = (ad, yollar, onclick) => h('button', { type: 'button', class: 'ik-sekme-arac', 'aria-label': ad, title: ad, onclick }, svg(yollar, 16));
    this.sekmeNav = h('nav', { id: 'ik-sekmeler', class: 'ik-sekmeler', 'aria-label': 'Açık sayfalar' });
    this.sekmePanel = h('section', { id: 'ik-sekme-panel', class: 'ik-sekme-panel', hidden: true });
    this.sekmePanel.addEventListener('pointerenter', () => clearTimeout(this.sekmeBekle));
    this.sekmePanel.addEventListener('pointerleave', () => this.sekmeAyril());
    this.sekmeNav.addEventListener('scroll', () => this.sekmeKonum?.(), { passive: true });
    this.sekmeNav.addEventListener('wheel', (e) => {
      if (!e.deltaX && !e.ctrlKey && this.sekmeNav.scrollWidth > this.sekmeNav.clientWidth) {
        this.sekmeNav.scrollLeft += e.deltaY;
        e.preventDefault();
      }
    }, { passive: false });
    this.sekmePin = dugme('Sekme çubuğunu sabitle', I.raptiye, () => {
      this.sekmeAyar.sabit = !this.sekmeAyar.sabit;
      this.sekmeGorunum(true);
    });
    this.sekmeGizle = dugme('Sekme çubuğunu gizle', asagi, () => {
      this.sekmeAyar.gizli = !this.sekmeAyar.gizli;
      this.sekmeGorunum(true);
    });
    this.sekmeGizle.setAttribute('aria-controls', 'ik-sekmeler');
    this.sekmeSatir = h('div', { class: 'ik-sekme-satir',
      onfocusout: (e) => {
        if (e.relatedTarget && !this.sekmeSatir.contains(e.relatedTarget)) this.sekmePanelKapat();
      },
      onkeydown: (e) => {
        if (e.key === 'Escape' && this.sekmeAcik) {
          e.stopPropagation(); e.preventDefault(); this.sekmePanelKapat(true);
        }
      }
    }, this.sekmeNav, this.sekmePin, this.sekmeGizle, this.sekmePanel);
    this.sekmeAyar = oku('idx-sekme-gorunum', {}) || {};
    this.sekmeAyar = { sabit: this.sekmeAyar.sabit !== false, gizli: this.sekmeAyar.gizli === true };
    this.sekmeGorunum();
    new ResizeObserver(() => this.sekmeOlc()).observe(this.ust);
  }

  sekmeOlc() {
    if (!this.sekmeSatir) return;
    this.sekmeSatir.style.setProperty('--ik-sekme-ust', (this.sabit && !TEL.matches ? this.ust.offsetHeight : 0) + 'px');
    this.sekmeKonum?.();
  }

  sekmeGorunum(kaydet) {
    const { sabit, gizli } = this.sekmeAyar;
    this.sekmeSatir.classList.toggle('ik-kapali', gizli);
    this.sekmeSatir.classList.remove('ik-kayarken-gizli');
    this.sekmeNav.hidden = this.sekmePin.hidden = gizli;
    this.sekmePin.setAttribute('aria-pressed', sabit);
    this.sekmePin.title = sabit ? 'Sabit' : 'Kaydırınca gizlenir';
    this.sekmeGizle.setAttribute('aria-expanded', !gizli);
    this.sekmeGizle.title = gizli ? 'Sekme çubuğunu göster' : 'Sekme çubuğunu gizle';
    this.sekmeGizle.setAttribute('aria-label', this.sekmeGizle.title);
    this.sekmeY = scrollY;
    this.sekmePanelKapat();
    if (kaydet) yaz('idx-sekme-gorunum', this.sekmeAyar);
  }

  sekmePanelKapat(odak) {
    clearTimeout(this.sekmeBekle);
    const dugme = this.sekmeAcik;
    this.sekmeAcik = null;
    if (!dugme) return;
    this.sekmePanel.hidden = true;
    dugme.setAttribute('aria-expanded', false);
    if (odak) dugme.focus();
  }

  sekmeAyril() {
    if (!this.sekmePanel.contains(D.activeElement)) this.sekmeBekle = setTimeout(() => this.sekmePanelKapat(), 130);
    this.ucanBirak();
  }

  sekmeCiz() {
    const genel = this.genelSekme(), acik = this.sekmeAcik?.dataset.grup;
    const u = this.a.etkin.sayfaUrl || this.a.etkin.modulUrl || genel.url;
    const gruplar = new Map();
    const adresler = new Map();
    // Üst çubuk sol menünün mantığıyla: Katman > Modül > Sayfa (Muhittin, 13 Ara 2026). Çubukta yalnız açık sayfası olan
    // katmanlar durur (Marketing artık Meta, Google Ads diye bölünmez); üzerine gelince açık sayfalar modül başlıkları altında.
    const moduller = new Map();
    for (const k of this.a.katmanlar) {
      const katman = k.anahtar === 'web' ? { ...k, ad: 'Website' } : k;
      for (const g of k.gruplar) for (const s of g.moduller) for (const x of [s, ...s.sayfalar]) { adresler.set(x.url, katman); moduller.set(x.url, g.baslik); }
      adresler.set(k.url, katman);
    }
    // Ana sayfa grubu "Ana sayfa" adını alır; Marketing'in "Genel bakış" grubuyla karışmaz (Muhittin, 10 Ara 2026).
    adresler.set(genel.url, { anahtar: 'ana', ad: 'Ana sayfa', ton: this.ana?.ton, simge: 'ev' });
    // Genel bakış katmanının sayfaları da Ana sayfa grubundadır; çubukta iki ayrı ev simgesi çıkmaz (Muhittin, 14 Ara 2026).
    const grup = (url) => { const g = adresler.get(url) || this.k || { anahtar: 'diger', ad: 'Diğer' }; return g.anahtar === this.ana?.anahtar ? adresler.get(genel.url) : g; };
    for (const s of this.sekmeler) {
      const g = grup(s.url);
      if (!gruplar.has(g.anahtar)) gruplar.set(g.anahtar, { ...g, sayfalar: [] });
      gruplar.get(g.anahtar).sayfalar.push(s);
    }
    const kaydet = (liste, git, anahtar) => {
      this.sekmeler = liste;
      yaz('idx-sekme', liste);
      if (git || !anahtar) this.sekmePanelKapat();
      this.sekmeCiz();
      if (git) this.git(git);
      else (this.sekmeAcik || this.sekmeNav.firstElementChild)?.focus();
    };
    const kapat = (s, g) => {
      const r = sekmeKapat(this.sekmeler, s.url, genel, u, this.gorulen);
      kaydet(r.liste, r.git, g.sayfalar.length > 1);
    };
    const link = (s, sec) => h('a', { href: s.url, 'data-ik-git': '', 'aria-current': sec ? 'page' : null, title: s.ad }, s.ad.split(' › ').pop());
    const ciz = (g, dugme, yeni = false) => {
      this.sekmePanelKapat();
      // Büyük panel açıksa kapanır; iki açılır pencere üst üste binmez.
      this.ucanKapat();
      this.sekmeAcik = dugme;
      dugme.setAttribute('aria-expanded', true);
      const p = this.sekmePanel;
      p.hidden = false;
      p.style.setProperty('--t', g.ton || '');
      const acikAdresler = new Set(this.sekmeler.map((s) => s.url));
      const adaylar = new Map();
      for (const s of this.havuz) {
        if (s.tur === 'Sayfalar' && grup(s.url).anahtar === g.anahtar && !acikAdresler.has(s.url)) adaylar.set(s.url, s);
      }
      const satir = (s) => h('li', { class: 'ik-sekme' + (s.url === u ? ' ik-secili' : '') }, link(s, s.url === u),
        s.url !== genel.url && !yeni ? h('button', { type: 'button', class: 'ik-sekme-arac', 'aria-label': s.ad + ' sekmesini kapat', onclick: () => kapat(s, g) }, '×') : null);
      const geri = () => { ciz(g, dugme); p.querySelector('footer button')?.focus(); };
      // Modül başlığı yalnız katmanın adından farklıysa (ör. Marketing > Meta); tek modüllü katmanda başlık tekrar etmez.
      const bolumle = (liste, grup) => {
        const b = new Map();
        for (const s of liste) { const m = moduller.get(s.url) || ''; if (!b.has(m)) b.set(m, []); b.get(m).push(s); }
        return [...b].flatMap(([m, l]) => [m && m !== grup.ad && b.size > 1 ? h('li', { class: 'ik-sekme-bolum', role: 'presentation' }, m) : null, ...l.map(satir)]).filter(Boolean);
      };
      p.setAttribute('aria-label', g.ad);
      p.replaceChildren(
        h('p', {}, yeni ? 'Yeni sayfa' : g.ad + ' · ' + g.sayfalar.length + ' açık sayfa'),
        h('ul', {}, bolumle(yeni ? [...adaylar.values()] : g.sayfalar, g)),
        h('footer', {}, yeni ? h('button', { type: 'button', onclick: geri }, 'Geri') : [
          h('button', { type: 'button', disabled: adaylar.size === 0, onclick: () => {
            ciz(g, dugme, true); p.querySelector('a')?.focus();
          } }, '+ Yeni sayfa'),
          h('button', { type: 'button', disabled: g.anahtar === 'ana', onclick: () => {
            const liste = sekmeListesi(this.sekmeler.filter((s) => !g.sayfalar.includes(s)), genel, this.gorulen);
            kaydet(liste, g.sayfalar.some((s) => s.url === u) ? genel.url : null, false);
          } }, 'Tümünü kapat')
        ])
      );
      sonra(() => this.sekmeKonum());
    };
    this.sekmePanelKapat();
    // Düğmeler yenilenince eskisinin "fare ayrıldı" olayı gelmez; ondan açılan büyük panel açık kalmasın (16 Ara 2026).
    if (this._sekmeD) this.ucanKapat();
    // Kişisel sıra (Muhittin, 27 Ara 2026): simge sürüklenir ya da Shift + ok ile taşınır (sekmeTut); Ana sayfa hep ilk.
    this.sekmeNav.replaceChildren(...menuSirasi([...gruplar.values()], oku('idx-ust-sira', null)).map((g) => {
      const d = h('button', { type: 'button', class: 'ik-sekme-grup', 'data-grup': g.anahtar, title: g.ad, 'aria-label': `${g.ad}: ${g.sayfalar.length} açık sayfa`,
        css: g.ton ? { '--t': g.ton } : null, 'aria-controls': 'ik-sekme-panel', 'aria-expanded': 'false',
        'data-etkin': g.sayfalar.some((s) => s.url === u), draggable: String(g.anahtar !== 'ana'), ondragstart: (e) => this.sekmeTut?.(e, d),
        onpointerenter: (e) => { if (e.pointerType === 'mouse') { clearTimeout(this.sekmeBekle); if (!TEL.matches && (g.anahtar === 'ana' || this.a.katmanlar.some((x) => x.anahtar === g.anahtar))) { this.sekmePanelKapat(); clearTimeout(this._ucanZ); clearTimeout(this._acZ); this._acZ = setTimeout(() => { this._istek = d; sonra(() => this._istek === d && this.sekmeUcan(g, d)); }, 90); } else if (this.sekmeAcik !== d) ciz(g, d); } },
        onpointerleave: (e) => { if (e.pointerType === 'mouse') this.sekmeAyril(); },
        onclick: (e) => {
          if (this.sekmeAcik === d && e.pointerType && e.pointerType !== 'mouse') this.sekmePanelKapat();
          else { ciz(g, d); if (!e.detail) this.sekmePanel.querySelector('a')?.focus(); }
        },
        onkeydown: (e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); ciz(g, d); this.sekmePanel.querySelector('a')?.focus(); }
          if (e.shiftKey && /ArrowL|ArrowR/.test(e.key)) { e.preventDefault(); this.sekmeTut?.(e, d); d.focus(); }
        }
      }, SIMGE[g.simge] ? h('span', { class: 'ik-kare ik-sekme-kare' }, svg(SIMGE[g.simge], 17, 1.8)) : g.ad, h('span', { class: 'ik-sekme-sayi' }, String(g.sayfalar.length)));
      g.dugme = d;
      return d;
    }));
    if (gruplar.has(acik)) {
      const g = gruplar.get(acik);
      ciz(g, g.dugme);
    }
  }

  kokRozet(k) { return h('span', { class: 'ik-rozet', 'aria-hidden': 'true', 'data-k': k.anahtar, 'data-ad': k.ad }); }

  yanCiz() {
    const k = this.k, e = this.e, kl = this._menu = this.menuKatmanlari();
    const dar = this.dar && !TEL.matches;
    this.yan.classList.toggle('ik-dar', dar);
    const dt = this.dar ? 'Menüyü genişlet' : 'Menüyü daralt';
    const daralt = h('button', {
      type: 'button', class: 'ik-ikon ik-cerceve ik-masa ik-daralt', 'aria-label': dt, title: dt,
      onclick: () => { this.darYap(!this.dar); this.yan.querySelector('.ik-daralt').focus(); }
    }, svg(I.daralt, 16));
    // Menü sırasını düzenle (Muhittin, 13 Ara 2026): yalnız geniş menüde; sıra kişiye ve tarayıcıya özel (idx-yan-sira).
    const duzen = dar || TEL.matches ? null : h('button', {
      type: 'button', class: 'ik-ikon ik-cerceve ik-masa ik-sira-dugme', 'aria-label': 'Menü sırasını düzenle', title: 'Menü sırasını düzenle',
      'aria-pressed': String(!!this.siraDuzen), onclick: () => sonra(() => { this.siraDuzen = this.siraDuzen ? null : this.menuKatmanlari().filter((x) => x.anahtar !== 'sik').map((x) => x.anahtar); this.yanCiz(); })
    }, svg(I.kalem, 15));
    const bas = h('div', { class: 'ik-yan-bas' }, dar ? null : h('div', { class: 'ik-soluk ik-kucuk' }, this.siraDuzen && !dar ? 'Menü sırası' : 'Modül'),
      h('div', { class: 'ik-yan-dugmeler' }, duzen, daralt));
    // Ayarlar sol menüde bir maddedir. Ürünün Ayarlar sayfası ağaçta yoksa (ör. müşteri hesabında madde süzüldüyse) altta bağlantı kalır.
    // Sık kullanılanlar sayılmaz: adresi ilk sık sayfadır, Ayarlar açılınca alttaki bağlantı kayboluyordu (10 Ara 2026).
    const ayarAgacta = !this.a.ayarlarUrl || kl.some((x) => x.anahtar !== 'sik' && (x.url === this.a.ayarlarUrl || x.gruplar.some((g) => g.moduller.some((m) => m.url === this.a.ayarlarUrl || m.sayfalar.some((y) => y.url === this.a.ayarlarUrl)))));
    const alt = ayarAgacta ? null : h('div', { class: 'ik-yan-alt' }, h('a', {
      href: this.a.ayarlarUrl, 'data-ik-git': '', class: 'ik-yan-ayar' + (this.ayarda ? ' ik-secili' : ''), 'aria-current': this.ayarda ? 'page' : null,
      'aria-label': dar ? 'Ayarlar' : null, title: dar ? 'Ayarlar' : null
    }, svg(I.ayar, 15), dar ? null : h('span', null, 'Ayarlar')));
    let govde;
    // Mega menü (Muhittin, 22 Kas 2026: "Sidebar hover durumunda megamenü gibi açılsın"): geniş ve daraltılmış menüde maddenin
    // üzerine gelince ya da odakta açılır. Geniş menüde madde satırı maddenin kendi sayfasına bağlantıdır (tık gider);
    // dokunmatikte ve telefonda ilk dokunuş menüyü açar, ikincisi gider.
    this.ucan = h('div', { id: 'ik-ucan', class: 'ik-ucan', role: 'dialog', hidden: true, onmouseenter: () => { clearTimeout(this._ucanZ); clearTimeout(this._acZ); }, onmouseleave: () => this.ucanBirak() });
    this.ucan.addEventListener('focusout', (ev) => { const r = ev.relatedTarget; if (r && !this.ucan.contains(r) && !(this.rayDugmeleri || []).includes(r)) this.ucanKapat(); });
    const tetik = (ki) => ({
      'aria-expanded': 'false', 'aria-controls': 'ik-ucan', 'aria-haspopup': 'dialog',
      // Fareyle 90 ms sonra: pencereye giderken üstünden geçilen madde içeriği değiştirmez.
      onmouseenter: () => { clearTimeout(this._ucanZ); clearTimeout(this._acZ); this._acZ = setTimeout(() => this.ucanAc(ki), 90); }, onfocus: () => { if (!this._sessiz) this.ucanAc(ki); }, onmouseleave: () => this.ucanBirak(),
      onpointerdown: (ev) => { this._dokun = ev.pointerType !== 'mouse' && this.ucanGrup !== ki; },
      onkeydown: (ev) => { if (ev.key === 'ArrowRight') { ev.preventDefault(); this.ucanAc(ki, 1); } }
    });
    if (this.siraDuzen && !dar) {
      govde = [this.siraCiz()];
    } else if (dar) {
      this.rayDugmeleri = kl.map((x, ki) => h('button', {
          type: 'button', class: 'ik-ray-dugme' + (x === k ? ' ik-icinde' : ''), css: { '--t': x.ton }, 'data-sik': x.anahtar === 'sik' ? '' : null, 'aria-label': x.ad + (x.gruplar.length ? ': sayfaları göster' : ''), ...(x.gruplar.length ? tetik(ki) : {}),
          // Grubu olmayan madde (ör. Genel bakış) mega menü açmaz: tıklanınca sayfasına gider (29 Kas 2026).
          onclick: (ev) => (x.gruplar.length ? this.ucanAc(ki, !ev.detail) : this.git(x.url))
        }, svg(SIMGE[x.simge], 20, 1.7), h('span', { class: 'ik-ray-isaret' }), this.kokRozet(x)));
      govde = [h('nav', { class: 'ik-ray', 'aria-label': 'IDOS menüsü' }, this.rayDugmeleri), this.ucan];
    } else {
      // Geniş menü: madde satırları; grupsuz madde (ör. bayrakla açılan) yalnız bağlantı.
      this.rayDugmeleri = kl.map((x, ki) => h('a', {
        href: x.url, 'data-ik-git': '', class: 'ik-kok-satir' + (x === k ? ' ik-etkin' : ''), css: { '--t': x.ton }, 'data-ik-yol': x.anahtar, 'data-sik': x.anahtar === 'sik' ? '' : null,
        'aria-current': x.anahtar !== 'sik' && [this.a.etkin.sayfaUrl, this.a.etkin.modulUrl].includes(x.url) ? 'page' : null,
        ...(x.gruplar.length ? tetik(ki) : {}),
        onclick: (ev) => { if (x.gruplar.length && (this._dokun || TEL.matches && this.ucanGrup !== ki)) { this._dokun = 0; ev.preventDefault(); ev.stopPropagation(); this.ucanAc(ki); } }
      }, h('span', { class: 'ik-kok-simge ik-kare' }, svg(SIMGE[x.simge], 18, 1.8)), h('span', { class: 'ik-kok-ad' }, x.ad), this.kokRozet(x), x.gruplar.length ? svg(SAG, 13, 2, 'ik-kok-ok') : null));
      govde = [h('nav', { class: 'ik-agac', 'aria-label': 'IDOS menüsü', onkeydown: (ev) => this.kokTus(ev) }, this.rayDugmeleri), this.ucan];
    }
    const eski = this.yan.querySelector('.ik-agac'), kaydir = eski ? eski.scrollTop : 0;
    this.hesapKap = h('div', { class: 'ik-yan-hesap' });
    this.yan.replaceChildren(...[bas].concat(govde, alt || [], this.hesapKap));
    this.hesapCiz();
    const yeni = this.yan.querySelector('.ik-agac');
    if (yeni && kaydir) yeni.scrollTop = kaydir;
    this.rozetTazele(this.yan);
  }

  // Ürünün kaynak uyarısı (ör. Search Console eşitlenemedi): menü adresine kısa metin; boş metin kaldırır.
  // Mega menüde grup başlığında ve bölüm satırında kırmızı nokta (metin ipucu ve erişilebilir adda; renk tek başına anlatmaz).
  uyariYap(url, m) {
    url = this.U(url); if (!url) return;
    if (m) this.uyari[url] = String(m).slice(0, 120); else delete this.uyari[url];
    if (this.ucanGrup != null && this.ucan && !this.ucan.hidden) { const g = this.ucanGrup; this.ucanGrup = -1; this.ucanAc(g); }
  }
  // Menü satırları arasında ↑ ↓ (odak mega menüyü o maddeye geçirir); → mega menüye girer (tetik).
  kokTus(ev) {
    const y = ev.key, l = [...this.yan.querySelectorAll('.ik-kok-satir')], i = l.indexOf(ev.target);
    if (i < 0 || (y !== 'ArrowUp' && y !== 'ArrowDown')) return;
    ev.preventDefault(); (l[i + (y === 'ArrowDown' ? 1 : -1)] || ev.target).focus();
  }

  // Sık kullanılanlar maddesi (27 Kas 2026): en çok açılan 8 sayfa, mega menüde öteki maddeler gibi açılır (önizleme kartı dahil).
  // Menünün sonunda, ayırıcı çizginin altındadır (maddelerin sırası değişmez). Kayıt bu tarayıcıdadır; çıkışta silinir. Hiç sayfa açılmadıysa madde görünmez.
  menuKatmanlari() {
    // Ad menüdeki tam addır (ör. "Meta › Genel bakış"), altında yeri; menüde olmayan adres listelenmez.
    const yer = new Map(this.havuz.filter((x) => x.tur === 'Sayfalar').map((x) => [x.url, x]));
    const l = sikSirala((oku('idx-sik', []) || []).filter((x) => x && yer.has(x.url) && Number(x.n) > 0)).slice(0, 8);
    const temel = menuSirasi(this.a.katmanlar, oku('idx-yan-sira', null));
    if (!l.length) return temel;
    const sik = { anahtar: 'sik', ad: 'Sık kullanılanlar', simge: 'favori', ton: '#8A6D1F', url: l[0].url,
      gruplar: [{ baslik: 'En çok açtıkların', simge: 'favori', moduller: l.map((x) => { const y = yer.get(x.url), cift = l.filter((z) => yer.get(z.url).ad === y.ad).length > 1;
        return { ad: cift ? `${y.yol.split(' › ').pop()} › ${y.ad}` : y.ad, url: x.url, sayfalar: [], aciklama: `${y.yol} · ${x.n} kez açıldı` }; }) }] };
    return [...temel, sik];
  }

  // Önizleme müşteriye özeldir (müşteri ayrımı): müşteri ya da dönem değişince önbellek boşalır. Başka sekmedeki müşteri
  // değişikliği (idx-musteri, storage olayı) kendiliğinden; aynı sekmede ürün çağırır.
  onizlemeSifirla() { this.oz.clear(); this._oz++; if (this._onzX && this.ucanGrup != null) this.onzCiz(this._onzX); }
  ucanOdak() { const l = this.ucan && this.ucan.querySelector('a'); if (l) l.focus(); }
  // Yalnız klavye odağı paneli açık tutar; içine fareyle tıklanan panel de fare ayrılınca kapanır.
  ucanBirak() { clearTimeout(this._acZ); clearTimeout(this._ucanZ); this._istek = null; this._ucanZ = setTimeout(() => { if (!this.ucan?.querySelector(':focus-visible')) this.ucanKapat(); }, 260); }
  ucanKapat() {
    clearTimeout(this._ucanZ); clearTimeout(this._acZ); clearTimeout(this._onzZ); clearTimeout(this._gZ); this._istek = null;
    if (this.ucan) { this.ucan.hidden = true; this.ucan.classList.remove('ik-ucan-sekme'); }
    (this.rayDugmeleri || []).forEach((x) => x.setAttribute('aria-expanded', 'false'));
    this._sekmeD?.setAttribute('aria-expanded', 'false');
    this.ucanGrup = this._sekmeD = null;
  }

  cekmece(v) {
    if (!this.yan || this.cekmeceAcik === v) return;
    this.cekmeceAcik = v;
    this.yan.classList.toggle('ik-cekmece-acik', v);
    this.menuDugme.setAttribute('aria-expanded', v);
    this.menuDugme.setAttribute('aria-label', v ? 'Menüyü kapat' : 'Menüyü aç');
    if (!this.acik) {
      this.perde.hidden = !v; this.perde.className = 'ik-perde ik-perde-cekmece';
      this.perde.style.setProperty('top', '0px');
    }
    // Çekmece açılınca odak ilk satıra gelir; bu odak mega menüyü açmaz (_sessiz).
    if (v) { const l = this.yan.querySelector('a, button'); if (l) { this._sessiz = 1; l.focus(); this._sessiz = 0; } }
  }

  sahneOynat(kok) {
    kok = kok || this.icerik;
    // Hareket her geçişte yeniden başlar: önce hepsinden sınıf kalkar, tek yerleşim hesabından sonra hepsine geri verilir
    // (sahne başına ayrı hesap yok).
    const sahne = this._sakin ? [] : [...kok.querySelectorAll('[data-ik-sahne]')];
    sahne.forEach((s) => {
      ['oge', 'satir'].forEach((a) => s.querySelectorAll('[data-ik-' + a + ']').forEach((o, i) => o.style.setProperty('--ik-s', i)));
      s.classList.remove('ik-sahne');
    });
    if (sahne.length) { void kok.offsetWidth; sahne.forEach((s) => s.classList.add('ik-sahne')); }
    const say = [...kok.querySelectorAll('[data-ik-sayac]')];
    say.forEach((x) => { if (x.dataset.ikHedef == null) x.dataset.ikHedef = x.textContent; });
    cancelAnimationFrame(this._raf);
    const bitir = () => say.forEach((x) => { x.textContent = x.dataset.ikHedef; });
    if (!say.length || azHareket() || this._sakin) return bitir();
    const bas = performance.now() + 250, sure = 1200;
    const adim = (t) => {
      const x = Math.min(1, Math.max(0, (t - bas) / sure)), y = 1 - Math.pow(1 - x, 3);
      say.forEach((el) => { el.textContent = sayiBicim(el.dataset.ikHedef, y); });
      if (x < 1) this._raf = requestAnimationFrame(adim); else bitir();
    };
    this._raf = requestAnimationFrame(adim);
  }
}

addEventListener('scroll', () => D.querySelectorAll('idexya-kabuk').forEach((k) => k.sekmeKaydir?.()), { passive: true });
D.addEventListener('pointerdown', (e) => D.querySelectorAll('idexya-kabuk').forEach((k) => {
  if (k.sekmeAcik && !k.sekmeSatir.contains(e.target)) k.sekmePanelKapat();
  if (k.ucanGrup != null && !k.yan.contains(e.target) && !k.sekmeSatir.contains(e.target)) k.ucanKapat();
}));
// Fareyle açılan büyük panelde odak sayfadadır; Esc orada da kapatır.
D.addEventListener('keydown', (e) => D.querySelectorAll('idexya-kabuk').forEach((k) => {
  if (k.ucanGrup != null && !k.contains(e.target)) k.tus(e);
}));

if (!customElements.get('idexya-kabuk')) customElements.define('idexya-kabuk', IdexyaKabuk);
