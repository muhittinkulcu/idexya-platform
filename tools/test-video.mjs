// Yazı videoları: iPhone'un istediği parça yanıtı (206) doğru dilimi verir; dosya yoksa 404 aynen döner.
import { readFileSync } from 'node:fs';
import { videoYanit } from '../worker/video.js';
let hata = 0;
const k = (ad, kosul) => { if (!kosul) { hata++; console.error('KALDI', ad); } else console.log('GEÇTİ', ad); };
const env = { ASSETS: { fetch: async (i) => (i.url.endsWith('/yok.mp4') ? new Response('yok', { status: 404 }) : new Response('0123456789', { headers: { 'Content-Type': 'video/mp4' } })) } };
const iste = async (aralik, ad = 'a.mp4', method = 'GET') => { const r = await videoYanit(new Request('https://ornek.test/video/' + ad, { method, headers: aralik ? { Range: aralik } : {} }), env); return { d: r.status, g: await r.text(), a: r.headers.get('Content-Range'), t: r.headers.get('Content-Type'), k: r.headers.get('Accept-Ranges') }; };
let r = await iste('bytes=0-1'); k('ilk iki bayt', r.d === 206 && r.g === '01' && r.a === 'bytes 0-1/10' && r.t === 'video/mp4');
r = await iste('bytes=4-'); k('sondan sona', r.d === 206 && r.g === '456789' && r.a === 'bytes 4-9/10');
r = await iste('bytes=-3'); k('son üç bayt', r.d === 206 && r.g === '789');
r = await iste('bytes=5-99'); k('uzun aralık kısalır', r.d === 206 && r.g === '56789');
r = await iste('bytes=10-'); k('dosyanın dışı 416', r.d === 416 && r.a === 'bytes */10');
r = await iste(null); k('aralıksız istek bütün', r.d === 200 && r.g === '0123456789' && r.k === 'bytes');
r = await iste('bytes=0-1,4-5'); k('çoklu aralık bütün', r.d === 200 && r.g.length === 10);
r = await iste('bytes=0-1', 'yok.mp4'); k('olmayan video 404', r.d === 404);
k('yol sunucuya bağlı', readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8').includes('"/video/*"') && readFileSync(new URL('../worker/index.js', import.meta.url), 'utf8').includes("yol.startsWith('/video/')"));
if (hata) { console.error(hata + ' kontrol kaldı'); process.exit(1); }
console.log('Tüm kontroller geçti.');
