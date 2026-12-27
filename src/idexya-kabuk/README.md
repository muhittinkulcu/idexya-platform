# `<idexya-kabuk>`: ortak arayüz kabuğu

Marketing (IDOS), Website ve CRM (Panel) ve Creative'in ortak iskeleti: üst alan (cam), tek sol menü (13 madde), arama
(komut paleti), tema düğmesi, Ayarlar sayfası (`<idexya-ayarlar>`), yan menü (geniş ve daraltılmış), sayfa sekmeleri, zemin ızgarası, asistan
düğmesi ve sayfa hareketleri. Sözleşme: [`../arayuz-kabugu.md`](../arayuz-kabugu.md) (renkler, yerler,
yapım kuralları). Onaylı tasarım: 14 Kas 2026 taslağı.

Çatıdan bağımsızdır (Astro, React, düz HTML), bağımlılığı yoktur, Shadow DOM kullanmaz; bütün sınıflar
`ik-` önekli, bütün depolama anahtarları `idx-` önekli.

**Bu klasör yalnız burada düzenlenir.** Projelerdeki kopya `betik/ortak_esitle.sh` ile gelir; projede elle
değiştirilmez (yapım kuralı 1).

## Dosyalar

| Dosya | Ne | Projeye gider |
|---|---|---|
| `kabuk.js` | Özel öğe (Custom Element), DOM ve olaylar | evet |
| `kabuk-cekirdek.js` | DOM'a dokunmayan saf işlevler: ayar doğrulama, arama havuzu, sekme kuralları, görünüm, ortak müşteri/platform/dönem | evet |
| `kabuk-tembel.js`, `kabuk-tembel.css` | Tembel parça (29 Kas 2026): mega menü, önizleme kartı, arama sonuçları, kedi sürükleme ve bunların saf işlevleri (`sutunBol`, `grupOzet`, `onizlemeCoz`, `egriYol`, `aramaSuz`, `kaynakAra`…). `kabuk.js` ikisini göreli adresle (`import('./kabuk-tembel.js')`, `new URL('./kabuk-tembel.css', import.meta.url)`) boşta ya da ilk kullanımda bir kez yükler; Vite/Astro ayrı parça olarak yayar. Kabuğu klasik betik olarak paketleyen ürün (esbuild `iife`, `import.meta.url` yok; Website/CRM `panel-kabuk.js`) `kabuk-tembel.css`'i `kabuk.css`'in hemen ardından kendisi yükler; JS paketin içine girer | evet |
| `ayarlar.js` | `<idexya-ayarlar>`: ortak Ayarlar sayfasının içeriği (aşağıda "Ayarlar sayfası") | evet |
| `kabuk-tarih.js`, `kabuk-tarih.css` | Ortak tarih seçici (2 Ara 2026, geliştirme standardı §4): IDOS seçicisinin çatıdan bağımsız karşılığı. `tarihSeciciKur(yuva, { durum, degisti, maksimum, kiyas, etkisiz })`; saf işlevler `donemHesapla`, `karsilastirmaDonemi`, `HAZIR`, `MAKSIMUM` | evet |
| `kabuk.css` | İlk boyamadaki stiller (mega menü ve önizleme kartı `kabuk-tembel.css`'te), renk değişkenleri, açık/koyu, hareketler, telefon düzeni | evet |
| `README.md` | Bu belge | evet |
| `katmanlar.json` | Sol menünün 13 maddesi (ad, simge, adres, renk, gruplar, modüller, sayfalar); sol menü ve arama için | evet |
| `kedi.webp` | Asistan düğmesinin kedisi (IDOS maskotu, Ankara kedisi; 200×200). `kabuk.css` göreli adresle (`url(kedi.webp)`) kullanır, ürünün paketleyicisi (Vite, Astro) dosyayı özetli adla yayar | evet |
| `demo.html`, `demo.js`, `demo.css`, `demo-ayar.json` | Yerel deneme sayfası | hayır |
| `test/` | Node birim testleri ve Playwright tarayıcı denemesi | hayır |

## Kullanım

```html
<head>
  <link rel="stylesheet" href="/kabuk/kabuk.css">
  <script type="module" src="/kabuk/kabuk.js"></script>
</head>
<body>
  <script type="application/json" id="idexya-kabuk-ayar">{ ...ayar... }</script>
  <idexya-kabuk>
    <!-- sayfanın kendi içeriği: kabuk bunu sarar (light DOM, slot yok) -->
  </idexya-kabuk>
</body>
```

- Ayar bir veri bloğudur (`type="application/json"`), betik değildir; CSP `script-src` kuralına takılmaz.
  Sunucu bu bloğu yazarken JSON içindeki her `<` karakterini `\u003c` olarak yazmalıdır (JS: `JSON.stringify(x).replace(/</g, '\\u003c')`,
  Python: `json.dumps(x).replace('<', '\\u003c')`). `&lt;` işe yaramaz: `<script>` içinde HTML varlıkları çözülmez,
  `</script>` dizisi bloğu erken kapatır.
- Kabuk, öğenin içindeki düğümleri `.ik-icerik` alanına taşır ve etrafını kurar. İçerik kabuktan önce
  yazılabilir; React gibi çatılar kendi kökünü öğenin içine koyar (`<idexya-kabuk><div id="kok"></div></idexya-kabuk>`).
- Yazı tipi dosyalarını kabuk getirmez. Ürün kendi sunucusundan `@font-face` ile Inter'i verir. Yazı tipi ve
  kalınlık seçimi yoktur (Muhittin, 15 Kas 2026): yazı Inter, kalınlık (24 Kas 2026: `--w-ince` ve `--w-govde` 400,
  `--w-orta` 500, `--w-vurgu` 600; `kabuk.css` `:root`). Inter yüklü değilse sistem yazısı görünür.

### Çok sayfalı ürün: kabuk ilk boyamadan önce (önerilen)

Modül betikleri (`type="module"`) ayrıştırma bittikten sonra çalışır; tarayıcı ilk kareyi (ve sayfa geçişinin yeni
görüntüsünü) çoğu zaman ondan önce çizer, içerik bir kare kabuksuz görünür. `blocking="render"` ve
`<link rel="expect">` bunu önlemez (14 Kas 2026, Chrome 157 ölçümü). Çok sayfalı üründe kabuk, `kabuk.js` ve ürünün
bağlantı kodu birlikte **klasik** tek dosyaya paketlenip (ör. esbuild `format: 'iife'`) `<head>`'de harici betik olarak
yüklenir (`<script src="/…/kabuk.js?v=<özet>">`, satır içi değil; uzun önbellek). Kabuk, `<head>`'de tanımlıysa
ayrıştırıcı öğeyi kapatır kapatmaz (sonraki kardeş eklenince, ilk boyamadan önce) kurulur; `DOMContentLoaded`
beklenmez. Örnek: idexya-platform `tools/panel-kabuk.mjs`. Tek sayfa uygulama (IDOS `web/`) bunu gerektirmez.

### Sayfalar arası geçiş (çapraz belge View Transitions)

`kabuk.css` çok sayfalı üründe aynı kökendeki geçişleri `@view-transition { navigation: auto }` ile açar: yan
menü (`ik-yan`) ve sekme satırı (`ik-sekmeler`) adlandırılmış öğedir ve yerinde kalır (üst alan adlandırılmaz, camı bozulur;
her sayfada aynı olduğundan geçişte fark görünmez), yalnız
içerik alanı (`ik-icerik`) 150 ms çapraz geçişle değişir. "Hareketi azalt" açıksa geçiş yoktur. Tek sayfa uygulamada
etkisi yoktur (belge değişmez). Geçişin düzgün olması için kabuk ilk boyamadan önce kurulmalıdır (yukarıdaki bölüm).

## Ayar şeması

```jsonc
{
  "katman": "marketing",                 // ürünün varsayılan maddesi (adres menüde yoksa açık olan): genel | musteriler | gorevler |
                                         // marketing | crm | web | creative | marketplace | ai | raporlar | ayarlar
  "bayraklar": [],                       // isteğe bağlı: bayraklı maddeleri açar (ör. "marketplace"); verilmeyen bayraklı madde çizilmez
  "katmanlar": [{ "anahtar": "genel", "ad": "Genel bakış", "simge": "ev", "url": "https://os.idexya.com/welcome", "renk": "#2F55D4", "renkKoyu": "#7F9AF2", "gruplar": [] }, {
    "anahtar": "marketing", "ad": "Marketing", "simge": "megafon", // madde simgesi (simge adı, aşağıda)
    "url": "https://marketing.idexya.com/meta", // maddenin adresi (madde satırı ve mega menü başlığı buraya gider)
    "renk": "#2F55D4", "renkKoyu": "#7F9AF2", // açık temada vurgu, koyu temada vurgu (#RRGGBB)
    "ton": "#5B46E0", // maddenin kendi rengi (menü karesi, mega menü bandı, sayfa bandı); isteğe bağlı, beyaz yazıyla en az 4,5:1
    "aciklama": "Kısa açıklama",
    "gruplar": [{
      "baslik": "Reklam", "simge": "megafon", // simge adları aşağıda
      "moduller": [{ "ad": "Meta", "url": "/meta", "rozet": 3, // rozet isteğe bağlı: yeni iş sayısı
                     "aciklama": "Kampanya, reklam seti ve reklamlar", // isteğe bağlı, en çok 200 (mega menünün önizleme kartında)
                     "sayfalar": [{ "ad": "Kampanyalar", "url": "/meta/kampanyalar", "rozet": 0, "aciklama": "" }] }]
    }]
  }],
  "etkin": { "modulUrl": "/meta", "sayfaUrl": "/meta/kampanyalar", "ad": "" }, // ad isteğe bağlı (menüde olmayan sayfa için)
  "kullanici": { "ad": "Muhittin", "rol": "süper admin", "eposta": "..." }, // eposta isteğe bağlı; Ayarlar > Hesap'ta görünür
  "durum": { "baglanti": true, "esitleme": "2026-11-14T10:39:00+03:00" }, // baglanti: true | false | "uyari" | null (bilinmiyor)
  // Uyarı (bağlı ama sorun var): { "baglanti": "uyari", "metin": "3 kaynak eşitlenemiyor", "esitleme": "...", "url": "/data" }
  // metin kapsülde görünür (en çok 80 karakter; boşsa "Eşitlemede sorun var"), nokta sarı; url verilirse kapsül oraya gider
  // (idexya-kabuk:git). url her durumda kullanılabilir; eski değerler (true, false, null) değişmeden çalışır. durumYap() aynı alanları alır.
  "asistan": { "etiket": "IDOST’a sor" },  // isteğe bağlı; yoksa düğme çizilmez. Görsel kabuğun kedisidir (kedi.webp), ürün vermez
  "eylemler": [{ "ad": "Yeni öneri oluştur", "url": "/oneriler?yeni=1", "katman": "marketing" }], // isteğe bağlı, aramada çıkar
  "bildirimUrl": "/notifications",
  "cikisUrl": "/cdn-cgi/access/logout",
  "ayarlarUrl": "/settings",            // Ayarlar sayfası; yoksa yan menüde ve profil menüsünde Ayarlar bağlantısı çizilmez
  "ayarBaglantilari": [{ "ad": "Profil", "url": "/profile", "aciklama": "Kişisel bilgiler" }] // isteğe bağlı, en çok 20
}
```

- **Tek gezinme** (talimat 4.2): "katman" sol menünün bir maddesidir. Sol menüde bütün maddeler alt alta durur; **açık madde**
  adresten bulunur (`etkinKatman`: önce sayfa, sonra modül, sonra maddenin kendi adresi; hiçbiri değilse `katman`). Madde
  satırı maddenin adresine bağlantıdır; üzerine gelince mega menü açılır (aşağıda "Mega menü"). Aynı adres iki maddede olmaz (`test/katmanlar.test.mjs`).
- Üst alanda modül sekmesi **yoktur**; mega menü sol menüden açılır. Logo (X + "IDOS") Genel bakış maddesine (ana ekran) gider.
- Genel bakış maddesi, ilk sekme ve logo karşılama ekranına (küreli Modüller) gider: `https://os.idexya.com/welcome` (25 Kas 2026; eski `/marketing/welcome` yönlendiricide 301).
  os.idexya.com kökü açılınca operasyon merkezine geçilir (Muhittin, 24 ve 25 Kas 2026); Genel bakış grubunun ilk modülü
  "Operasyon merkezi" `https://os.idexya.com/dashboard`. Tek adresin
  kendi ekranları (`os.idexya.com/<yol>`) yalnız Genel bakış maddesinde olur; öteki adresler ürün kökenlerindedir.
- **Bayrak**: `bayrak` alanı olan madde (Marketplace: verisi yok) ürün `bayraklar` listesinde açmadıkça sessizce atılır;
  açılsa da adresi yoksa çizilmez (çalışmayan ekran gösterilmez).
- Madde listesi boşsa yan menü ve sekme satırı çizilmez.
- **Rozet** (Muhittin, 14 Kas 2026): modül ve sayfada isteğe bağlı `rozet` (sayı). Gezginde ve daraltılmış
  paneldeki modül satırında turuncu küçük sayı olarak görünür; sol menüdeki madde satırında ve daraltılmış raydaki simgede
  içindekilerin toplamı görünür (`katmanRozeti`). 0 ya da yoksa görünmez. Bağlantının
  erişilebilir adına "N yeni" eklenir. 99'dan büyükse "99+". Sonradan `rozetYap(url, sayi)` ile güncellenir.
- **Madde simgesi**: her maddenin `simge` alanı (simge adı) `katmanlar.json`'da verilir; kabuk sol menü satırında, daraltılmış
  rayda, uçan panelin başlığında ve ⌘K aramasında o maddenin sayfa satırlarında çizer. Eksik ya da bilinmeyen ad anahtarın
  varsayılanına döner (`KATMAN_SIMGE`). SVG yolu kabul edilmez (yalnız ad; dışarıdan çizim verisi alınmaz).
- **Kediyi gizleme** (26 Kas 2026): × kediyi sağ kenardaki IDOST sekmesine indirir, sekmeye basınca döner (`idx-kedi-gizli`).
- **Asistan kedisi** (Muhittin, 15 Kas 2026: "ben kediyi sevmiştim"): asistan düğmesinin görseli kabuğun parçasıdır
  (`kedi.webp`, eşitlemeyle gelir); üç üründe aynıdır. Ayardaki `asistan.gorsel` yok sayılır. Düğme yalnız ürün `asistan`
  verdiğinde (asistan paneli olan üründe) çizilir.
- **Kararlar** (Muhittin, 14 Kas 2026): modül başına simge yoktur, grup simgesi yeter. Adresi olmayan ("Yakında")
  modül ve sayfa gösterilmez; doğrulama onları atar.
- **Yetki kabukta değildir.** Kullanıcının görmemesi gereken modül sunucu tarafından ayara hiç konmaz.
- Doğrulama (`ayarDogrula`): adres yalnız http(s) olabilir ve sayfanın kendi kökenine (göreli adres) ya da
  ayardaki bir katman `url`'sinin kökenine gitmelidir; başka dış adres atılır. Ters bölü (`\`), boşluk, denetim
  karakteri, `javascript:`, `data:` ve `//` ile başlayanlar atılır. Renk `#RRGGBB` değilse varsayılana döner.
  Geçersiz parça atılır, neden konsola tek bir uyarı olarak yazılır, kabuk yine çizilir.
- Esitleme metni ISO saat (`...T10:39`) ya da `14.11.2026 10.39` olabilir; kapsülde `Eşitleme 10.39`, yoksa
  `Eşitleme —` görünür (bilinmeyen değer 0 değil "—").

Simge adları (grup ve katman): `ev`, `izgara`, `megafon`, `grafik`, `yildiz`, `belge`, `gelen`, `kisiler`, `dunya`, `esitle`,
`takvim`, `gorsel`, `palet`, `ayrac`, `onay`, `huni`, `magaza`, `ayar`. Grupta bilinmeyen ad `izgara` olur.

**Üst alan** (talimat 4.2, "A, cam"): yarı saydam buzlu cam, temaya uyan (açıkta `rgba(255,255,255,.85)`, koyuda
`rgba(21,32,43,.66)`; bulanıklık `.ik-ust::before` üzerinde). İçerik soldan sağa: IDOS kimliği, **ürün yuvası** (`ustYuva`;
aktif müşteri seçimi ve tarih aralığı gibi ürünün denetimleri), arama, veri eşitleme durumu (1280 px altında yalnız saat),
sabitleme, bildirimler, tema, kullanıcı menüsü. Logo Idexya'nın siyah X'idir (`#111111`; koyu temada
arkasında beyaz kutu, 24 Ara 2026). Turuncu yalnız ana eylem düğmesinde (`--ik-eylem` `#B84406`, beyaz yazıyla en az 4,5:1) ve karar bekleyen
işte; açık maddenin 3 px çizgisi vurgu rengindedir (24 Kas 2026). `.ik-ust` adlandırılmış görünüm geçişi almaz
(`view-transition-name` öğeyi "backdrop root" yapar, cam arkadaki sayfayı göremez). Açılır menüler (arama sonuçları, profil)
koyu cam olarak kalır. Telefonda arama ikinci, ürün yuvası üçüncü satırdadır.

**Mega menü** (Muhittin, 22 Kas 2026: "Sidebar hover durumunda megamenü gibi açılsın; en üstte katman adı, alttaki sütunlarda
modüller ve alt sayfalar"; 25 Kas 2026, 9. tur: "başlıklar renkli, aralıklar ferah, en sonda önizleme"). Geniş ve
daraltılmış menüde aynıdır: madde satırının (daraltılmışta simgenin) üzerine gelince ya da klavye odağında açılır.

- **Yer ve boy sabittir** (9. tur çizimi; Muhittin, 25 Kas 2026): menünün sağında, sekme satırının 6 px altında (satırın gerçek alt kenarından
  ölçülür; 16 Ara 2026), en çok 1240 × 720 px (dar ekranda 20 px pay). Üzerine gelinen madde değişince pencere yerinde kalır, yalnız içeriği değişir; taşan içerik içinde kayar.
- **Kapanma:** fare ayrılınca 260 ms sonra, Esc'te ve dışarı basınca; üst sekmeden açılan panel de aynı kurala uyar. Yalnız klavye
  odağı paneli açık tutar (16 Ara 2026). Sekmeden açılan panel yan menüyü örtmez; 860 px ve altında onun yerine küçük liste açılır.
- **Seçili satır:** açılışta bulunulan sayfa, yoksa ilk satır; önizleme kartındaki sayfanın satırı vurgulu kalır. Madde fareyle 90 ms
  sonra değişir: pencereye giderken üstünden geçilen madde içeriği değiştirmez.
- **İçerik:** en üstte maddenin renginde bant: simge, ad ve açıklama (maddenin adresine bağlantı). Altında gruplar sütun sütun
  (renkli simgeli başlık › modüller › sayfaları); tek gruplu madde modülleri en çok 3 sütuna böler (`sutunBol`). Üçten çok gruplu
  maddede (Marketing) gruplar solda liste (`grupOzet` alt satırıyla), üzerine gelinen ya da odaklanan grubun bölümleri yanında.
- **Renk:** maddenin `ton`u, gruplarda sırayla `GRUP_TON`; öğe rengini `--t` ile taşır, açık zemin ve yazı rengi ondan türer.
- **Önizleme kartı** (pencerenin sağında; 1180 px altında ve telefonda yok): üzerinde 90 ms durulan ya da odaklanan sayfanın adı,
  `aciklama`sı (sayfanın renginde başlıkta), ürünün verdiği uyarı, büyük ilk sayı ve eğrisi, en çok 3 küçük sayı, en çok 5 satırlık
  liste ve bölümün öteki sayfaları ("Bu bölümde"; menüden, veri olmasa da çizilir); altta **Aç**, **Yeni sekmede**, **Sabitle**
  (sayfayı sekmeye ekler). Muhittin, 25 Kas 2026: "önizlemeler biraz yavan gibi".
  Veri isteğe bağlıdır: ürün `kabuk.onizlemeKaynagi = async (url) => ({ uyari, sayilar: [{ ad, deger, degisim, iyi }], egri, egriAd, not, liste: { baslik, ogeler: [{ ad, deger, oran, iyi, url }] } })`
  verir; kabuk her adresi bir kez sorar, bilinmeyen değer "—". **Müşteri ayrımı:** veri sunucuda seçili müşteriye süzülür; müşteri
  ya da dönem değişince ürün `onizlemeSifirla()` çağırır (başka sekmede `idx-musteri` `storage` olayıyla kendiliğinden).
- **Kaynak uyarısı:** ürün `uyariYap(url, metin)` ile verir; grup başlığında ve modül satırında kırmızı nokta, metin ipucunda
  ve erişilebilir adda (renk tek başına anlatmaz). Uyarı **ajans geneli** olmalıdır (ör. eşitleme özeti): kabuk müşteri
  değişince uyarıları silmez; müşteriye özel metin verilmez (müşteri ayrımı).
- **Tık:** madde satırı maddenin sayfasına, menüdeki satır sayfasına gider ve menüyü kapatır. Dokunmatikte ve telefonda
  maddeye ilk dokunuş menüyü açar, ikincisi sayfaya gider.
- **Kapanma:** fare menüden ve satırdan ayrılınca 260 ms sonra; satırdan menüye geçerken kapanmaz. Esc ve × kapatır, odak
  maddeye döner. Klavye: sol menüde ↑ ↓ maddeler arasında (odak menüyü o maddeye geçirir), → menüye girer, Tab menüde ilerler.
- Telefonda tam ekrandır, sütunlar alt alta. "Hareketleri azalt"ta açılış hareketi yoktur. Menünün durumu saklanmaz.

```js
kabuk.uyariYap('https://marketing.idexya.com/search-console', 'Eşitleme başarısız · son veri 18 Kas'); // boş metin kaldırır
```

## Sol menü listesi (`katmanlar.json`)

Üç ürün aynı listeyi kullanır: sol menü her üründe aynıdır. Dosya `{ "surum": 2, "katmanlar": [...] }` biçimindedir;
`katmanlar` ayar şemasındaki madde nesneleridir (adresler mutlak `https://`, sayfalar bulundukları uygulamanın kökeninde).
Hangi maddenin hangi üründen geldiğini `test/katmanlar.test.mjs` "eşleme" testi tutar. Her ürün ayarını yazarken:

1. `katmanlar.json` içindeki listeyi alır;
2. **kendi kökenindeki adresleri** göreli adrese (temel yol dahil) çevirir ve **yetkiye göre süzer** (kendi menüsünde olmayan
   ya da oturumun göremeyeceği sayfa atılır; yalnız ona özel sayfaları kendisi ekler, ör. IDOS süper admin sayfaları);
3. sonucu `katmanlar` alanına koyar.

Kabuk yetki kararı vermez: süzülmeden verilen liste olduğu gibi çizilir.

Liste elle güncellenir; kaynaklar: Marketing `idexya-agency-os/web/src/lib/moduller.ts` (`yok` ve `süperAdmin` öğeleri
konmaz), Website ve CRM `idexya-platform/src/data/panel-menu.js` (adressiz "Yakında" öğeleri konmaz), Creative
`idexya-creative-os/web/src/lib/rotalar.ts` (hesap sahibine özel "Doğrula" sayfası konmaz). Her ürünün testi bu listeyi kendi
menüsüyle karşılaştırır. `test/katmanlar.test.mjs` sırayı, bayrağı, adres tekliğini ve eşlemeyi denetler.

## Olaylar ve yöntemler

| Olay (öğeden kabarcıklanır) | Ne zaman | `detail` |
|---|---|---|
| `idexya-kabuk:kur` | Kurulumdan hemen önce, ayar okunmadan | `{}` — ürün ayar bloğunu son kez değiştirebilir (ör. etkin adres, oturumdaki kullanıcı) |
| `idexya-kabuk:hazir` | Kabuk kuruldu | `{ ayar }` (doğrulanmış) |
| `idexya-kabuk:git` | Kabuktaki bir bağlantıya tıklandı ya da aramada Enter | `{ url }` — **iptal edilebilir** |
| `idexya-kabuk:asistan` | Asistan düğmesine tıklandı | `{}` — paneli ürün açar |
| `idexya-kabuk:gorunum` | Tema, zaman sınırları ya da "hareketleri azalt" değişti (bu sekmede ya da başka sekmede) | `{ tema, zamanAcik, zamanKoyu, azHareket }` |

Tek sayfa uygulama (IDOS `web/`) `idexya-kabuk:git` olayını `preventDefault()` ile durdurur, kendi
yönlendiricisiyle gider, sonra kabuğa haber verir:

```js
const kabuk = document.querySelector('idexya-kabuk');
kabuk.addEventListener('idexya-kabuk:git', (e) => { e.preventDefault(); router.navigate(e.detail.url); });
router.onChange((yol) => { kabuk.etkinYap({ sayfaUrl: yol }); /* içerik çizildikten sonra: */ kabuk.sahneOynat(); });
```

Olay iptal edilmezse kabuk normal bağlantı gibi gider (çok sayfalı Panel bunu kullanır). Ctrl, ⌘, Shift ve
orta tık tarayıcıya bırakılır (yeni sekme).

| Yöntem / alan | Ne yapar |
|---|---|
| `etkinYap({ modulUrl, sayfaUrl, ad })` | Etkin sayfayı değiştirir: sol menüde açık madde, mega menüde bulunulan sayfa, sekme ekleme, sahne hareketi |
| `sahneOynat(kok?)` | `[data-ik-sahne]` hareketlerini ve sayaçları yeniden oynatır |
| `durumYap({ baglanti, esitleme })` | Durum kapsülünü günceller |
| `rozetYap(url, sayi)` | Modül ya da sayfa rozetini günceller (0 gizler) |
| `uyariYap(url, metin)` | Menü adresine kaynak uyarısı koyar (mega menüde grupta ve modülde nokta, önizlemede bant); boş metin kaldırır |
| `onizlemeKaynagi`, `onizlemeSifirla()` | Önizleme kartının verisi ve önbelleğini boşaltma (yukarıda "Mega menü") |
| `kullaniciYap({ ad, rol, eposta })` | Profil düğmesini günceller (oturum bilgisi sonradan gelirse) |
| `kapat()` | Açık açılırı (arama, profil) kapatır |
| `ustYuva` | Üst alandaki ürün yuvası (öğe): ürün aktif müşteri ve platform gibi denetimlerini içine koyar (React: `createPortal`); kabuğun genel öğe kuralları yuvaya karışmaz |
| `ustYuvaSag` | Aramanın sağındaki ürün yuvası (20 Kas 2026): tarih aralığı ve karşılaştırma buraya konur; sıra: müşteri, platform, arama (ortada, en çok 400 px), tarih |
| `gorunumYap({ tema?, zamanAcik?, zamanKoyu?, azHareket? })` | Görünümü değiştirir, kaydeder, uygular, `idexya-kabuk:gorunum` yayar |
| `gorunum` | Geçerli görünüm `{ tema, zamanAcik, zamanKoyu, azHareket }` (kopya) |
| `sabitle(acik)`, `darYap(dar)` | Üst çubuğu sabitler; yan menüyü daraltır (ikisi de kaydedilir) |
| `aramaKaynagiEkle({ ad, ara })` | ⌘K aramasına ürünün kendi sonuçlarını ekler (aşağıda "Arama kaynağı"); kaldıran işlevi döndürür |
| `konum` | `{ katman, grup, ad }` — açık maddenin adı, grup ve sayfa adı (konum yolu ve başlık için) |

## Arama kaynağı (`aramaKaynagiEkle`)

Menü sonuçlarının yanında ürünün kendi verisi de aranabilir (ilk kullanım: Marketing müşterileri; Muhittin, 14 Kas 2026).

```js
const kaldir = kabuk.aramaKaynagiEkle({
  ad: 'Müşteriler',                                  // grup başlığı; "Sayfalar" ve "Eylemler" kullanılmaz
  ara: async (sorgu, sinyal) => {                    // sinyal: AbortSignal, fetch'e verilir
    const liste = await (await fetch('/api/...', { signal: sinyal })).json();
    return liste.map((x) => ({ ad: x.ad, url: '/clients/' + x.id }));  // { ad, url, yol?, simge? }
  }
});
// React: useEffect(() => kabuk.aramaKaynagiEkle({...}), []);  (dönen işlev temizlikte kaynağı kaldırır)
```

- Kabuk kaynağı yalnız sorgu **en az 2 karakter** iken, yazma durduktan **150 ms** sonra çağırır. Yeni tuş, Esc ya da
  aramanın kapanması önceki isteği `AbortController` ile iptal eder; iptal edilen isteğin yanıtı çizilmez.
- Sorgu varken kaynak sonuçları menü sonuçlarının **üstünde** (25. tur, 8 Ara 2026: müşteriler ve hesaplar önce, sayfalar ve
  eylemler sonra). İstisna: bir sayfanın adı ya da yolunun bir parçası sorguyla başlıyorsa ("meta") sayfalar önce kalır ve Enter o sayfaya gider. Boş sorguda yalnız sık sayfalar ve eylemler görünür. Her kaynak kendi adıyla kendi grubunda, kaynakların
  eklenme sırasıyla, kaynağın verdiği sırayla, **en çok 8** satır.
  Klavye (↑ ↓ Enter) menü ve kaynak sonuçlarını tek liste olarak gezer; tıklama ve Enter `idexya-kabuk:git` olayını yayar.
- Her sonuç doğrulanır: `ad` ve `yol` metindir (textContent, 120 karakter), `url` `guvenliUrl`'den geçer (aynı köken ya da
  katman kökenleri); adı ya da geçerli adresi olmayan satır atılır. `simge` verilmezse adın ilk harfi.
- Durum sessizdir: yüklenirken ve hata olunca sonuç listesinin altında küçük bir satır ("Müşteriler aranıyor…",
  "Müşteriler alınamadı"); satır `role="status"` (aria-live) olduğundan ekran okuyucu duyurur. Kaynak ararken
  "sonuç yok" yazılmaz.
- Aynı adla ikinci kez eklenen kaynak öncekinin yerini alır; "Sayfalar" ve "Eylemler" adları reddedilir. Kaldırma süren isteği iptal eder.
- **Yetki ve kişisel veri ürünündür:** `ara` yalnız oturumdaki kullanıcının görebileceği kayıtları döndürür (sunucu
  süzgeci); sonuçta yalnız gereken ad bulunur (müşteri adı gibi), kişi adı, e-posta ya da telefon konmaz.

## Tema ve Ayarlar sayfası

Muhittin, 15 Kas 2026: "Ayarlara basınca bu pencere gelmesin. Ayarlar sayfası ayrı ve kapsamlı olsun, font vs seçimi
olmasın, tema değiştirici 4'lü olsun: açık, koyu, sistem, zaman; açılır pencere gelmesin."

- **Tema** dört seçenektir: `acik`, `koyu`, `sistem` (cihazın açık/koyu ayarı), `zaman` (gündüz açık, gece koyu;
  varsayılan 07.00–19.00 açık, saatler Ayarlar sayfasından değişir, aralık gece yarısını aşabilir). Zaman seçiliyken kabuk
  sonraki sınırda (en geç dakikada bir) ve sekme yeniden görünür olunca temayı yeniden hesaplar.
- **Üst çubuktaki tema düğmesi açılır pencere açmaz**: her tıklamada açık → koyu → sistem → zaman → açık sırasıyla geçer;
  simge seçimi gösterir (güneş, ay, ekran, saat), `aria-label` ve `title` "Tema: Koyu (değiştirmek için tıkla)".
- **Yan menünün altındaki "Ayarlar"** ve profil menüsündeki "Ayarlar" gerçek bağlantıdır (`ayarlarUrl`); diğer menü
  bağlantıları gibi `idexya-kabuk:git` yayar, etkin sayfa `ayarlarUrl` ise `aria-current="page"` ve vurgu alır, sekme adı
  "Ayarlar" olur, ⌘K aramasında "Ayarlar" sayfası çıkar. `ayarlarUrl` yoksa bağlantı çizilmez. os.idexya.com'da öneke çevrilir.
- **Eski kayıt göçü**: `idx-gorunum` içindeki `tema: "oto"` → `sistem`; `kalinlik` ve `yazi` okunur, atılır (kayıt yeni
  biçimle yeniden yazılır). Hata vermez.
- **Hareketleri azalt**: `azHareket: true` iken `<html data-hareket="az">`; kabuk ve içerik alanındaki bütün CSS hareketi,
  sayaç ve sayfa geçişi kapanır (cihazın "hareketi azalt" ayarına ek).

`ayarlar.js` ürünün Ayarlar sayfasında yüklenir ve içerik alanına `<idexya-ayarlar></idexya-ayarlar>` konur. Sayfa başlığını
ürün çizer (ör. `ik-sayfa-bas`); bileşen yalnız bölümleri çizer. Ayarı içinde bulunduğu `<idexya-kabuk>` öğesinin doğrulanmış
ayarından okur. Bölümler (yalnız gerçekten çalışan ayarlar; karşılığı olmayan alan uydurulmaz):

| Bölüm | Ne |
|---|---|
| Görünüm | Dört tema (radyo grubu, kart); Zaman seçiliyse "Açık tema başlar" ve "Koyu tema başlar" saatleri (aynı saat reddedilir) |
| Görünüm ve ölçek | Hazır düzen (Meta gibi, Daha çok veri, Daha rahat), ölçek %85–120, tablo yazısı, satır yüksekliği, kuruş, satır altı açıklaması, çizgi, gölge, bölüm simgeleri; örnek satırlı önizleme, varsayılana dön (25 Kas 2026) |
| Arayüz | Üst çubuğu sabitle (`idx-ust-sabit`), yan menüyü daraltılmış göster (`idx-yan-dar`), hareketleri azalt |
| Bölge | Tarayıcının saat dilimi ve tarih, saat, sayı, tutar, oran örnekleri (salt gösterim) |
| Hesap | `kullanici` (ad, e-posta, rol) salt okuma; "Oturumu kapat" `cikisUrl`'ye (yoksa os.idexya.com'da `/cdn-cgi/access/logout`) |
| Klavye kısayolları | Kabukta gerçekten olanlar: ⌘K / Ctrl K, ↑ ↓, Enter, Esc, → |
| Modül ayarları | `ayarBaglantilari` (ürünün kendi ayar ve yönetim sayfaları; yetki süzgeci üründe). Liste boşsa bölüm çizilmez |

Bağlantılar `idexya-kabuk:git` yayar (tek sayfa uygulama kendi yönlendiricisiyle gider). "Oturumu kapat" profil menüsündeki
çıkışla aynı `idx-` kayıtlarını siler.

## Açık sayfalar

Sekme çubuğu açık sayfaları modül renkleriyle gruplar. Modül adının yanında açık sayfa sayısı görünür.
Fareyle üzerine gelince veya dokunmatikte basınca liste açılır. Klavyede Enter veya aşağı ok listeye girer,
Esc düğmeye döner. «Yeni sayfa» modüldeki açık olmayan menü adreslerini gösterir. «Tümünü kapat» bu modülün
sayfalarını kapatır. Açık sayfa kapatılırsa kabuk komşu sayfaya, etkin modül kapatılırsa Genel bakışa gider.

İğne düğmesi varsayılan sabit görünümle kaydırınca gizlenen görünüm arasında geçer. Yanındaki ok çubuğu
kapatır ve yeniden açar. Genel bakış ilk sırada kalır.

## Sayfa parçaları ve hareketler

Kabuk sayfa içeriğine dokunmaz; ama sözleşmedeki ortak parçaların sınıfları `kabuk.css` içindedir, ürün
bunları kullanır (bkz. `demo.html`):

`ik-baslik-bandi` (kompakt sayfa başlığı), `ik-baslik-kimlik` (simge ve metin), `ik-baslik-metin` (başlık ve açıklama),
`ik-baslik-eylem` (eylemler), `ik-sayfa-bas` (konum + başlık + eylemler), `ik-konum`, `ik-eylemler`, `ik-dugme`, `ik-dugme-ana`,
`ik-suzgec`, `ik-suzgec-not`, `ik-sayfa` (içerik alanı), `ik-ozet`, `ik-kartlar`, `ik-kart`, `ik-kart-bas`,
`ik-kart-arac`, `ik-kart-deger`, `ik-kart-alt`, `ik-kart-son`, `ik-egri` (+ `ik-cizgi-ciz`, `ik-alan-dol`,
`ik-uc-nokta`), `ik-tablo-kart`, `ik-tablo-bas`, `ik-kaydir`, `ik-tablo`, `ik-sayi`, `ik-durum[data-tur=ok|uyari|hata|bilgi]`.

Hareket işaretleri: `[data-ik-sahne]` kapsayıcı; içinde `[data-ik-baslik]` soldan kayar, `[data-ik-oge]`
sırayla süzülür, `[data-ik-satir]` tablo satırı akar, `[data-ik-sayac]` metindeki ilk sayı sıfırdan sayar
(bir kez, `requestAnimationFrame` biter). Uyarı ve hata etiketinin noktası yavaşça atar.
"Hareketi azalt" açıksa bütün hareket kapanır, sayaçlar hemen son değeri gösterir.

**Yalnız oturumdaki ilk açılışta** (Muhittin, 14 Kas 2026): kabuk `sessionStorage` `idx-acildi` işaretine bakar. Sekmede
daha önce bir kabuklu sayfa açıldıysa sayfa yüklenirken giriş hareketleri (sahne, sayaç, yan menüdeki alt sayfa listesinin
açılışı) oynamaz, kabuk ve içerik hemen son hâliyle çizilir. Sonraki `etkinYap` çağrısından (uygulama içi gezinme) itibaren
hareketler yine oynar.

Renk değişkenleri (`:root` ve `html[data-tema=koyu]`): `--ik-zemin`, `--ik-yuzey`, `--ik-gomuk`,
`--ik-cizgi`, `--ik-metin`, `--ik-ikincil`, `--ik-eylem`, `--ik-eylem-yazi`, üst alan `--ik-cu-*`; madde vurgusu `--ik-vurgu`,
`--ik-vurgu-yazi`, `--ik-yumusak`. Yazı: `--ik-yazi` (aile), `--w-ince`, `--w-govde`, `--w-orta`,
`--w-vurgu`. Bileşenlerde sabit kalınlık sayısı yazılmaz.

## Tarayıcıda saklananlar (`localStorage`, `sessionStorage`)

**Kural:** sekme adına ya da adresine ve menü adına müşteri ya da kişi adı konmaz (sekme adı menüdeki
sayfa adından gelir; müşteri kartı gibi sayfalarda `etkin.ad` genel tutulur, ör. "Müşteri kartı"). Saklanan
sekme yalnız aynı kökende ve menüde ya da bu oturumda açılmış bir adresse geri yüklenir. Profil menüsündeki
"Çıkış yap" `idx-sekme*`, `idx-musteri` ve eski ağacın kalıntısı `idx-yan-kapali-*`, `idx-yan-acik`, `idx-yan-modul` anahtarlarını ve `sessionStorage` içindeki bütün `idx-*`
anahtarlarını (kabuğun ve ürünün oturum kayıtları) siler.

| Anahtar | İçerik |
|---|---|
| `idx-gorunum` | `{ tema: acik\|koyu\|sistem\|zaman, zamanAcik: 420, zamanKoyu: 1140, azHareket: false }` (zaman: gün içindeki dakika) |
| `idx-olcek` | `{ o: 85–120, yazi: 12–16, satir: 34\|38\|46\|54, kurus, alt, golge, cizgi, simge }`; varsayılan Meta ölçeği (100, 14, 46). Kabuk `<html>` üzerinde `zoom`, `--ik-olcek`, `--ik-tablo-yazi`, `--ik-tablo-satir` ve `data-ik-olcek` (açık anahtarlar) yazar. Ürün tablosu bu değişkenleri okur; ekran yüksekliği `calc(100dvh / var(--ik-olcek,1))`, ekran ölçüsünden stil yazan kod ölçeğe böler |
| `idx-sekme` | Açık sekmeler `[{ ad, url, sabit? }]`, ilk sekme ana ekran; adı bilinmeyen adres saklanmaz. 16 sayfada en eski sabit olmayan sayfa düşer. |
| `idx-sekme-gorunum` | Sekme çubuğu tercihleri `{ sabit: true, gizli: false }` |
| `idx-ust-sira` | Üst çubuktaki modül simgelerinin kişisel sırası `[anahtar]` (27 Ara 2026): simge sürüklenir ya da odaktayken Shift + sağ/sol ok ile taşınır; Ana sayfa hep ilk. Çıkışta silinmez. |
| `idx-yan-dar` | Yan menü daraltılmış mı |
| `idx-ust-sabit` | Üst çubuk sabit mi |
| `idx-musteri` | Ortak aktif müşteri: IDOS `client_id` (düz metin, ad değil). Üç modül aynı seçimi okur ve yazar; `kabuk-cekirdek.js` `musteriOku(localStorage)` / `musteriYaz(localStorage, id)`. Başka sekmedeki değişiklik `storage` olayıyla gelir. Ürün kendi kimliğini (Creative marka, Website/CRM kartı) IDOS kimliğine çevirir; eşi olmayan kayıt anahtara yazılmaz |
| `idx-platform` | Ortak platform: `''` (Tümü), `meta_ads`, `google_ads`. `platformOku(localStorage)` / `platformYaz(localStorage, p)` |
| `idx-donem` | Ortak dönem, IDOS adres biçiminde: `{ d: '30' }` ya da `{ d: 'ozel', d1: 'YYYY-AA-GG', d2: 'YYYY-AA-GG' }`. `donemOku` / `donemYaz`; geçersiz kayıt yok sayılır |
| `idx-acildi` (`sessionStorage`) | Bu sekmede kabuk daha önce açıldı mı (giriş hareketleri yalnız ilk açılışta) |

`<html>` üzerine `data-tema` (`acik`/`koyu`), `data-tema-secim` (`acik`/`koyu`/`sistem`/`zaman`) ve hareketleri azalt açıksa
`data-hareket="az"` yazılır. Ürünün ilk boyama betiği (koyu temada açık zemin yanıp sönmesin diye) aynı kuralı uygular:
`sistem` ve eski `oto` → cihaz ayarı, `zaman` → `zamanAcik`/`zamanKoyu` aralığı. localStorage alan adına bağlıdır:
katmanlar ayrı alan adlarındayken seçim her birinde ayrı saklanır; tek adres (`os.idexya.com`, aşama 2)
gelince ortak olur.

## Güvenlik ve CSP

- `innerHTML`, `eval`, `new Function`, satır içi betik ve `setAttribute('style')` yok. DOM `createElement` +
  `textContent` ile, sabit SVG `createElementNS` ile kurulur. Stil CSSOM ile (`style.setProperty`) verilir;
  bu, `style-src 'self'` (unsafe-inline olmadan) politikasında da çalışır.
- Dış ağ isteği yok (yazı tipi, görsel, betik). `demo.html` katı CSP ile açılır ve konsolda hata vermez.
- Kabuğun genel `keydown` dinleyicisi yalnız ⌘K / Ctrl+K içindir; olay önceden işlenmişse, yazı birleştirme
  sürüyorsa ya da odak düzenlenebilir bir alandaysa (kabuğun arama kutusu hariç) karışmaz. Esc, öğenin kendi
  dinleyicisindedir.
- Kabuk yalnız kendi bağlantılarına karışır; içerikteki bağlantılar ürünündür. `idexya-kabuk:git` olayına ve
  `location.assign`'a giden adres yeniden doğrulanır; `etkinYap` adresleri de doğrular.
- Ayar yalnız `script#idexya-kabuk-ayar[type="application/json"]` öğesinden okunur.
- `test/yapim-kurallari.test.mjs` bu kuralları kaynak dosyada denetler.

## Erişilebilirlik

Gerçek `a` ve `button`; `aria-expanded`, `aria-current="page"`, `aria-pressed`, `role="dialog"`,
`role="combobox"` + `listbox`/`option` + `aria-activedescendant`. Her açılır klavyeyle kullanılır; Esc kapatır
ve odak açan düğmeye döner; odak açılırdan çıkınca açılır kapanır. Sol menüde maddeye (daraltılmışta simgeye) odaklanınca
mega menü açılır, → ile menüye girilir (yukarıda "Mega menü").

**Köşe yuvarlaması** (Muhittin, 24 ve 25 Kas 2026): `--ik-yaricap-kart: 16px` (kart, tablo, mega menü), `--ik-yaricap: 8px` (düğme, girdi,
açılır liste, sekme), `--ik-yaricap-kucuk: 6px` (durum etiketi). Sayı rozeti, daireler (avatar, nokta, asistan) ve açma kapama anahtarı yuvarlaktır.
Ürünler kendi köşe ölçeğini bu değişkenlere bağlar (IDOS: Tailwind `borderRadius`).

## Bütçe (yapım kuralı 3)

Ürünlerin gerçekte sunduğu boyutla ölçülür: **küçültülmüş + gzip** (karar 14 Kas 2026). Ürünler (Vite/Astro,
esbuild) kabuğu zaten küçülterek sunar; kaynaktaki yorumlar ve okunaklı yazım bütçeye sayılmaz, korunur.

```bash
cd kabuk
for f in kabuk.js kabuk-cekirdek.js kabuk-tembel.js ayarlar.js kabuk.css kabuk-tembel.css; do echo "$f $(npx --yes esbuild@0.28.2 $f --minify --log-level=error | gzip -c | wc -c) (ham gzip $(gzip -c $f | wc -c))"; done
```

**Sınır (Muhittin, 29 Kas 2026: "Küçült, hepsinin boyutu küçük, işlevi yüksek ve performansı iyi seviyede olsun"):**

| Parça | Ne zaman yüklenir | Sınır | 29 Kas 2026 öncesi | Şimdi |
|---|---|---|---|---|
| `kabuk.js` + `kabuk-cekirdek.js` | her sayfada, ilk boyamada | ≤ 17 kB (13 Ara 2026) | 20.012 B (sınır 19 kB, kırıktı) | 16.792 B |
| `kabuk.css` | her sayfada, ilk boyamada | ≤ 9 kB | 10.018 B (sınır 10 kB) | 8.841 B |
| `ayarlar.js` | yalnız Ayarlar sayfasında | ≤ 4,5 kB | 4.763 B (sınır 5 kB) | 4.556 B |
| `kabuk-tembel.js` | boşta ya da ilk kullanımda | ≤ 6,5 kB (13 Ara 2026) | (yoktu) | 6.268 B |
| `kabuk-tembel.css` | `kabuk-tembel.js` ile birlikte | ≤ 2,5 kB | (yoktu) | 2.447 B |

13 Ara 2026: Muhittin'in onayıyla ilk yük JS sınırı 17 kB'a, tembel JS sınırı 6,5 kB'a çıktı (sekme katmanları, menü sırası, hesap menüsü).

Sayılar küçültülmüş + gzip (Node `gzipSync`). Eski sınırlar: JS 15 → 17 kB (20 Kas 2026: mega menü, sol menüde hesap,
sürüklenen asistan), 17 → 18 → 19 kB (25 Kas 2026: sekme sabitleme ve gruplama, kişisel ölçek); CSS 10 kB; ayarlar.js 5 kB.

Nasıl küçüldü: nadir kullanılan parçalar (mega menü, önizleme kartı, arama sonuçları, kedi sürükleme) `kabuk-tembel.*`'e
taşındı. `ayarlar.js`, `h`, `oku`, `yaz` ve `MQ` yardımcılarını `kabuk.js`'ten alır, kopyası kalmadı. Kullanılmayan `ASAGI`
yolu ve `SIMGE.ayar`'ın kopyası kaldırıldı. Tembel parça yüklenmeden çağrılan yöntem (`ucanAc`, `aramaCiz`, `kaynakBaslat`,
`kediTut`) önce parçayı yükler, iş hâlâ gerekiyorsa sonra çalışır: mega menü açılır, arama kutusu sonuçlar hazır olunca
görünür (boş kutu görünmez). Ürün API'si ve görünüş aynı kaldı; `kabuk-cekirdek.js`'ten taşınan saf işlevleri hiçbir ürün
kullanmıyordu.

Test (`test/yapim-kurallari.test.mjs`) bu sınırları denetler ve ham gzip boyutunu bilgi olarak yazar (esbuild sürümü testte
sabittir; ilk koşuda `npx` ağdan indirir).

## Deneme

```bash
node --test kabuk/test/                         # saf işlevler + yapım kuralları (bağımlılık yok)
cd kabuk && python3 -m http.server 8765 --bind 127.0.0.1
# başka uçbirimde (pip install playwright; yüklü Chrome kullanılır, tarayıcı indirilmez):
python3 kabuk/test/tarayici_denemesi.py http://127.0.0.1:8765/demo.html /tmp/kabuk-ekran
```

Demo'da Inter görmek için Inter woff2 dosyalarını `kabuk/yazi/` altına koy (`inter-latin(-ext)-{300,400,500}-normal.woff2`;
klasör git'e girmez). Yoksa sistem yazısı görünür.

## Eşitleme

Projenin kökünde `.idexya-kabuk-hedef` dosyası açılır, ilk satırına kabuğun kopyalanacağı klasör yazılır
(depo köküne göre, ör. `public/kabuk`). Sonra projede:

```bash
scripts/ortak_esitle.sh            # docs/ortak/ ve kabuk klasörünü tazeler
scripts/ortak_esitle.sh --kontrol  # yalnız fark var mı bakar
```
