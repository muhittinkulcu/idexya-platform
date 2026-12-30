// İleri tarihli yazı yayına sızmaz: süzme İstanbul gününe göredir; kanal sayfası yayında yazı yoksa oluşmaz.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { yayindakiler } from '../src/data/yayin-tarihi.js';
import { KANALLAR, sayfaliKanallar } from '../src/data/kanallar.js';
let hata = 0;
const k = (ad, kosul) => { if (!kosul) { hata++; console.error('KALDI', ad); } else console.log('GEÇTİ', ad); };
const Y = [{ slug: 'a', tarih: '2027-01-11', kategori: 'Yapay zekâ' }, { slug: 'b', kategori: 'Reklam' }];
const adlar = (an, s = {}) => yayindakiler(Y, { an: new Date(an), ...s }).map((y) => y.slug).join();
k('bir gün önce görünmez', adlar('2027-01-10T20:59:00Z') === 'b');
k('İstanbul gece yarısında görünür', adlar('2027-01-10T21:00:00Z') === 'a,b');
k('önizleme taslağı gösterir', adlar('2026-12-30T10:00:00Z', { taslak: true }) === 'a,b');
k('yazısı olmayan kanalın sayfası yok', sayfaliKanallar([Y[1]]).length === 0 && sayfaliKanallar(Y).length === 1);
const kok = new URL('../', import.meta.url), oku = (p) => readFileSync(new URL(p, kok), 'utf8');
const dosyalar = readdirSync(new URL('src', kok), { recursive: true }).filter((f) => /\.(astro|js|ts)$/.test(f) && !/data\/(yayinda|icerik-sema)\.js$/.test(f));
k('sayfalar yazıları yalnız süzülmüş listeden okur', dosyalar.every((f) => !/from ['"][^'"]*yazilar\.json/.test(oku('src/' + f))));
k('akış görsellerinin hepsi var', KANALLAR.filter((x) => x.sayfa).every((x) => ['bant', 'yelken', ...x.sayfa.akis.map((a) => a[3])].every((g) => existsSync(new URL(`public/kanal/${x.slug}/${g}.webp`, kok)))));
if (hata) { console.error(hata + ' kontrol kaldı'); process.exit(1); }
console.log('Tüm kontroller geçti.');
