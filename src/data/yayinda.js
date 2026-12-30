// Yayındaki blog yazıları: tarihi gelmemiş yazı siteye, aramaya ve menüye girmez; adresi de oluşmaz.
// Süzme derleme sırasında yapılır: ileri tarihli yazı, o gün yeni bir derleme alınınca görünür.
// Önizleme: TASLAK_GOSTER=evet npm run build (canlı derlemede kullanılmaz).
import yazilar from './yazilar.json';
import { yayindakiler } from './yayin-tarihi.js';
export default yayindakiler(yazilar, { taslak: process.env.TASLAK_GOSTER === 'evet' });
