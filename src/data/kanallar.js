// Instagram kanalları ve blog konuları. Kanal sayfası (/tr/kanal/<slug>) yalnız "sayfa" alanı dolu ve yayında yazısı olan kanal için oluşur.
// Haftanın akışındaki görseller public/kanal/<slug>/ altındadır; içerik atölyesi üretir (tasarimlar/<kanal>/site-gorsel.mjs).
export const KANALLAR = [
  { slug: 'idexya-bilisim', ad: 'Idexya Bilişim', hesap: '@idexyabilisim', instagram: 'https://www.instagram.com/idexyabilisim/', konu: 'Yapay zekâ',
    sayfa: {
      baslik: 'Yapay zekâ, anlaşılır hâliyle',
      giris: 'Nedir, nasıl kullanılır, neye dikkat edilir? Her hafta tek konu: kısa videolar, kaydedilecek kartlar ve ayrıntılı bir yazı.',
      akis: [
        ['Pazartesi', 'Reels', 'Neden kötü yanıt alıyorsun?', 'reels1'], ['Salı', 'Karusel', 'İyi sorunun 4 parçası', 'karusel1'],
        ['Çarşamba', 'Reels', 'Aynı soru, iki farklı yanıt', 'reels2'], ['Perşembe', 'Karusel', 'Kopyala, kullan: 5 hazır soru', 'karusel2'],
        ['Cuma', 'Reels', 'Yapay zekâ yanlış bilgi verirse', 'reels3'], ['Cumartesi', 'Karusel', 'En sık yapılan 6 hata', 'karusel3'],
        ['Pazar', 'Reels', '4 parçayı 30 saniyede tekrar et', 'reels4']
      ],
      siradaki: ['ChatGPT, Claude, Gemini: Hangisi hangi işte?', 'Yapay zekâyla ders çalışmak', 'Görsel üretmek: Fikirden sonuca'],
      ilke: 'Haberi şirketin kendi duyurusundan alıyor, kaynağı ve tarihini yazıya ekliyoruz. Abartılı vaat ve korku başlığı kullanmıyoruz. Sağlık, hukuk ve para konularında uzmana yönlendiriyoruz.'
    } },
  { slug: 'muhittin-kulcu', ad: 'Muhittin Külcü', hesap: '@muhittinkulcu.tr', instagram: 'https://www.instagram.com/muhittinkulcu.tr/', konu: 'Reklam' },
  { slug: 'good-things', ad: 'Idexya | Good Things', hesap: '@idexya.goodthings', instagram: 'https://www.instagram.com/idexya.goodthings/', konu: 'E-ticaret' },
  { slug: 'hayat-havada', ad: 'Hayat Havada', hesap: '@hayathavada', instagram: 'https://www.instagram.com/hayathavada/', konu: 'Drone' },
  { slug: 'idexya-creative', ad: 'Idexya Creative', hesap: '@idexya.creative', instagram: 'https://www.instagram.com/idexya.creative/', konu: 'Tasarım' }
];
export const kanalYazilari = (k, yazilar) => yazilar.filter((y) => y.kategori === k.konu);
export const sayfaliKanallar = (yazilar) => KANALLAR.filter((k) => k.sayfa && kanalYazilari(k, yazilar).length);
