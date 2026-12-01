import { createClient, Session } from '@supabase/supabase-js';
import { Transaction, CategoryOption } from '../types';

// Modo nube (Supabase) solo si están las dos variables. Sin ellas la app
// funciona en modo local (datos en el navegador), útil para demos.
const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('http') &&
    !supabaseUrl.includes('tu-proyecto') &&
    !supabaseAnonKey.includes('tu_anon_key')
);

// La clave "anon" es pública por diseño: lo que protege los datos es el login
// + las políticas RLS de supabase/schema.sql (cada usuario ve solo lo suyo).
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true } })
  : null;

export interface Result<T = void> {
  ok: boolean;
  data?: T;
  error?: string;
  /** No hubo conexión: el cambio no se perdió, quedó en cola para subirse después. */
  pendiente?: boolean;
  /** La falla fue de conexión (no de permisos ni de datos). */
  sinConexion?: boolean;
}

/** Motivo legible de un rechazo de la base (antes solo se decía «No se pudo guardar»). */
function motivoDelRechazo(error: unknown): string | null {
  const codigo = String((error as any)?.code || '');
  const texto = `${(error as any)?.message || ''} ${(error as any)?.details || ''}`;
  if (codigo === '22003' || /numeric field overflow|out of range/i.test(texto)) return 'el monto es demasiado grande.';
  if (codigo === '23514' || /check constraint/i.test(texto)) {
    if (/amount/i.test(texto)) return 'el monto tiene que ser de $ 0,01 o más.';
    if (/date/i.test(texto)) return 'la fecha no es válida.';
    if (/largo|length|description|subcategory|supplier|receipt/i.test(texto)) return 'uno de los textos es demasiado largo.';
    return 'uno de los datos no es válido.';
  }
  if (codigo === '22001') return 'uno de los textos es demasiado largo.';
  if (codigo === '22P02' || codigo === '22007' || codigo === '22008') return 'uno de los datos tiene un formato que no es válido.';
  if (codigo === '23505') return 'ese movimiento ya estaba guardado.';
  return null;
}

function failure(error: unknown, fallback: string): Result<any> {
  const message = (error as any)?.message || '';
  if (/JWT|not authenticated|permission denied|row-level security/i.test(message)) {
    return { ok: false, error: 'Tu sesión venció o no tenés permiso. Volvé a iniciar sesión.' };
  }
  if (/Failed to fetch|NetworkError/i.test(message)) {
    return { ok: false, sinConexion: true, error: 'Sin conexión con la nube. Revisá internet y probá de nuevo.' };
  }
  const motivo = motivoDelRechazo(error);
  return { ok: false, error: motivo && fallback ? `${fallback.replace(/\.$/, '')}: ${motivo}` : fallback };
}

// --- Sesión -----------------------------------------------------------------

export async function getSession(): Promise<Session | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session;
}

export function onSessionChange(cb: (session: Session | null) => void): () => void {
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((_event, session) => cb(session));
  return () => data.subscription.unsubscribe();
}

export async function signIn(email: string, password: string): Promise<Result> {
  if (!supabase) return { ok: false, error: 'La nube no está configurada.' };
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) {
    return { ok: false, error: /invalid/i.test(error.message) ? 'Email o contraseña incorrectos.' : 'No se pudo iniciar sesión.' };
  }
  return { ok: true, data: undefined };
}

const MIN_PASSWORD = 8;

function claveInvalida(password: string): string | null {
  if (password.length < MIN_PASSWORD || !password.trim()) return `La contraseña tiene que tener al menos ${MIN_PASSWORD} caracteres.`;
  return null;
}

/** Registro. Si la nube pide confirmar el correo, avisa; si no, la sesión queda iniciada. */
export async function signUp(email: string, password: string): Promise<Result<{ needsConfirmation: boolean }>> {
  if (!supabase) return { ok: false, error: 'La nube no está configurada.' };
  const invalida = claveInvalida(password);
  if (invalida) return { ok: false, error: invalida };
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: { emailRedirectTo: window.location.origin },
  });
  if (error) {
    if (/already registered|already exists/i.test(error.message)) {
      return { ok: false, error: 'Ya hay una cuenta con ese email. Ingresá o recuperá la contraseña.' };
    }
    if (/signups? not allowed|disabled/i.test(error.message)) return { ok: false, error: 'El registro está desactivado.' };
    if (/password/i.test(error.message)) return { ok: false, error: 'La contraseña no es válida: usá al menos 8 caracteres.' };
    if (/email/i.test(error.message)) return { ok: false, error: 'El email no es válido.' };
    return { ok: false, error: 'No se pudo crear la cuenta.' };
  }
  return { ok: true, data: { needsConfirmation: !data.session } };
}

/** Manda el enlace para elegir una contraseña nueva. Responde igual exista o no la cuenta. */
export async function sendPasswordReset(email: string): Promise<Result> {
  if (!supabase) return { ok: false, error: 'La nube no está configurada.' };
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
  if (error && /rate|too many|seconds/i.test(error.message)) {
    return { ok: false, error: 'Pediste muchos enlaces seguidos. Esperá un minuto y probá de nuevo.' };
  }
  return { ok: true, data: undefined };
}

/** Cambia la contraseña de la sesión actual (después de abrir el enlace de recuperación). */
export async function updatePassword(password: string): Promise<Result> {
  if (!supabase) return { ok: false, error: 'La nube no está configurada.' };
  const invalida = claveInvalida(password);
  if (invalida) return { ok: false, error: invalida };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (/different from the old|same/i.test(error.message)) return { ok: false, error: 'La contraseña nueva tiene que ser distinta de la anterior.' };
    return failure(error, 'No se pudo cambiar la contraseña. Pedí un enlace nuevo.');
  }
  return { ok: true, data: undefined };
}

/** Avisa cuando se abre la app desde un enlace de recuperación de contraseña. */
export function onPasswordRecovery(cb: () => void): () => void {
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') cb();
  });
  return () => data.subscription.unsubscribe();
}

// --- Verificación en dos pasos (2FA con app de códigos, obligatoria) --------

export type Estado2FA =
  | { paso: 'listo' }
  | { paso: 'verificar'; factorId: string }
  | { paso: 'alta' };

/** Qué le falta a la sesión: dar de alta el 2FA, ingresar el código o nada. */
export async function estado2FA(): Promise<Result<Estado2FA>> {
  if (!supabase) return { ok: true, data: { paso: 'listo' } };
  const nivel = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (nivel.error) return failure(nivel.error, 'No se pudo comprobar la verificación en dos pasos.');
  if (nivel.data.currentLevel === 'aal2') return { ok: true, data: { paso: 'listo' } };
  const f = await supabase.auth.mfa.listFactors();
  if (f.error) return failure(f.error, 'No se pudo comprobar la verificación en dos pasos.');
  const verificado = f.data.totp.find((x) => x.status === 'verified');
  return { ok: true, data: verificado ? { paso: 'verificar', factorId: verificado.id } : { paso: 'alta' } };
}

/** Alta del 2FA: devuelve el QR (imagen) y la clave para cargar a mano. */
export async function alta2FA(): Promise<Result<{ factorId: string; qr: string; secret: string }>> {
  if (!supabase) return { ok: false, error: 'La nube no está configurada.' };
  // Un alta anterior sin terminar no sirve (su clave ya no se puede ver): se descarta.
  const f = await supabase.auth.mfa.listFactors();
  for (const viejo of f.data?.all ?? []) {
    if (viejo.status !== 'verified') await supabase.auth.mfa.unenroll({ factorId: viejo.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'App de códigos' });
  if (error || !data) return failure(error, 'No se pudo iniciar la verificación en dos pasos.');
  return { ok: true, data: { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret } };
}

/** Comprueba el código de 6 dígitos (sirve para el alta y para cada ingreso). */
export async function verificar2FA(factorId: string, code: string): Promise<Result> {
  if (!supabase) return { ok: false, error: 'La nube no está configurada.' };
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: code.replace(/\s/g, '') });
  if (error) {
    if (/invalid|expired|code/i.test(error.message)) return { ok: false, error: 'Código incorrecto o vencido. Probá con el que muestra ahora la app.' };
    if (/rate|too many/i.test(error.message)) return { ok: false, error: 'Demasiados intentos. Esperá un minuto.' };
    return failure(error, 'No se pudo verificar el código.');
  }
  return { ok: true, data: undefined };
}

export async function signOut(): Promise<void> {
  await supabase?.auth.signOut();
}

// --- Movimientos ------------------------------------------------------------

function toRow(tx: Transaction) {
  return {
    id: tx.id,
    date: tx.date,
    type: tx.type,
    amount: tx.amount,
    category_id: tx.categoryId,
    category_name: tx.categoryName,
    subcategory: tx.subcategory || null,
    description: tx.description,
    payment_method: tx.paymentMethod,
    supplier_or_client: tx.supplierOrClient || null,
    receipt_number: tx.receiptNumber || null,
    created_at: new Date(tx.createdAt || Date.now()).toISOString(),
  };
}

function fromRow(item: any): Transaction {
  return {
    id: item.id,
    date: item.date,
    type: item.type,
    amount: Number(item.amount),
    categoryId: item.category_id || '',
    categoryName: item.category_name || '',
    subcategory: item.subcategory || undefined,
    description: item.description || '',
    paymentMethod: item.payment_method || 'efectivo',
    supplierOrClient: item.supplier_or_client || undefined,
    receiptNumber: item.receipt_number || undefined,
    createdAt: item.created_at ? new Date(item.created_at).getTime() : Date.now(),
  };
}

// Supabase devuelve como mucho 1000 filas por pedido: se lee de a páginas para no cortar el historial.
const PAGINA = 1000;

export async function fetchTransactionsFromSupabase(): Promise<Result<Transaction[]>> {
  if (!supabase) return { ok: false, error: 'La nube no está configurada.' };
  try {
    const todas: Transaction[] = [];
    for (let desde = 0; ; desde += PAGINA) {
      const { data, error } = await supabase
        .from('transactions')
        .select('*')
        .order('date', { ascending: false })
        .order('id', { ascending: true })
        .range(desde, desde + PAGINA - 1);
      if (error) return failure(error, 'No se pudieron leer los movimientos de la nube.');
      todas.push(...(data || []).map(fromRow));
      if (!data || data.length < PAGINA) break;
    }
    return { ok: true, data: todas };
  } catch (err) {
    return failure(err, 'No se pudieron leer los movimientos de la nube.');
  }
}

// --- Cola de cambios sin conexión -------------------------------------------
// Si no hay internet al guardar o borrar, el cambio queda en este equipo y se sube solo cuando
// vuelve la conexión. La cola es por usuario: nunca se sube a la cuenta de otra persona.

export type Pendiente = { tipo: 'guardar'; tx: Transaction } | { tipo: 'borrar'; id: string };

async function claveCola(): Promise<string | null> {
  const session = await getSession();
  return session ? `gastos-pendientes-nube:${session.user.id}` : null;
}

function leerCola(clave: string): Pendiente[] {
  try {
    const lista = JSON.parse(localStorage.getItem(clave) || '[]');
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

function guardarCola(clave: string, cola: Pendiente[]) {
  try {
    if (cola.length) localStorage.setItem(clave, JSON.stringify(cola));
    else localStorage.removeItem(clave);
  } catch {
    /* sin almacenamiento: no se puede encolar */
  }
}

async function encolar(op: Pendiente): Promise<boolean> {
  const clave = await claveCola();
  if (!clave) return false;
  const idDe = (x: Pendiente) => (x.tipo === 'guardar' ? x.tx.id : x.id);
  // Solo vale el último cambio de cada movimiento.
  guardarCola(clave, [...leerCola(clave).filter((x) => idDe(x) !== idDe(op)), op]);
  return true;
}

export async function leerPendientes(): Promise<Pendiente[]> {
  const clave = await claveCola();
  return clave ? leerCola(clave) : [];
}

/** Aplica sobre lo leído de la nube los cambios que todavía no se pudieron subir. */
export function aplicarPendientes(lista: Transaction[], cola: Pendiente[]): Transaction[] {
  let resultado = lista;
  for (const op of cola) {
    const id = op.tipo === 'guardar' ? op.tx.id : op.id;
    resultado = resultado.filter((t) => t.id !== id);
    if (op.tipo === 'guardar') resultado = [op.tx, ...resultado];
  }
  return resultado;
}

/** Sube lo que quedó en cola. Devuelve cuántos cambios siguen esperando. */
export async function subirPendientes(): Promise<number> {
  if (!supabase) return 0;
  const clave = await claveCola();
  if (!clave) return 0;
  let cola = leerCola(clave);
  while (cola.length) {
    const op = cola[0];
    try {
      const { error } = op.tipo === 'guardar'
        ? await supabase.from('transactions').upsert(toRow(op.tx))
        : await supabase.from('transactions').delete().eq('id', op.id);
      // Si sigue sin conexión o la sesión venció se corta y el cambio se conserva para reintentar;
      // otro rechazo definitivo se descarta.
      if (error && (failure(error, '').sinConexion || /JWT|not authenticated/i.test(error.message || ''))) break;
    } catch {
      break;
    }
    // Se relee la cola: puede haber entrado un cambio nuevo mientras se subía este, y no hay que pisarlo.
    const subido = JSON.stringify(op);
    cola = leerCola(clave).filter((x) => JSON.stringify(x) !== subido);
    guardarCola(clave, cola);
  }
  return cola.length;
}

const EN_COLA: Result = { ok: true, pendiente: true };

export async function syncTransactionToSupabase(tx: Transaction): Promise<Result> {
  if (!supabase) return { ok: true, data: undefined };
  let falla: Result;
  try {
    const { error } = await supabase.from('transactions').upsert(toRow(tx));
    if (!error) return { ok: true, data: undefined };
    falla = failure(error, 'No se pudo guardar el movimiento en la nube.');
  } catch (err) {
    falla = failure(err, 'No se pudo guardar el movimiento en la nube.');
  }
  if (falla.sinConexion && (await encolar({ tipo: 'guardar', tx }))) return EN_COLA;
  return falla;
}

export async function deleteTransactionFromSupabase(id: string): Promise<Result> {
  if (!supabase) return { ok: true, data: undefined };
  let falla: Result;
  try {
    const { error } = await supabase.from('transactions').delete().eq('id', id);
    if (!error) return { ok: true, data: undefined };
    falla = failure(error, 'No se pudo borrar el movimiento en la nube.');
  } catch (err) {
    falla = failure(err, 'No se pudo borrar el movimiento en la nube.');
  }
  if (falla.sinConexion && (await encolar({ tipo: 'borrar', id }))) return EN_COLA;
  return falla;
}

/**
 * Reemplaza todos los movimientos de la nube por la lista dada.
 * Primero sube los nuevos y recién después borra los que sobran: si algo falla a mitad de camino,
 * en la nube no se pierde nada (antes se borraba todo primero).
 */
export async function replaceAllTransactionsInSupabase(list: Transaction[]): Promise<Result> {
  if (!supabase) return { ok: true, data: undefined };
  try {
    // Borrado e inserción en una sola transacción del lado de la base (supabase/schema.sql):
    // si falla, los movimientos anteriores quedan intactos (IYG-HAL-14).
    const { error } = await supabase.rpc('replace_my_transactions', { nuevas: list.map(toRow) });
    if (error) return failure(error, 'No se pudieron reemplazar los movimientos en la nube. No se borró nada.');
    // Lo que estaba esperando conexión ya no corresponde: la lista nueva manda.
    const clave = await claveCola();
    if (clave) guardarCola(clave, []);
    return { ok: true, data: undefined };
  } catch (err) {
    return failure(err, 'No se pudieron reemplazar los movimientos en la nube. No se borró nada.');
  }
}

// --- Categorías (una fila de ajustes por usuario) ---------------------------

export async function fetchCategoriesFromSupabase(): Promise<Result<CategoryOption[] | null>> {
  if (!supabase) return { ok: true, data: null };
  try {
    const { data, error } = await supabase.from('user_settings').select('categories').maybeSingle();
    if (error) return failure(error, 'No se pudieron leer las categorías de la nube.');
    const cats = data?.categories;
    return { ok: true, data: Array.isArray(cats) && cats.length > 0 ? (cats as CategoryOption[]) : null };
  } catch (err) {
    return failure(err, 'No se pudieron leer las categorías de la nube.');
  }
}

export async function saveCategoriesToSupabase(categories: CategoryOption[]): Promise<Result> {
  if (!supabase) return { ok: true, data: undefined };
  try {
    const session = await getSession();
    if (!session) return { ok: false, error: 'Tu sesión venció. Volvé a iniciar sesión.' };
    const { error } = await supabase
      .from('user_settings')
      .upsert({ user_id: session.user.id, categories, updated_at: new Date().toISOString() });
    if (error) return failure(error, 'No se pudieron guardar las categorías en la nube.');
    return { ok: true, data: undefined };
  } catch (err) {
    return failure(err, 'No se pudieron guardar las categorías en la nube.');
  }
}
