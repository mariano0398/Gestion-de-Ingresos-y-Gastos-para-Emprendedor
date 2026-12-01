import { randomBytes, randomUUID } from 'node:crypto';
import { test as base, expect, type BrowserContext, type Route } from '@playwright/test';
import { F } from '../data/ds';
import { App } from '../pages/app.page';
import { Ingreso } from '../pages/nube.page';

/* SIMULACIÓN de Supabase (no es Supabase). Esta prueba no habla con ningún servicio real: la aplicación se compila
   contra http://127.0.0.1:54321 (correr.sh construir → dist/nube) y este archivo contesta esos pedidos desde la memoria
   del guion con una versión mínima de la API de autenticación y de PostgREST.
   Lo que simula: login por contraseña, registro (con y sin confirmación de correo), pedido de recuperación,
   cambio de contraseña, lectura paginada (tope de filas del servidor), alta/borrado con `upsert`, la regla de dueño
   por fila (RLS) y la función `replace_my_transactions` de la propuesta del PR #7 (todo o nada).
   Verificación en dos pasos: la sesión simulada ya viene verificada (el token dice `aal2`), porque la aplicación la
   exige para mostrar los datos. El alta del 2FA y el ingreso del código NO se simulan acá (los prueba qa/e2e-2fa).
   Lo que NO simula ni prueba: las políticas RLS reales, el SQL de `supabase/schema.sql`, el envío de correos, los
   enlaces de un solo uso y su vencimiento, los límites de intentos, el tope real de filas de un proyecto.
   Ningún dato personal ni credencial: los correos son @example.test y las contraseñas se generan en cada corrida. */

export const ORIGEN_APP = 'http://127.0.0.1:4174';
export const ORIGEN_NUBE = 'http://127.0.0.1:54321';

export type Fila = {
  id: string; user_id: string; date: string; type: string; amount: number; category_id?: string; category_name?: string;
  subcategory?: string | null; description?: string; payment_method?: string; supplier_or_client?: string | null;
  receipt_number?: string | null; created_at?: string;
};
export type Pedido = { metodo: string; ruta: string; consulta: URLSearchParams; cuerpo: any; usuario: string | null };
type Usuario = { id: string; email: string; password: string; confirmado: boolean };

const b64 = (o: unknown) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
const CORS = {
  'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
  'access-control-expose-headers': '*', 'access-control-max-age': '600',
};
const SEGUNDOS_F = Math.floor(new Date(F.iso).getTime() / 1000);

export class NubeSimulada {
  readonly usuarios = new Map<string, Usuario>(); // por correo
  readonly filas = new Map<string, Fila>(); // por id (único en toda la tabla, como la clave primaria real)
  readonly ajustes = new Map<string, unknown>();
  readonly pedidos: Pedido[] = [];
  readonly tokens = new Map<string, string>(); // refresh token → id de usuario
  /* Cada pedido corta como si no hubiera internet. */
  sinConexion = false;
  /* Las llamadas a las tablas contestan "JWT expired". */
  jwtVencido = false;
  /* Registro: true = el proyecto pide confirmar el correo (responde igual exista o no la cuenta). */
  confirmarCorreo = true;
  /* Recuperación: true = el servidor contesta que se pidieron demasiados enlaces. */
  limiteDeEnlaces = false;
  /* Tope de filas por pedido (el servicio real corta en 1000 por defecto). */
  topeDeFilas = 1000;
  /* La función replace_my_transactions existe (PR #7). */
  funcionDeReemplazo = true;
  /* Pedido que se corta o se rechaza a propósito. Devuelve un estado HTTP, 'cortar' o undefined. */
  fallar?: (p: Pedido) => number | 'cortar' | undefined;
  /* Pedido que se retiene hasta que la prueba lo libere. */
  retener?: (p: Pedido) => Promise<void> | undefined;

  constructor(private reloj: () => number = () => SEGUNDOS_F) {}

  /* --- armado de datos --- */
  usuario(correo = `qa-${randomBytes(3).toString('hex')}@example.test`, confirmado = true): Usuario {
    const u = { id: randomUUID(), email: correo, password: `Pw-${randomBytes(9).toString('base64url')}`, confirmado };
    this.usuarios.set(correo, u);
    return u;
  }
  sembrar(userId: string, filas: Omit<Fila, 'user_id'>[]) { for (const f of filas) this.filas.set(f.id, { ...f, user_id: userId }); }
  de(userId: string) { return [...this.filas.values()].filter((f) => f.user_id === userId); }
  idsDe(userId: string) { return this.de(userId).map((f) => f.id).sort(); }
  pedidosA(metodo: string, trozo: string) { return this.pedidos.filter((p) => p.metodo === metodo && p.ruta.includes(trozo)); }

  /* Enlace de recuperación como lo arma Supabase en el flujo implícito: el fragmento trae el token de la sesión. */
  enlaceDeRecuperacion(u: Usuario) {
    const t = this.sesion(u);
    return `#access_token=${t.access_token}&expires_in=3600&refresh_token=${t.refresh_token}&token_type=bearer&type=recovery`;
  }
  enlaceVencido() { return '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired'; }

  /* --- respuestas --- */
  private jwt(u: Usuario, exp = this.reloj() + 3600) {
    return `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: u.id, email: u.email, role: 'authenticated', aud: 'authenticated', exp, aal: 'aal2', amr: [{ method: 'totp', timestamp: this.reloj() }] })}.${randomBytes(12).toString('base64url')}`;
  }
  private sesion(u: Usuario) {
    const refresh = randomBytes(8).toString('hex');
    this.tokens.set(refresh, u.id);
    return { access_token: this.jwt(u), token_type: 'bearer', expires_in: 3600, expires_at: this.reloj() + 3600, refresh_token: refresh, user: this.publico(u) };
  }
  private publico(u: Usuario) {
    return { id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, email_confirmed_at: u.confirmado ? '2026-11-19T00:00:00Z' : null, app_metadata: {}, user_metadata: {}, created_at: '2026-11-19T00:00:00Z' };
  }
  private quien(auth: string | undefined): Usuario | null {
    const token = auth?.replace(/^Bearer /i, '');
    const partes = token?.split('.') ?? [];
    if (partes.length !== 3) return null;
    try {
      const id = JSON.parse(Buffer.from(partes[1], 'base64url').toString()).sub;
      return [...this.usuarios.values()].find((u) => u.id === id) ?? null;
    } catch { return null; }
  }

  private validar(f: any): string | null {
    if (typeof f?.id !== 'string' || !f.id) return 'sin id';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date ?? '')) return 'fecha';
    if (!['ingreso', 'egreso'].includes(f.type)) return 'tipo';
    if (!(Number(f.amount) > 0)) return 'monto';
    return null;
  }
  private ordenar(lista: Fila[], orden: string[]) {
    return [...lista].sort((a: any, b: any) => {
      for (const o of orden) {
        const [col, dir] = o.split('.');
        if (a[col] === b[col]) continue;
        return (a[col] < b[col] ? -1 : 1) * (dir === 'desc' ? -1 : 1);
      }
      return 0;
    });
  }
  private filtro(valor: string, id: string) {
    if (valor.startsWith('eq.')) return id === valor.slice(3);
    if (valor.startsWith('neq.')) return id !== valor.slice(4);
    if (valor.startsWith('in.(')) return valor.slice(4, -1).split(',').map((s) => s.replace(/^"|"$/g, '')).includes(id);
    return false;
  }

  private rest(p: Pedido, u: Usuario | null, prefer: string): { estado: number; cuerpo?: unknown } {
    if (this.jwtVencido) return { estado: 401, cuerpo: { code: 'PGRST303', message: 'JWT expired' } };
    if (!u) return { estado: 401, cuerpo: { code: '42501', message: 'permission denied for table transactions' } };
    const tabla = p.ruta.replace('/rest/v1/', '');
    if (tabla === 'user_settings') {
      if (p.metodo === 'GET') return { estado: 200, cuerpo: this.ajustes.has(u.id) ? [{ categories: this.ajustes.get(u.id) }] : [] };
      if (p.metodo === 'POST') { this.ajustes.set(u.id, p.cuerpo?.categories ?? null); return { estado: 201 }; }
    }
    if (tabla === 'rpc/replace_my_transactions') {
      if (!this.funcionDeReemplazo) return { estado: 404, cuerpo: { code: 'PGRST202', message: 'Could not find the function public.replace_my_transactions(nuevas) in the schema cache' } };
      const nuevas: any[] = p.cuerpo?.nuevas ?? [];
      for (const f of nuevas) {
        if (this.validar(f)) return { estado: 400, cuerpo: { code: '23514', message: 'new row for relation "transactions" violates check constraint' } };
        const previa = this.filas.get(f.id);
        if (previa && previa.user_id !== u.id) return { estado: 409, cuerpo: { code: '23505', message: 'duplicate key value violates unique constraint "transactions_pkey"' } };
      }
      for (const f of this.de(u.id)) this.filas.delete(f.id);
      for (const f of nuevas) this.filas.set(f.id, { ...f, user_id: u.id });
      return { estado: 204 };
    }
    if (tabla !== 'transactions') return { estado: 404, cuerpo: { code: 'PGRST205', message: `Could not find the table ${tabla}` } };
    if (p.metodo === 'GET') {
      const columnas = (p.consulta.get('select') ?? '*').split(',');
      const desde = Number(p.consulta.get('offset') ?? 0);
      const limite = Math.min(Number(p.consulta.get('limit') ?? this.topeDeFilas), this.topeDeFilas);
      const lista = this.ordenar(this.de(u.id), p.consulta.getAll('order')).slice(desde, desde + limite);
      return { estado: 200, cuerpo: columnas[0] === '*' ? lista : lista.map((f: any) => Object.fromEntries(columnas.map((c) => [c, f[c]]))) };
    }
    if (p.metodo === 'POST') {
      const filas: any[] = Array.isArray(p.cuerpo) ? p.cuerpo : [p.cuerpo];
      for (const f of filas) {
        if (this.validar(f)) return { estado: 400, cuerpo: { code: '23514', message: 'new row for relation "transactions" violates check constraint' } };
        const previa = this.filas.get(f.id);
        if (previa && previa.user_id !== u.id) return { estado: 403, cuerpo: { code: '42501', message: 'new row violates row-level security policy for table "transactions"' } };
        if (previa && !prefer.includes('merge-duplicates')) return { estado: 409, cuerpo: { code: '23505', message: 'duplicate key value violates unique constraint "transactions_pkey"' } };
      }
      for (const f of filas) this.filas.set(f.id, { ...this.filas.get(f.id), ...f, user_id: u.id });
      return { estado: 201 };
    }
    if (p.metodo === 'DELETE') {
      const valor = p.consulta.get('id') ?? '';
      for (const f of this.de(u.id)) if (this.filtro(valor, f.id)) this.filas.delete(f.id);
      return { estado: 204 };
    }
    return { estado: 405, cuerpo: { message: 'método no simulado' } };
  }

  private auth(p: Pedido, auth: string | undefined): { estado: number; cuerpo?: unknown } {
    const ruta = p.ruta.replace('/auth/v1', '');
    const err = (estado: number, codigo: string, msg: string) => ({ estado, cuerpo: { code: estado, error_code: codigo, msg } });
    if (ruta === '/token' && p.consulta.get('grant_type') === 'password') {
      const u = this.usuarios.get(String(p.cuerpo?.email ?? '').toLowerCase());
      if (!u || u.password !== p.cuerpo?.password) return err(400, 'invalid_credentials', 'Invalid login credentials');
      if (!u.confirmado) return err(400, 'email_not_confirmed', 'Email not confirmed');
      return { estado: 200, cuerpo: this.sesion(u) };
    }
    if (ruta === '/token' && p.consulta.get('grant_type') === 'refresh_token') {
      const id = this.tokens.get(p.cuerpo?.refresh_token);
      const u = [...this.usuarios.values()].find((x) => x.id === id);
      return u ? { estado: 200, cuerpo: this.sesion(u) } : err(400, 'refresh_token_not_found', 'Invalid Refresh Token: Refresh Token Not Found');
    }
    if (ruta === '/signup') {
      const correo = String(p.cuerpo?.email ?? '').toLowerCase();
      const existe = this.usuarios.get(correo);
      if (existe) {
        // Con confirmación de correo el servicio real no delata la cuenta; sin ella, contesta que ya existe.
        return this.confirmarCorreo ? { estado: 200, cuerpo: this.publico({ ...existe, id: randomUUID() }) } : err(422, 'user_already_exists', 'User already registered');
      }
      if (String(p.cuerpo?.password ?? '').length < 6) return err(422, 'weak_password', 'Password should be at least 6 characters.');
      const u: Usuario = { id: randomUUID(), email: correo, password: p.cuerpo.password, confirmado: !this.confirmarCorreo };
      this.usuarios.set(correo, u);
      return { estado: 200, cuerpo: this.confirmarCorreo ? this.publico(u) : this.sesion(u) };
    }
    if (ruta === '/recover') {
      if (this.limiteDeEnlaces) return err(429, 'over_email_send_rate_limit', 'For security purposes, you can only request this after 56 seconds.');
      return { estado: 200, cuerpo: {} };
    }
    if (ruta === '/user') {
      const u = this.quien(auth);
      if (!u) return err(401, 'bad_jwt', 'invalid JWT');
      if (p.metodo === 'PUT') {
        if (p.cuerpo?.password === u.password) return err(422, 'same_password', 'New password should be different from the old password.');
        if (typeof p.cuerpo?.password === 'string') u.password = p.cuerpo.password;
      }
      return { estado: 200, cuerpo: this.publico(u) };
    }
    if (ruta === '/logout') return { estado: 204 };
    return err(404, 'not_found', `ruta ${ruta} no simulada`);
  }

  async manejar(ruta: Route) {
    const pedido = ruta.request();
    const url = new URL(pedido.url());
    if (pedido.method() === 'OPTIONS') {
      return ruta.fulfill({ status: 204, headers: { ...CORS, 'access-control-allow-headers': pedido.headers()['access-control-request-headers'] ?? '*' } });
    }
    let cuerpo: any;
    try { cuerpo = pedido.postData() ? JSON.parse(pedido.postData()!) : undefined; } catch { cuerpo = undefined; }
    const cabeceras = pedido.headers();
    const p: Pedido = { metodo: pedido.method(), ruta: url.pathname, consulta: url.searchParams, cuerpo, usuario: this.quien(cabeceras['authorization'])?.email ?? null };
    this.pedidos.push(p);
    if (this.sinConexion) return ruta.abort('connectionfailed');
    const espera = this.retener?.(p);
    if (espera) await espera;
    const forzado = this.fallar?.(p);
    if (forzado === 'cortar') return ruta.abort('connectionfailed');
    const r = forzado
      ? { estado: forzado, cuerpo: { code: 'XX000', message: 'falla simulada del servidor' } }
      : p.ruta.startsWith('/auth/v1') ? this.auth(p, cabeceras['authorization']) : this.rest(p, this.quien(cabeceras['authorization']), cabeceras['prefer'] ?? '');
    return ruta.fulfill({
      status: r.estado,
      headers: { ...CORS, 'content-type': 'application/json' },
      body: r.cuerpo === undefined ? '' : JSON.stringify(r.cuerpo),
    });
  }

  async instalar(contexto: BrowserContext) {
    await contexto.route(`${ORIGEN_NUBE}/**`, (r) => this.manejar(r));
  }
}

type Fixtures = {
  nube: NubeSimulada;
  /* Abre la aplicación (compilada contra la nube simulada) y deja la pantalla de ingreso. */
  ingreso: Ingreso;
  /* Inicia sesión con la interfaz y devuelve la aplicación. */
  entrar: (u: { email: string; password: string }) => Promise<App>;
};

export const test = base.extend<Fixtures>({
  nube: async ({ context }, use) => {
    const nube = new NubeSimulada();
    const ajenos: string[] = [];
    // Cualquier origen que no sea la aplicación ni la nube simulada se corta; las rutas más nuevas tienen prioridad.
    await context.route(/^https?:/, (ruta) => {
      const origen = new URL(ruta.request().url()).origin;
      if (origen === ORIGEN_APP) return ruta.continue();
      ajenos.push(origen);
      return ruta.abort();
    });
    await nube.instalar(context);
    await use(nube);
    expect(ajenos, 'la página pidió orígenes externos').toEqual([]);
  },

  ingreso: async ({ page, nube: _ }, use) => {
    await page.clock.install({ time: new Date(F.iso) });
    await use(new Ingreso(page));
  },

  entrar: async ({ page, ingreso }, use) => {
    await use(async (u) => {
      await page.goto('/');
      await ingreso.iniciarSesion(u.email, u.password);
      await expect(page.locator('header h1')).toBeVisible();
      const app = new App(page);
      await app.dialogos.listo;
      return app;
    });
  },
});

export { expect };
