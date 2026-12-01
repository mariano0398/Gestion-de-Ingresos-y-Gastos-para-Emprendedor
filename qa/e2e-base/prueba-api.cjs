// Llama a PostgREST como lo hace supabase-js (src/lib/supabase.ts).
const crypto = require('crypto');
const API = 'http://127.0.0.1:9994';
const b64 = (x) => Buffer.from(JSON.stringify(x)).toString('base64url');
const token = (sub) => {
  const h = b64({ alg: 'HS256', typ: 'JWT' }), p = b64({ sub, role: 'authenticated', aal: 'aal1', exp: 2e9 });
  return h + '.' + p + '.' + crypto.createHmac('sha256', process.env.JWT).update(h + '.' + p).digest('base64url');
};
const { A, B } = process.env;
const fallas = [];
const paso = (n, ok, d = '') => { console.log((ok ? 'PASA ' : 'FALLA') + ' | ' + n + (ok ? '' : ' | ' + d)); if (!ok) fallas.push(n); };
async function api(method, path, body, sub) {
  const r = await fetch(API + path, {
    method,
    headers: { 'content-type': 'application/json', prefer: 'return=representation,resolution=merge-duplicates',
      ...(sub ? { authorization: 'Bearer ' + token(sub) } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, json: await r.json().catch(() => null) };
}
const mov = (id, user_id, amount) => ({ id, user_id, date: '2026-11-30', type: 'ingreso', amount, payment_method: 'efectivo' });

(async () => {
  let r;
  if (process.env.ANTERIOR) {
    r = await api('GET', '/transactions?select=id', null, A);
    paso('El movimiento de antes de la actualización sigue ahí', r.json?.length === 1, JSON.stringify(r.json));
  }
  r = await api('POST', '/transactions?on_conflict=user_id,id', mov('tx-1', A, 100), A);
  paso('A guarda tx-1 (sesión sin 2FA)', r.status === 201 || r.status === 200, r.status + ' ' + JSON.stringify(r.json));
  r = await api('POST', '/transactions?on_conflict=user_id,id', mov('tx-1', B, 999), B);
  paso('B guarda un movimiento con el MISMO id (IYG-HAL-87)', r.status === 201, r.status + ' ' + JSON.stringify(r.json));
  r = await api('POST', '/transactions?on_conflict=user_id,id', mov('tx-1', B, 555), B);
  paso('B vuelve a guardar tx-1: se actualiza, no se duplica', r.status === 200 || r.status === 201, r.status);
  r = await api('GET', '/transactions?select=id,amount', null, B);
  paso('B ve solo lo suyo, con el monto actualizado', r.json?.length === 1 && Number(r.json[0].amount) === 555, JSON.stringify(r.json));
  r = await api('POST', '/transactions?on_conflict=user_id,id', mov('tx-x', A, 1), B);
  paso('B no puede guardar a nombre de A', r.status === 403 || r.status === 401, r.status);
  r = await api('POST', '/rpc/replace_my_transactions', { nuevas: [mov('tx-1', null, 7), mov('tx-2', null, 8)] }, B);
  paso('B restaura un respaldo con los ids de A', r.status === 204 || r.status === 200, r.status + ' ' + JSON.stringify(r.json));
  r = await api('GET', '/transactions?select=id,amount&order=id', null, B);
  paso('B quedó con el respaldo restaurado', r.json?.length === 2 && Number(r.json[0].amount) === 7, JSON.stringify(r.json));
  r = await api('GET', '/transactions?select=id,amount', null, A);
  paso('Los movimientos de A no se tocaron', r.json?.length === 1 && Number(r.json[0].amount) === 100, JSON.stringify(r.json));
  r = await api('DELETE', '/transactions?id=eq.tx-1', null, B);
  r = await api('GET', '/transactions?select=id', null, A);
  paso('B borra su tx-1 y la de A sigue', r.json?.length === 1, JSON.stringify(r.json));
  r = await api('GET', '/transactions?select=id', null, null);
  paso('Sin login no se ve nada', r.status === 401 || (Array.isArray(r.json) && r.json.length === 0), r.status + ' ' + JSON.stringify(r.json));
  console.log(fallas.length ? 'FALLAS: ' + fallas.length : '\nOK');
  process.exit(fallas.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
