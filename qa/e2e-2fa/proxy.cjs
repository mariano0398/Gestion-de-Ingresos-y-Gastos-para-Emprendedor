// Hace de "Kong": /auth/v1 → GoTrue, /rest/v1 → PostgREST (como en Supabase).
const http = require('http');
const rutas = { '/auth/v1': +process.env.AUTH_PORT || 9991, '/rest/v1': +process.env.REST_PORT || 9992 };
http.createServer((req, res) => {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
  const pre = Object.keys(rutas).find((p) => req.url.startsWith(p));
  if (!pre) { res.writeHead(404, cors); return res.end(); }
  const p = http.request({ host: '127.0.0.1', port: rutas[pre], path: req.url.slice(pre.length) || '/', method: req.method, headers: req.headers }, (r) => {
    const h = { ...r.headers, ...cors };
    res.writeHead(r.statusCode, h);
    r.pipe(res);
  });
  p.on('error', () => { res.writeHead(502, cors); res.end(); });
  req.pipe(p);
}).listen(+process.env.PORT || 9990, '127.0.0.1');
