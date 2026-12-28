// Yazı videoları parça parça sunulur: iPhone (Safari ve Instagram içi tarayıcı) videoyu yalnız 206 yanıtıyla oynatır,
// durağan dosya sunucusu ise Range başlığını yok sayar. Dosyalar küçüktür (birkaç MB), bellekte dilimlenir.
export function aralikCoz(baslik, boy) {
  const e = /^bytes=(\d*)-(\d*)$/.exec((baslik || '').trim());
  if (!e || (!e[1] && !e[2])) return null; // çoklu ya da bozuk aralık: dosya bütün gönderilir
  let bas = e[1] ? Number(e[1]) : Math.max(0, boy - Number(e[2]));
  const son = e[1] && e[2] ? Math.min(Number(e[2]), boy - 1) : boy - 1;
  if (bas >= boy || son < bas || (!e[1] && !Number(e[2]))) return 'gecersiz';
  return { bas, son };
}

export async function videoYanit(istek, env) {
  // Koşullu ve aralık başlıkları dosya sunucusuna geçmez; bütün dosya alınır, dilim burada kesilir.
  const r = await env.ASSETS.fetch(new Request(istek.url, { method: istek.method === 'HEAD' ? 'HEAD' : 'GET' }));
  if (r.status !== 200) return r;
  const h = new Headers(r.headers);
  h.set('Accept-Ranges', 'bytes');
  const baslik = istek.headers.get('Range');
  if (!baslik || istek.method !== 'GET') return new Response(r.body, { status: 200, headers: h });
  const veri = await r.arrayBuffer();
  const a = aralikCoz(baslik, veri.byteLength);
  if (!a) return new Response(veri, { status: 200, headers: h });
  if (a === 'gecersiz') { h.set('Content-Range', `bytes */${veri.byteLength}`); h.delete('Content-Length'); return new Response(null, { status: 416, headers: h }); }
  h.set('Content-Range', `bytes ${a.bas}-${a.son}/${veri.byteLength}`);
  h.set('Content-Length', String(a.son - a.bas + 1));
  return new Response(veri.slice(a.bas, a.son + 1), { status: 206, headers: h });
}
