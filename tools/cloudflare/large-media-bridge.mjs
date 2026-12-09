// Keep all historical Pages redirects and direct hash URLs stable across accounts.
// Only proxy the constrained read API. Never relay cookies, auth, or arbitrary URLs.
const origin = 'https://universal-adv-large-media.senamikoto.workers.dev';
export default {
  async fetch(request) {
    const { pathname, search } = new URL(request.url);
    const method = request.method;
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
      'Access-Control-Expose-Headers': 'ETag, Content-Length, Content-Range, Accept-Ranges',
      'Cross-Origin-Resource-Policy': 'cross-origin', 'X-Content-Type-Options': 'nosniff' };
    if (method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors,
      'Access-Control-Allow-Headers': 'Range, If-None-Match, If-Range' } });
    const fail = (status, extra = {}) => new Response(null, { status, headers: { ...cors, 'Cache-Control': 'no-store', ...extra } });
    if (!['GET','HEAD'].includes(method)) return fail(405, { Allow: 'GET, HEAD, OPTIONS' });
    if (search || !/^\/[a-f0-9]{64}\.wav$/.test(pathname)) return fail(404);
    const headers = new Headers();
    for (const name of ['Range','If-None-Match','If-Range']) {
      if (request.headers.has(name)) headers.set(name, request.headers.get(name));
    }
    headers.set('Accept-Encoding', 'identity');
    try {
      const upstream = await fetch(origin + pathname, { method, headers, redirect: 'manual', cache: 'no-store' });
      if (![200,206,304,404,416].includes(upstream.status)) {
        await upstream.body?.cancel();
        return fail(503, { 'Retry-After': '30' });
      }
      const response = new Response(upstream.body, upstream);
      response.headers.set('X-ADV-Media-Origin', 'v2');
      return response;
    } catch {
      return fail(503, { 'Retry-After': '30' });
    }
  },
};
