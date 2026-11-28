// Sayfa tarafı: ortak platform ve dönem seçimi (üst çubuk kapsamı, idexya-ortak arayuz-kabugu.md; Muhittin, 28 Kas 2026).
// Seçim kabuğun `idx-platform` ve `idx-donem` anahtarlarındadır (kabuk-cekirdek.js platformOku/Yaz, donemOku/Yaz); IDOS ve
// Creative aynı anahtarları okur. Üst çubuktaki seçici (ust-secici.js) değiştirince ya da başka sekmede değişince `document`
// üzerinde olay yayılır; süzülen sayfa yeniden çizer. Seçici kabuk paketinde, sayfa betikleri ayrı pakette: ortak durum
// modül değişkeninde değil, depoda ve olayda tutulur (musteri-suzgec.js ile aynı yol).
import { platformOku, platformYaz, donemOku, donemYaz } from '../../idexya-kabuk/kabuk-cekirdek.js';
import { donemHesapla, VARSAYILAN } from '../../data/donem.js';

export const PLATFORM_OLAY = 'idexya-platform:degisti';
export const DONEM_OLAY = 'idexya-donem:degisti';
export const PLATFORM_AD = { '': 'Tümü', meta_ads: 'Meta', google_ads: 'Google Ads' };

export function seciliPlatform() { try { return platformOku(localStorage); } catch (e) { return ''; } }
export function platformSec(p) {
  let v = '';
  try { v = platformYaz(localStorage, p); } catch (e) { v = ''; }
  document.dispatchEvent(new CustomEvent(PLATFORM_OLAY, { detail: { platform: v } }));
  return v;
}
export const platformDegisince = (f) => document.addEventListener(PLATFORM_OLAY, () => f(seciliPlatform()));

// Saklanan dönem kaydı ({ d } ya da { d: 'ozel', d1, d2 }); yoksa son 30 gün.
export function donemKaydi() { try { return donemOku(localStorage) || VARSAYILAN; } catch (e) { return VARSAYILAN; } }
// Hesaplanmış dönem: { k, from, to, ad }.
export const seciliDonem = () => donemHesapla(donemKaydi());
export function donemSec(x) {
  let v = null;
  try { v = donemYaz(localStorage, x); } catch (e) { v = null; }
  document.dispatchEvent(new CustomEvent(DONEM_OLAY, { detail: { donem: v } }));
  return v;
}
export const donemDegisince = (f) => document.addEventListener(DONEM_OLAY, () => f(seciliDonem()));
