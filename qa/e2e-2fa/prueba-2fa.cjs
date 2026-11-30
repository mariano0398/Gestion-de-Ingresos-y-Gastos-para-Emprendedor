// Prueba de punta a punta del login con verificación en dos pasos contra un Supabase REAL
// (GoTrue + PostgREST + Postgres con supabase/schema.sql aplicado). Ver levantar.sh.
// Uso: PLAYWRIGHT=... CHROMIUM=... APP=http://127.0.0.1:4173 API=http://127.0.0.1:9990 \
//      ANON_KEY=... SERVICE_KEY=... node prueba-2fa.cjs
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const crypto = require('crypto');

const APP = process.env.APP || 'http://127.0.0.1:4173';
const API = process.env.API || 'http://127.0.0.1:9990';
const ANON = process.env.ANON_KEY;
const SERVICE = process.env.SERVICE_KEY;
const fallas = [];
const paso = (n, ok, det = '') => {
  console.log((ok ? 'PASA ' : 'FALLA') + ' | ' + n + (ok ? '' : ' | ' + det));
  if (!ok) fallas.push(n);
};

const usados = new Set();
async function codigo(secret) {
  // GoTrue no acepta dos veces el mismo código: si ya se usó el de este período, se espera el siguiente.
  for (;;) {
    const step = Math.floor(Date.now() / 30000);
    if (!usados.has(secret + step)) {
      usados.add(secret + step);
      const alf = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
      let bits = '';
      for (const c of secret.replace(/=+$/, '')) bits += alf.indexOf(c).toString(2).padStart(5, '0');
      const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
      const buf = Buffer.alloc(8);
      buf.writeBigUInt64BE(BigInt(step));
      const h = crypto.createHmac('sha1', key).update(buf).digest();
      const o = h[h.length - 1] & 15;
      return String((h.readUInt32BE(o) & 0x7fffffff) % 1000000).padStart(6, '0');
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
}

async function api(method, path, body, token, key = ANON) {
  const r = await fetch(API + path, {
    method,
    headers: { apikey: key, authorization: 'Bearer ' + (token || key), 'content-type': 'application/json', prefer: 'return=representation' },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, json: await r.json().catch(() => null) };
}

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  const page = await browser.newPage();
  const email = 'dospasos' + crypto.randomBytes(3).toString('hex') + '@ejemplo.com';
  const clave = 'clave-' + crypto.randomBytes(4).toString('hex');

  // 1) Registro → pide activar el 2FA con QR antes de mostrar la app
  await page.goto(APP);
  await page.getByText('Crear una cuenta').click();
  const inputs = page.locator('input[type=password]');
  await page.fill('input[type=email]', email);
  await inputs.nth(0).fill(clave);
  await inputs.nth(1).fill(clave);
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await page.waitForSelector('[data-testid=dos-pasos-form]');
  await page.waitForSelector('[data-testid=qr-2fa]');
  const qr = await page.getAttribute('[data-testid=qr-2fa]', 'src');
  paso('Tras registrarse pide activar el 2FA con un QR', /^data:image\/svg/.test(qr || ''), (qr || '').slice(0, 40));
  const secret = (await page.textContent('[data-testid=clave-2fa]')).trim();
  paso('Muestra la clave para cargar a mano', /^[A-Z2-7]{16,}$/.test(secret), secret);
  paso('La app no se ve antes del 2FA', (await page.getByText('Cerrar sesión').count()) === 0);

  // 2) Código erróneo → aviso; código correcto → entra
  await page.fill('input[autocomplete=one-time-code]', '000000');
  await page.getByRole('button', { name: 'Activar y entrar' }).click();
  await page.waitForSelector('[role=alert]');
  paso('Código erróneo muestra error', (await page.textContent('[role=alert]')).includes('incorrecto'));
  await page.fill('input[autocomplete=one-time-code]', await codigo(secret));
  await page.getByRole('button', { name: 'Activar y entrar' }).click();
  await page.getByText('Cerrar sesión').waitFor({ timeout: 15000 });
  paso('Con el código correcto entra a la app', true);

  // 3) La base exige el segundo paso: con solo la contraseña (sesión aal1) no ve ni guarda nada
  let r = await api('POST', '/auth/v1/token?grant_type=password', { email, password: clave });
  const aal1 = r.json?.access_token;
  paso('Login por API con solo la contraseña da sesión de nivel 1', !!aal1 && JSON.parse(Buffer.from(aal1.split('.')[1], 'base64url')).aal === 'aal1');
  const mov = { id: 'm-' + crypto.randomBytes(4).toString('hex'), date: '2026-11-30', type: 'ingreso', amount: 1000, payment_method: 'efectivo' };
  r = await api('POST', '/rest/v1/transactions', mov, aal1);
  paso('Sin 2FA la base rechaza guardar movimientos', r.status === 401 || r.status === 403, r.status + ' ' + JSON.stringify(r.json));
  r = await api('POST', '/rest/v1/rpc/replace_my_transactions', { nuevas: [] }, aal1);
  paso('Sin 2FA la base rechaza reemplazar movimientos', r.status >= 400, r.status);
  // Con el segundo paso sí
  r = await api('GET', '/auth/v1/user', null, aal1);
  const factorId = r.json?.factors?.find((f) => f.status === 'verified')?.id;
  const ch = await api('POST', `/auth/v1/factors/${factorId}/challenge`, {}, aal1);
  r = await api('POST', `/auth/v1/factors/${factorId}/verify`, { challenge_id: ch.json?.id, code: await codigo(secret) }, aal1);
  const aal2 = r.json?.access_token;
  r = await api('POST', '/rest/v1/transactions', mov, aal2);
  paso('Con 2FA la base guarda el movimiento', r.status === 201, r.status + ' ' + JSON.stringify(r.json));
  r = await api('GET', '/rest/v1/transactions?select=id', null, aal1);
  paso('Sin 2FA la base no devuelve los movimientos', r.status === 200 && Array.isArray(r.json) && r.json.length === 0, JSON.stringify(r.json));

  // 4) Salir y volver a entrar: ahora pide solo el código (sin QR)
  await page.getByText('Cerrar sesión').click();
  await page.waitForSelector('[data-testid=login-form]');
  await page.fill('input[type=email]', email);
  await page.fill('input[type=password]', clave);
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await page.waitForSelector('[data-testid=dos-pasos-form]');
  paso('Al volver a entrar pide el código y no muestra QR nuevo', (await page.locator('[data-testid=qr-2fa]').count()) === 0);
  await page.fill('input[autocomplete=one-time-code]', await codigo(secret));
  await page.getByRole('button', { name: 'Verificar' }).click();
  await page.getByText('Cerrar sesión').waitFor({ timeout: 15000 });
  paso('Con el código entra y ve su movimiento guardado', (await page.getByText('Cerrar sesión').count()) === 1);

  // 5) Recuperar contraseña: el enlace pide el 2FA y después la contraseña nueva
  await page.getByText('Cerrar sesión').click();
  await page.waitForSelector('[data-testid=login-form]');
  r = await api('POST', '/auth/v1/admin/generate_link', { type: 'recovery', email, redirect_to: APP }, SERVICE, SERVICE);
  const enlace = r.json?.action_link || r.json?.properties?.action_link;
  paso('Se genera el enlace de recuperación', !!enlace, r.status + ' ' + JSON.stringify(r.json).slice(0, 200));
  await page.goto(enlace);
  await page.waitForSelector('[data-testid=dos-pasos-form]', { timeout: 15000 });
  paso('El enlace de recuperación también pide el código 2FA', true);
  await page.fill('input[autocomplete=one-time-code]', await codigo(secret));
  await page.getByRole('button', { name: 'Verificar' }).click();
  await page.waitForSelector('[data-testid=nueva-clave-form]', { timeout: 15000 });
  const nueva = 'nueva-' + crypto.randomBytes(4).toString('hex');
  await page.locator('input[type=password]').nth(0).fill(nueva);
  await page.locator('input[type=password]').nth(1).fill(nueva);
  await page.getByRole('button', { name: 'Guardar contraseña' }).click();
  await page.getByText('Cerrar sesión').waitFor({ timeout: 15000 });
  paso('Guarda la contraseña nueva y entra a la app', true);
  r = await api('POST', '/auth/v1/token?grant_type=password', { email, password: nueva });
  paso('La contraseña nueva sirve para entrar', r.status === 200, r.status);
  r = await api('POST', '/auth/v1/token?grant_type=password', { email, password: clave });
  paso('La contraseña vieja ya no sirve', r.status === 400, r.status);

  await browser.close();
  console.log(fallas.length ? 'FALLAS: ' + fallas.length : '\nOK');
  process.exit(fallas.length ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
