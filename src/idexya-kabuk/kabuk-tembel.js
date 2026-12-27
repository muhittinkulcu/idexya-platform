// <idexya-kabuk> tembel parçası (Muhittin, 29 Kas 2026: "Küçült, hepsinin boyutu küçük, işlevi yüksek ve performansı iyi
// seviyede olsun"): mega menü, önizleme kartı ve arama sonuçları ilk boyamada gerekmez. kabuk.js bu dosyayı ve
// kabuk-tembel.css'i boşta ya da ilk kullanımda (menü maddesinin üzerine gelince, aramaya odaklanınca) yükler; yöntemler
// IdexyaKabuk'a eklenir, davranış aynıdır. Kurallar kabuk.js ile aynı (README.md): innerHTML ve dış istek yok.
import { SIMGE, GRUP_TON, guvenliUrl, kucuk, metin, sekmeEkle, sekmeListesi, kediKonum } from './kabuk-cekirdek.js';
// DOM yardımcıları kabuk.js'ten kur() ile gelir (içe aktarılmaz): saf işlevler Node'da da denenir.
let D, h, svg, I, Z, TEL, yaz;
export function kur(A) { ({ D, h, svg, I, Z, TEL, yaz } = A); return yontemler; }

// Sabitle ya da çöz; liste kendi sırasına oturur.
export const sekmeSabit = (liste, url, genel, izinli) => sekmeListesi(sekmeListesi(liste, genel, izinli).map((x, i) => (i && x.url === url ? { ad: x.ad, url, sabit: !x.sabit } : x)), genel);

export const ARAMA_SINIRI = 14;
export const KAYNAK_SINIRI = 8, KAYNAK_GECIKME = 150;

// Mega menü sütunları (20 Kas 2026): modüller sırası bozulmadan en çok `en` sütuna, ağırlık (1 + sayfa sayısı) dengeli.
// 3'ten az modülde bölünmez (tek sütun).
export function sutunBol(moduller, en = 3) {
  const l = Array.isArray(moduller) ? moduller : [];
  if (l.length < 3) return [l];
  const n = Math.min(en, l.length), ağırlık = (m) => 1 + ((m && m.sayfalar) || []).length;
  const toplam = l.reduce((t, m) => t + ağırlık(m), 0), hedef = toplam / n, çıktı = [[]];
  let birikim = 0;
  l.forEach((m, i) => {
    const kalan = l.length - i, açılacak = n - çıktı.length;
    if (çıktı[çıktı.length - 1].length && açılacak > 0 && (birikim >= hedef * çıktı.length || kalan <= açılacak)) çıktı.push([]);
    çıktı[çıktı.length - 1].push(m); birikim += ağırlık(m);
  });
  return çıktı;
}

// Mega menüde grup listesinin alt satırı: sayfası olan modül "bölüm"dür, sayfasız modül tek sayfadır.
export function grupOzet(g) {
  const m = g.moduller, b = m.filter((x) => x.sayfalar.length).length, s = m.reduce((t, x) => t + (x.sayfalar.length || 1), 0);
  return (b ? m.length + ' bölüm, ' : '') + s + ' sayfa';
}

// Önizleme kartı için ürünün verdiği veri (README "Mega menü"). Metinler kısaltılır, en çok 4 sayı ve 60 noktalık eğri; geçersiz
// değer atılır, bilinmeyen değer "—". Liste en çok 5 satır; `oran` 0-1 arası çubuk, `url` güvenli adres. iyi: true (yeşil) | false (kırmızı) | yok; renk tek başına anlatmaz, değişim metni yazılır.
const iyiMi = (y) => (y.iyi === true || y.iyi === false ? y.iyi : null);
const nesneler = (l, f, n) => (Array.isArray(l) ? l : []).map((y) => (y && typeof y === 'object' ? f(y) : null)).filter((y) => y && y.ad).slice(0, n);
export function onizlemeCoz(x) {
  x = x && typeof x === 'object' ? x : {};
  const sayilar = nesneler(x.sayilar, (y) => ({ ad: metin(y.ad, 40), deger: metin(y.deger, 24) || '—', degisim: metin(y.degisim, 16), iyi: iyiMi(y) }), 4);
  const egri = (Array.isArray(x.egri) ? x.egri : []).filter((n) => typeof n === 'number' && Number.isFinite(n)).slice(-60);
  const l = x.liste && typeof x.liste === 'object' ? x.liste : {};
  const ogeler = nesneler(l.ogeler, (y) => ({ ad: metin(y.ad, 60), deger: metin(y.deger, 24), url: guvenliUrl(y.url) || '', iyi: iyiMi(y),
    oran: typeof y.oran === 'number' && y.oran >= 0 ? Math.min(y.oran, 1) : null }), 5);
  return { uyari: metin(x.uyari, 120), sayilar, egri: egri.length > 1 ? egri : [], egriAd: metin(x.egriAd, 60), not: metin(x.not, 120),
    liste: ogeler.length ? { baslik: metin(l.baslik, 40) || 'Öne çıkanlar', ogeler } : null };
}

// Eğri: seri, w × h kutusuna ölçeklenmiş SVG yol verisi (üstte 2 px pay). Düz seri ortada yatay çizgidir.
export function egriYol(seri, w = 100, h = 40) {
  if (!seri || seri.length < 2) return '';
  const en = Math.min(...seri), ek = Math.max(...seri), a = ek - en, y = (v) => (a ? h - 2 - ((v - en) / a) * (h - 4) : h / 2);
  return seri.map((v, i) => (i ? 'L' : 'M') + +(i * w / (seri.length - 1)).toFixed(2) + ' ' + +y(v).toFixed(2)).join('');
}

// Boş sorgu: sık sayfalar + eylemler. Dolu: her sözcük ad ve yolda (Türkçe küçük harf).
export function aramaSuz(havuz, sorgu, sikUrller = [], sinir = ARAMA_SINIRI) {
  const q = kucuk(sorgu).trim();
  if (!q) {
    const sik = [];
    sikUrller.forEach((u) => { const x = havuz.find((y) => y.url === u && y.tur === 'Sayfalar'); if (x && !sik.includes(x)) sik.push(x); });
    return sik.slice(0, 8).concat(havuz.filter((x) => x.tur === 'Eylemler')).slice(0, sinir);
  }
  const parca = q.split(/\s+/);
  const bulunan = havuz.filter((x) => { const t = kucuk(x.ad + ' ' + x.yol); return parca.every((p) => t.includes(p)); });
  bulunan.sort((a, b) => (kucuk(b.ad).startsWith(parca[0]) ? 1 : 0) - (kucuk(a.ad).startsWith(parca[0]) ? 1 : 0));
  return bulunan.slice(0, sinir);
}

// Arama kaynağı (README): ≥2 karakter, 150 ms sonra; dönen işlev iptal eder.
export function kaynakAra(kaynaklar, sorgu, kokenler, bitti) {
  const q = String(sorgu || '').trim(), ac = new AbortController(), s = ac.signal;
  if (q.length < 2 || !kaynaklar.length) return null;
  const t = setTimeout(() => kaynaklar.forEach((k) => Promise.resolve().then(() => k.ara(q, s))
    .then((r) => kaynakSonuc(r, k.ad, kokenler)).catch(() => null).then((r) => s.aborted || bitti(k, r))), KAYNAK_GECIKME);
  return () => { clearTimeout(t); ac.abort(); };
}
export const kaynakSonuc = (l, tur, kokenler) => (Array.isArray(l) ? l : []).map((x) => x && {
  tur, ad: metin(x.ad), yol: metin(x.yol), url: guvenliUrl(x.url, kokenler), simge: metin(x.simge || x.ad).charAt(0)
}).filter((x) => x && x.ad && x.url).slice(0, KAYNAK_SINIRI);
// Sorgu varken kaynak sonuçları (müşteri, marka, hesap…) sayfalardan önce gelir (25. tur çizimi, Muhittin 8 Ara 2026: Müşteriler ›
// Markalar › Reklam hesapları › Kampanyalar › Sayfalar › Eylemler). Ok tuşu sırası görünen sırayla aynıdır.
// Sayfa ya da modül adı yazan ("meta", "görev") sayfaya gider: menüde adı ya da yolunun bir parçası ("Marketing › Meta")
// sorguyla başlayan sayfa varsa sayfalar önce kalır. Öteki sorgularda (marka, müşteri, kimlik) kaynaklar önce gelir.
export const kaynakOnceMi = (menu, sorgu) => {
  const q = kucuk(sorgu).trim();
  return !!q && !menu.some((x) => x.tur === 'Sayfalar' && [x.ad, ...String(x.yol || '').split('›')].some((p) => kucuk(p).trim().startsWith(q)));
};
export const aramaBirlestir = (menu, kaynaklar, durum, kaynakOnce = false) => {
  const k = [].concat(...kaynaklar.map((x) => durum.get(x.ad) || []));
  return kaynakOnce ? k.concat(menu) : menu.concat(k);
};
export const kaynakDurumu = (kaynaklar, durum) => kaynaklar.map((k) => (durum.get(k.ad) === 0 ? k.ad + ' aranıyor…'
  : durum.get(k.ad) === null ? k.ad + ' alınamadı' : '')).filter(Boolean).join('. ');

// IdexyaKabuk'a eklenen yöntemler (kabuk.js yükleyince prototipe yazar).
const yontemler = {
  // 30. tur taslağı: üst sekme grubunun üzerine gelince sol menüdeki mega menünün aynısı, yalnız açık sayfalarla.
  sekmeUcan(g, d) {
    const acik = new Set(this.sekmeler.map((s) => s.url));
    // Ana sayfa grubu da soldaki Genel bakış panelinin aynısını açar (Muhittin, 14 Ara 2026).
    const k = this.a.katmanlar.find((x) => x.anahtar === (g.anahtar === 'ana' ? this.ana?.anahtar : g.anahtar));
    if (!k) return;
    const suz = { ...k, gruplar: k.gruplar.map((gr) => ({ ...gr, moduller: gr.moduller.map((m) => ({ ...m, sayfalar: m.sayfalar.filter((s) => acik.has(s.url)) }))
      .filter((m) => acik.has(m.url) || m.sayfalar.length) })).filter((gr) => gr.moduller.length) };
    // Menüde modül olarak geçmeyen açık sayfa (ör. katmanın kendi sayfası) kendi başlığı altında gösterilir; panel boş kalmaz.
    const gorunen = new Set(suz.gruplar.flatMap((gr) => gr.moduller.flatMap((m) => [m.url, ...m.sayfalar.map((x) => x.url)])));
    const disarida = g.sayfalar.filter((s) => !gorunen.has(s.url));
    if (disarida.length) suz.gruplar.unshift({ baslik: 'Açık sayfalar', simge: k.simge, moduller: disarida.map((s) => ({ ad: s.ad.split(' › ').pop(), url: s.url, sayfalar: [] })) });
    if (this._sekmeD === d) return clearTimeout(this._ucanZ);
    // Önce açık olan kapanır (izi ve ölçüsü kalmaz); grup -1: sol menünün hiçbir maddesi bu içerikle karışmaz (16 Ara 2026).
    this.ucanKapat();
    const yedek = this._menu, dugmeler = this.rayDugmeleri;
    this._menu = [suz]; this.rayDugmeleri = [d];
    this.ucanAc(0);
    this._menu = yedek; this.rayDugmeleri = dugmeler; this.ucanGrup = -1; this._sekmeD = d;
    this.ucan.classList.add('ik-ucan-sekme');
    // Sağdaki sekmede panel ekrana sığacak kadar sola kayar (CSS'teki en büyük genişlik 980) ama yan menüyü örtmez.
    this.ucan.style.setProperty('--ucan-sol', Math.max(this.yan.getBoundingClientRect().right / Z() + 8, Math.min(d.getBoundingClientRect().left / Z(), innerWidth / Z() - 1000)) + 'px');
  },
  // Modül simgesini taşır (Muhittin, 27 Ara 2026): sürüklerken üstüne gelinen simgenin yerine geçer; klavyede Shift + sağ/sol ok.
  sekmeTut(e, d) {
    const n = this.sekmeNav, tasi = (x) => {
      if (x?.draggable && x !== d) x[x.offsetLeft > d.offsetLeft ? 'after' : 'before'](d);
      yaz('idx-ust-sira', [...n.children].map((y) => y.dataset.grup));
    };
    this.ucanKapat(); this.sekmePanelKapat();
    if (e.key) tasi(e.key < 'ArrowM' ? d.previousSibling : d.nextSibling);
    else n.ondragover = (ev) => { ev.preventDefault(); tasi(ev.target.closest('.ik-sekme-grup')); };
    d.ondragend = () => (n.ondragover = null);
  },
  // Sıra düzenleme: her satırda yukarı/aşağı düğmeleri ve sürükle-bırak; Kaydet kalıcı yapar, Vazgeç bırakır, Varsayılan kaydı siler.
  siraCiz() {
    const l = this.siraDuzen, ad = new Map(this.a.katmanlar.map((x) => [x.anahtar, x]));
    const tasi = (i, j) => { if (j < 0 || j >= l.length) return; l.splice(j, 0, l.splice(i, 1)[0]); this.yanCiz(); this.yan.querySelectorAll('.ik-sira-satir')[j]?.querySelector(j > i ? '[data-yon=asagi]' : '[data-yon=yukari]')?.focus(); };
    let surukle = -1;
    const satirlar = l.map((a, i) => { const x = ad.get(a); return x ? h('li', {
      class: 'ik-sira-satir', css: { '--t': x.ton }, draggable: 'true',
      ondragstart: (ev) => { surukle = i; ev.dataTransfer.effectAllowed = 'move'; }, ondragover: (ev) => ev.preventDefault(),
      ondrop: (ev) => { ev.preventDefault(); if (surukle >= 0 && surukle !== i) tasi(surukle, i); surukle = -1; }
    }, h('span', { class: 'ik-kok-simge ik-kare' }, svg(SIMGE[x.simge], 18, 1.8)), h('span', { class: 'ik-kok-ad' }, x.ad),
      h('button', { type: 'button', class: 'ik-sira-ok', 'data-yon': 'yukari', disabled: i === 0, 'aria-label': x.ad + ': yukarı taşı', title: 'Yukarı', onclick: () => tasi(i, i - 1) }, svg(['M18 15l-6-6-6 6'], 14, 2)),
      h('button', { type: 'button', class: 'ik-sira-ok', 'data-yon': 'asagi', disabled: i === l.length - 1, 'aria-label': x.ad + ': aşağı taşı', title: 'Aşağı', onclick: () => tasi(i, i + 1) }, svg(['M6 9l6 6 6-6'], 14, 2))) : null; });
    const bitir = (kayit) => { if (kayit !== undefined) yaz('idx-yan-sira', kayit); this.siraDuzen = null; this.yanCiz(); this.yan.querySelector('.ik-sira-dugme')?.focus(); };
    return h('div', { class: 'ik-sira-duzen' },
      h('p', { class: 'ik-soluk ik-kucuk' }, 'Sürükleyin ya da oklarla taşıyın. Sıra yalnız sizin için ve bu tarayıcıda saklanır.'),
      h('ul', { 'aria-label': 'Menü sırası' }, satirlar.filter(Boolean)),
      h('div', { class: 'ik-sira-alt' },
        h('button', { type: 'button', class: 'ik-sira-ikincil', onclick: () => { localStorage.removeItem('idx-yan-sira'); bitir(); } }, 'Varsayılan'),
        h('button', { type: 'button', class: 'ik-sira-ikincil', onclick: () => bitir() }, 'Vazgeç'),
        h('button', { type: 'button', class: 'ik-sira-kaydet', onclick: () => bitir([...l]) }, 'Kaydet')));
  },
  // Sol alttaki hesap düğmesi (13 Ara 2026): ad, rol, Ayarlar ve Çıkış; dışarı tıklayınca ya da Esc ile kapanır.
  hesapMenu(d) {
    let m = this.hesapKap.querySelector('.ik-hesap-menu');
    if (!m) {
      m = h('div', { id: 'ik-hesap-menu', class: 'ik-acilir ik-hesap-menu', hidden: true },
        ...this.hesapOge());
      this.hesapKap.append(m);
    }
    const ac = m.hidden;
    m.hidden = !ac; d.setAttribute('aria-expanded', ac);
    if (!ac) return;
    m.querySelector('a')?.focus();
    const kapat = (ev) => {
      if (ev.type === 'keydown' ? ev.key !== 'Escape' : this.hesapKap.contains(ev.target)) return;
      m.hidden = true; d.setAttribute('aria-expanded', 'false');
      D.removeEventListener('pointerdown', kapat, true); D.removeEventListener('keydown', kapat, true);
      if (ev.type === 'keydown') d.focus();
    };
    D.addEventListener('pointerdown', kapat, true); D.addEventListener('keydown', kapat, true);
  },
  sekmeKonum() {
    if (!this.sekmeAcik) return;
    const d = this.sekmeAcik.getBoundingClientRect(), n = this.sekmeNav.getBoundingClientRect();
    if (d.right <= n.left || d.left >= n.right) return this.sekmePanelKapat();
    const s = this.sekmeSatir.getBoundingClientRect(), p = this.sekmePanel.getBoundingClientRect();
    this.sekmePanel.style.left = Math.max(0, Math.min(d.left - s.left, s.width - p.width)) / Z() + 'px';
  },

  sekmeKaydir() {
    if (!this.sekmeAyar || this.sekmeAyar.sabit || this.sekmeAyar.gizli) return;
    const y = Math.max(0, scrollY), fark = y - this.sekmeY;
    if (y && Math.abs(fark) < 6) return;
    this.sekmeY = y;
    const gizle = fark > 0 && y > this.sekmeSatir.offsetHeight && !this.sekmeSatir.querySelector(':focus-visible');
    if (gizle) this.sekmePanelKapat();
    this.sekmeSatir.classList.toggle('ik-kayarken-gizli', gizle);
  },

  // Asistan kedisini sürükle (Muhittin, 20 Kas 2026): kedi bırakıldığı yere yapışır (idx-asistan-konum, ekran oranı olarak);
  // 5 px'ten az kayma tıklamadır. Dinleyiciler yalnız sürükleme boyunca durur.
  kediTut(e, d) {
    const k = d.getBoundingClientRect(), baş = { x: e.clientX, y: e.clientY, dx: e.clientX - k.left, dy: e.clientY - k.top, w: k.width, h: k.height };
    this._kediSuruk = false;
    try { d.setPointerCapture(e.pointerId); } catch (x) { /* işaretçi bırakılmış */ }
    const tasi = (e) => {
      if (!this._kediSuruk && Math.hypot(e.clientX - baş.x, e.clientY - baş.y) < 5) return;
      this._kediSuruk = true;
      this.asistanKap.classList.add('ik-suruklen');
      const p = kediKonum(e.clientX - baş.dx, e.clientY - baş.dy, baş.w, baş.h, innerWidth, innerHeight);
      this.kediYerlestir({ x: p.x / innerWidth, y: p.y / innerHeight }, true);
    };
    const bitir = (e) => {
      ['pointermove', 'pointerup', 'pointercancel'].forEach((t, i) => d.removeEventListener(t, i ? bitir : tasi));
      this.asistanKap.classList.remove('ik-suruklen');
      if (this._kediSuruk) { yaz('idx-asistan-konum', this._kediKonum); e.preventDefault(); }
    };
    d.addEventListener('pointermove', tasi);
    d.addEventListener('pointerup', bitir);
    d.addEventListener('pointercancel', bitir);
  },
  kaynakBaslat() {
    if (this.kIptal) this.kIptal();
    this.kd.clear();
    this.kIptal = kaynakAra(this.kaynaklar, this.giris.value, this.a.kokenler, (k, r) => { this.kd.set(k.ad, r); this.aramaCiz(1); });
    if (this.kIptal) this.kaynaklar.forEach((k) => this.kd.set(k.ad, 0));
  },
  aramaCiz(sakin) {
    const q = this.giris.value, kd = this.kDurum.textContent = kaynakDurumu(this.kaynaklar, this.kd);
    const sik = this.sekmeler.map((s) => s.url).concat(this.a.katmanlar.map((k) => (k.gruplar[0] && k.gruplar[0].moduller[0] || {}).url));
    const m = aramaSuz(this.havuz, q, sik), once = kaynakOnceMi(m, q), b = this.bulunan = aramaBirlestir(m, this.kaynaklar, this.kd, once);
    this.secim = Math.min(this.secim || 0, Math.max(0, b.length - 1));
    this.sonuc.classList.toggle('ik-ara-sakin', !!sakin);
    const turler = this.kaynaklar.map((k) => k.ad), grup = (once ? [...turler, 'Sayfalar', 'Eylemler'] : ['Sayfalar', 'Eylemler', ...turler]).map((tur) => {
      const s = b.filter((x) => x.tur === tur);
      if (!s.length) return null;
      return [h('div', { class: 'ik-ara-grup', role: 'presentation' }, q.trim() ? tur : tur === 'Sayfalar' ? 'Sık kullanılan sayfalar' : tur),
        s.map((x) => { const i = b.indexOf(x); return h('a', {
          id: 'ik-ara-' + i, role: 'option', tabindex: '-1', href: x.url, 'data-ik-git': '', class: 'ik-liste-oge ik-ara-oge',
          'aria-selected': String(i === this.secim), css: { '--j': i }, onmousedown: (e) => e.preventDefault()
        }, h('span', { class: 'ik-kare ik-ara-simge', css: { '--t': x.renk } }, x.ksimge ? svg(SIMGE[x.ksimge], 16, 1.9) : x.simge), h('span', { class: 'ik-oge-ad' }, x.ad), h('span', { class: 'ik-ara-yol' }, x.yol)); })];
    });
    this.sonuc.replaceChildren(...[grup, b.length || kd ? null : h('div', { class: 'ik-ara-bos' }, '“' + q.trim() + '” için sonuç yok. Sayfa ya da modül adını dene.'), this.kDurum,
      h('div', { class: 'ik-ara-ipucu', 'aria-hidden': 'true' }, h('span', null, '↑ ↓ seç'), h('span', null, 'Enter git'), h('span', null, 'Esc kapat'))].flat(3).filter(Boolean));
    if (b.length) this.giris.setAttribute('aria-activedescendant', 'ik-ara-' + this.secim); else this.giris.removeAttribute('aria-activedescendant');
  },

  // Mega menü: madde adı (bağlantı), altında gruplar sütun sütun, bölümler ve sayfalar. Geniş ve daraltılmış menüde aynı.
  // `odak`: açınca ilk bağlantıya odaklan (klavye).
  ucanAc(ki, odak) {
    clearTimeout(this._ucanZ); clearTimeout(this._acZ);
    if (this.acik) this.kapat(false);
    const k = (this._menu || this.a.katmanlar)[ki], e = this.e, u = this.ucan;
    // Grubu olmayan maddede mega menü yoktur (boş pencere açılmaz).
    if (!k || !k.gruplar.length) return this.ucanKapat();
    if (this._sekmeD) this.ucanKapat();
    this.rayDugmeleri.forEach((x, i) => x.setAttribute('aria-expanded', i === ki));
    if (this.ucanGrup !== ki || u.hidden) {
      this.ucanGrup = ki;
      u.setAttribute('aria-label', k.ad);
      // Zengin mega menü (Muhittin, 25 Kas 2026, 9. tur): maddenin renginde başlık bandı; gruplar renkli simgeli. Üçten çok grup
      // (Marketing) solda liste, seçilen grubun bölümleri yanında; az grupta gruplar sütun sütun. Sağda önizleme kartı.
      const nokta = (m) => (m ? h('span', { class: 'ik-uyari-nokta', title: m, 'aria-label': m, role: 'img' }) : null);
      const gUyari = (g) => nokta(g.moduller.map((m) => [m].concat(m.sayfalar).map((x) => this.uyari[x.url]).find(Boolean)).find(Boolean));
      const ton = (g) => (g && k.gruplar.length > 1 ? GRUP_TON[k.gruplar.indexOf(g) % GRUP_TON.length] : k.ton);
      const kare = (g, boy, kalin) => h('span', { class: 'ik-kare' }, svg(SIMGE[g.simge], boy, kalin));
      const bag = (x, g, ust, sinif, secili, ac, m = x) => {
        // Aynı bölümün öteki sayfaları (önizleme kartının altı): modülün sayfaları, yoksa grubun öteki modülleri.
        const kom = (m.sayfalar.length ? m.sayfalar : g ? g.moduller : []).filter((y) => y.url !== x.url).slice(0, 5);
        const oz = { x, g, kom, ad: x.ad, url: x.url, aciklama: x.aciklama || ac, ust, ton: ton(g), simge: g ? g.simge : k.simge };
        ozler.push(oz);
        return oz.el = h('a', {
          href: x.url, 'data-ik-git': '', class: sinif, css: { '--t': oz.ton }, 'aria-current': secili ? 'page' : null,
          onmouseenter: () => { clearTimeout(this._onzZ); this._onzZ = setTimeout(() => this.onzCiz(oz), 90); }, onfocus: () => this.onzCiz(oz)
        }, h('span', { class: 'ik-oge-ad' }, x.ad), this.rz(x), nokta(this.uyari[x.url]));
      };
      const ozler = [];
      // Açılışta: bulunulan sayfa, yoksa ilk satır (9. tur çizimi).
      const ilkOz = (g) => { const x = k === this.k && (e.sayfa || e.modul); return ozler.find((o) => o.g === g && x && o.x === x) || ozler.find((o) => !g || o.g === g); };
      let n = 1;
      const modul = (m, g) => h('div', { class: 'ik-u-oge', css: { '--u': Math.min(n++, 8) } },
        bag(m, g, g ? g.baslik : k.ad, 'ik-ucan-modul', e.modul === m && !e.sayfa),
        m.sayfalar.length ? h('div', { class: 'ik-ucan-sayfalar' }, m.sayfalar.map((s) => bag(s, g, m.ad, 'ik-ucan-sayfa', e.sayfa === s, m.aciklama, m))) : null);
      const grupBas = (g) => h('div', { class: 'ik-ucan-grup', css: { '--t': ton(g) } }, kare(g, 15), g.baslik, gUyari(g));
      // Mega menü (Muhittin, 20 Kas 2026; "tüm modüller için"): birden çok grup yan yana sütun; tek grupta modüller sayfa
      // sayısına göre dengeli en çok 3 sütuna (sutunBol); 1-2 modüllük madde tek sütun.
      const sütunlar = k.gruplar.length > 1
        ? k.gruplar.map((g) => ({ g, moduller: g.moduller }))
        : sutunBol(k.gruplar.flatMap((g) => g.moduller), 3).map((m) => ({ g: null, moduller: m }));
      const listeli = k.gruplar.length > 3 && !TEL.matches;
      const baş = h('a', { href: k.url, 'data-ik-git': '', class: 'ik-u-oge ik-ucan-bas', css: { '--u': 0 } }, kare(k, 22, 1.7),
        h('span', null, h('b', null, k.ad), k.aciklama ? h('small', null, k.aciklama) : null));
      const kapat = h('button', { type: 'button', class: 'ik-ikon ik-ucan-kapat', 'aria-label': 'Menüyü kapat', title: 'Kapat (Esc)', onclick: () => this.ucanKapat() }, svg(I.x, 15));
      let govde;
      if (listeli) {
        // Bütün gruplar çizilir, seçili olmayan gizlidir (bulunulan sayfa ve rozetler menüde kalır).
        const icler = k.gruplar.map((g) => { n = 1; return h('div', { class: 'ik-ucan-ici ik-ucan-sutun', role: 'group', 'aria-label': g.baslik, hidden: true }, g.moduller.map((m) => modul(m, g))); });
        let acik = null;
        const sec = (g) => {
          if (acik === g) return;
          acik = g;
          k.gruplar.forEach((y, i) => { liste[i].setAttribute('aria-pressed', y === g); icler[i].hidden = y !== g; });
          this.onzCiz(ilkOz(g));
        };
        const liste = k.gruplar.map((g) => h('button', {
          type: 'button', class: 'ik-ucan-gb', css: { '--t': ton(g) }, 'aria-pressed': 'false', onclick: () => sec(g), onfocus: () => sec(g),
          onmouseenter: () => { clearTimeout(this._gZ); this._gZ = setTimeout(() => sec(g), 90); }, onmouseleave: () => clearTimeout(this._gZ)
        }, kare(g, 17), h('span', null, g.baslik, h('small', null, grupOzet(g))), gUyari(g)));
        govde = h('div', { class: 'ik-ucan-liste' }, h('div', { class: 'ik-ucan-gruplar' }, liste), icler);
        this._ilkGrup = () => sec(k.gruplar[e.modul && k === this.k ? e.grup : 0] || k.gruplar[0]);
      } else {
        govde = h('div', { class: 'ik-ucan-sutunlar', css: { '--sutun': sütunlar.length } }, sütunlar.map(({ g, moduller }) => h('div', { class: 'ik-ucan-sutun', role: 'group', 'aria-label': g ? g.baslik : null },
          g ? grupBas(g) : null, moduller.map((m) => modul(m, g || k.gruplar[0])))));
        this._ilkGrup = () => this.onzCiz(ilkOz(k === this.k && k.gruplar[e.grup]));
      }
      this.onz = h('aside', { class: 'ik-onz', 'aria-label': 'Önizleme' });
      u.style.setProperty('--t', k.ton);
      u.replaceChildren(kapat, h('div', { class: 'ik-ucan-ic' }, baş, govde), this.onz);
      this._onzX = null;
      this._ilkGrup();
      u.hidden = false;
      this.rozetTazele(u);
    }
    // Sabit pencere (9. tur çizimi; Muhittin, 25 Kas 2026): menünün sağında, üst çubuğun altında, her maddede AYNI yerde ve aynı
    // boyda (CSS); üzerine gelinen madde değişince yalnız içeriği değişir, taşan içerik pencerenin içinde kayar.
    // Üst kenar sekme satırının gerçek altından ölçülür (görünüme göre yeri ve boyu değişir); satır panelin üstünü örtmez.
    u.style.setProperty('--ucan-ust', Math.max(0, this.ust.getBoundingClientRect().bottom, this.sekmeSatir.getBoundingClientRect().bottom) / Z() + 6 + 'px');
    u.style.setProperty('--ucan-sol', this.yan.getBoundingClientRect().right / Z() + 8 + 'px');
    if (odak) this.ucanOdak();
  },
  // Önizleme kartı (9. tur; F2'deki kart; Muhittin, 25 Kas 2026 "yavan": renkli başlık, büyük ilk sayı, liste, bölümün öteki sayfaları).
  // Ürün onizlemeKaynagi(url) verdiyse uyarı, en çok 4 sayı, eğri ve en çok 5 satırlık liste. Kabuk her adresi bir kez sorar. Telefonda ve dar ekranda kart yoktur (CSS), veri de istenmez.
  onzCiz(x) {
    clearTimeout(this._onzZ);
    if (!this.onz || innerWidth < 1180) return;
    const u = x.url;
    if (this._onzX && this._onzX.el) this._onzX.el.classList.remove('ik-onde');
    this._onzX = x;
    if (x.el) x.el.classList.add('ik-onde');
    if (typeof this.onizlemeKaynagi === 'function' && !this.oz.has(u)) {
      // Sürüm: müşteri değişince (onizlemeSifirla) yoldaki eski yanıt önbelleğe yazılmaz.
      const n = this._oz, koy = (v) => n === this._oz && this.oz.set(u, onizlemeCoz(v));
      this.oz.set(u, null);
      Promise.resolve().then(() => this.onizlemeKaynagi(u)).then(koy, () => koy({}))
        .then(() => { if (this._onzX && this._onzX.url === u && this.ucanGrup != null) this.onzCiz(this._onzX); });
    }
    const v = this.oz.get(u), uy = (v && v.uyari) || this.uyari[u], sab = this.sekmeler.some((t) => t.url === u);
    const yol = v && egriYol(v.egri, 300, 84);
    const eg = yol ? this.onzEgri(yol) : null, [ilk, ...kalan] = (v && v.sayilar) || [];
    const ton = (x2) => (x2 === true ? 'ik-iyi' : x2 === false ? 'ik-kotu' : null);
    const sayi = (y, ana) => h('div', { class: ana ? 'ik-onz-ana' : null }, h('small', null, y.ad),
      h('b', null, y.deger), y.degisim ? h('small', { class: ton(y.iyi) }, y.degisim) : null, ana ? eg : null, ana && eg && v.egriAd ? h('small', null, v.egriAd) : null);
    const git = (url, ...c) => h('a', { href: url, 'data-ik-git': '' }, ...c);
    this.onz.style.setProperty('--t', x.ton);
    this.onz.replaceChildren(...[
      h('header', { class: 'ik-onz-bas' }, h('div', { class: 'ik-onz-ust' }, h('span', { class: 'ik-kare' }, svg(SIMGE[x.simge], 18)), h('span', null, x.ust)),
        h('h2', null, x.ad), x.aciklama ? h('p', null, x.aciklama) : null),
      uy ? h('div', { class: 'ik-onz-uyari', role: 'note' }, uy) : null,
      v === null ? h('div', { class: 'ik-onz-bekle', role: 'status', 'aria-label': 'Özet yükleniyor' }, h('i'), h('i'), h('i')) : null,
      ilk ? h('div', { class: 'ik-onz-sayilar', css: { '--n': Math.min(kalan.length, 3) } }, sayi(ilk, true), kalan.map((y) => sayi(y))) : eg,
      v && v.liste ? h('section', { class: 'ik-onz-liste' }, h('h3', null, v.liste.baslik), h('ul', null, v.liste.ogeler.map((y) => h('li', { class: ton(y.iyi) },
        h('span', null, y.url ? git(y.url, y.ad) : h('span', null, y.ad), h('b', null, y.deger)),
        y.oran === null ? null : h('i', { css: { '--o': y.oran } }))))) : null,
      v && v.not ? h('div', { class: 'ik-soluk' }, v.not) : null,
      x.kom.length ? h('section', { class: 'ik-onz-kom' }, h('h3', null, 'Bu bölümde'), h('div', null, x.kom.map((y) => git(y.url, y.ad)))) : null,
      h('div', { class: 'ik-onz-eylem' },
        h('a', { href: u, 'data-ik-git': '', class: 'ik-dugme ik-dugme-ana' }, 'Aç'),
        h('a', { href: u, target: '_blank', rel: 'noopener', class: 'ik-dugme' }, 'Yeni sekmede'),
        h('button', { type: 'button', class: 'ik-dugme', disabled: sab, onclick: () => this.sabitleSekme(x) }, sab ? 'Sekmede' : 'Sabitle'))
    ].filter(Boolean));
  },
  // Eğri: dolgusu sayfanın renginden aşağı doğru söner.
  onzEgri(yol) {
    const e = (ad, oz, ...c) => { const x = D.createElementNS('http://www.w3.org/2000/svg', ad); Object.entries(oz).forEach((a) => x.setAttribute(...a)); x.append(...c); return x; };
    return e('svg', { viewBox: '0 0 300 84', preserveAspectRatio: 'none', class: 'ik-onz-egri', 'aria-hidden': 'true' },
      e('defs', {}, e('linearGradient', { id: 'ik-onz-g', x1: 0, y1: 0, x2: 0, y2: 1 }, e('stop', { class: 'ik-onz-g1' }), e('stop', { offset: 1, class: 'ik-onz-g2' }))),
      e('path', { d: yol + 'L300 84L0 84Z', fill: 'url(#ik-onz-g)' }), e('path', { d: yol }));
  },
  // Sabitle: sayfa sekme satırına eklenir (sekme listesi kuralları, en çok 16).
  sabitleSekme(x) {
    const genel = this.genelSekme();
    this.gorulen.add(x.url);
    this.sekmeler = sekmeSabit(sekmeEkle(this.sekmeler, { ad: x.ad, url: x.url }, genel, 16, this.gorulen), x.url, genel, this.gorulen);
    yaz('idx-sekme', this.sekmeler); this.sekmeCiz(); this.onzCiz(x);
  }
};
