import { expect, test, type Fila, type NubeSimulada } from '../fixtures/nube';
import { Cola, cerrarSesion } from '../pages/nube.page';
import type { App } from '../pages/app.page';

/* Modo nube contra una Supabase SIMULADA (fixtures/nube.ts). Cubre lo que `d0c9ba1` dice arreglar (pérdida de datos al
   reemplazar, cola sin conexión, lectura por páginas, ids únicos) y la separación por cuenta. No prueba RLS, SQL ni
   correo: eso necesita un proyecto Supabase de pruebas (ver la evidencia). El esperado sale del propósito declarado
   del cambio y de RN-01: ningún cambio hecho por la persona se pierde en silencio. */

const fila = (id: string, extra: Partial<Fila> = {}): Omit<Fila, 'user_id'> => ({
  id, date: '2026-11-10', type: 'egreso', amount: 1000, category_id: 'nafta', category_name: 'Nafta',
  description: `Movimiento ${id}`, payment_method: 'efectivo', created_at: '2026-11-10T12:00:00.000Z', ...extra,
});
const mov = (id: string, extra: Record<string, unknown> = {}) => ({
  id, type: 'egreso', amount: 1000, date: '2026-11-10', categoryId: 'nafta', categoryName: 'Nafta',
  description: `Movimiento ${id}`, paymentMethod: 'efectivo', createdAt: 1790000000000, ...extra,
});
const ids = (n: number, p: string) => Array.from({ length: n }, (_, i) => `${p}${i + 1}`);

async function restaurar(app: App, mensajeFinal: string | RegExp, respaldo: unknown) {
  await app.abrirExportar();
  app.dialogos.limpiar();
  app.dialogos.aceptar();
  await app.exportar.elegir('respaldo.json', JSON.stringify(respaldo));
  await expect.poll(() => app.dialogos.textos.join('|')).toMatch(mensajeFinal);
}
const esperar = (nube: NubeSimulada, quien: string) =>
  expect.poll(() => nube.pedidos.filter((p) => p.usuario === quien).length, { message: 'la aplicación no llegó a hablar con la nube' }).toBeGreaterThan(0);

test.describe('Nube simulada: datos', () => {
  test('IYG-NUB-01 un alta sube una fila propia con un id que no se repite entre cuentas @nube @P0', async ({ nube, entrar }) => {
    const u = nube.usuario();
    const app = await entrar(u);
    await app.nuevoMovimiento({ tipo: 'egreso', categoria: 'Nafta', monto: '1234', descripcion: 'Alta en la nube' });
    await expect.poll(() => nube.de(u.id).length).toBe(1);
    const [subida] = nube.de(u.id);
    expect(subida.description).toBe('Alta en la nube');
    expect(Number(subida.amount)).toBe(1234);
    expect(subida.id, 'id con UUID (d0c9ba1)').toMatch(/^tx-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });

  test('IYG-NUB-02 restaurar un respaldo: si la subida falla, la nube conserva lo que tenía (IYG-HAL-14) @nube @P0', async ({ nube, entrar }) => {
    const u = nube.usuario();
    nube.sembrar(u.id, ids(5, 'viejo-').map((i) => fila(i)));
    const app = await entrar(u);
    await expect(async () => { await app.irA('history'); await expect(app.historial.filas).toHaveCount(5); }).toPass();
    nube.fallar = (p) => ((p.metodo === 'POST' && p.ruta.endsWith('/transactions')) || p.ruta.includes('/rpc/') ? 500 : undefined);
    await restaurar(app, /restaurada/, { transactions: ids(3, 'nuevo-').map((i) => mov(i)) });
    await expect.poll(() => nube.pedidos.filter((p) => p.metodo !== 'GET' && p.ruta.startsWith('/rest/v1')).length).toBeGreaterThan(0);
    await expect(app.avisoDeNube).toContainText(/No se pudieron/);
    expect(nube.idsDe(u.id), 'nada se borró ni se mezcló').toEqual(ids(5, 'viejo-').sort());
    await expect(app.historial.filas, 'la pantalla vuelve a mostrar lo que hay en la nube').toHaveCount(5);
  });

  test('IYG-NUB-03 restaurar un respaldo deja en la nube exactamente la lista del respaldo @nube @P0', async ({ nube, entrar }) => {
    const u = nube.usuario();
    nube.sembrar(u.id, [...ids(5, 'viejo-'), 'comun-1'].map((i) => fila(i)));
    const app = await entrar(u);
    await restaurar(app, /restaurada/, { transactions: [...ids(3, 'nuevo-'), 'comun-1'].map((i) => mov(i, { amount: 777 })) });
    await expect.poll(() => nube.idsDe(u.id)).toEqual([...ids(3, 'nuevo-'), 'comun-1'].sort());
    expect(nube.de(u.id).every((f) => Number(f.amount) === 777), 'las filas en común se actualizan').toBe(true);
  });

  test('IYG-NUB-04 restaurar: si falla a mitad de camino no se pierde nada de lo anterior (IYG-HAL-14) @nube @P0', async ({ nube, entrar }) => {
    const u = nube.usuario();
    nube.sembrar(u.id, ids(5, 'viejo-').map((i) => fila(i)));
    const app = await entrar(u);
    // El alta de lo nuevo y el borrado de lo sobrante son pedidos distintos en `main`; en el PR #7 es una sola función.
    nube.fallar = (p) => (p.metodo === 'DELETE' || p.ruta.includes('/rpc/') ? 500 : undefined);
    await restaurar(app, /restaurada/, { transactions: ids(3, 'nuevo-').map((i) => mov(i)) });
    await expect.poll(() => nube.pedidos.filter((p) => p.metodo === 'DELETE' || p.ruta.includes('/rpc/')).length).toBeGreaterThan(0);
    await expect(app.avisoDeNube).toContainText(/No se pudieron/);
    const quedan = nube.idsDe(u.id);
    for (const viejo of ids(5, 'viejo-')) expect(quedan, `se perdió ${viejo}`).toContain(viejo);
    test.info().annotations.push({ type: 'observado', description: `filas en la nube tras el fallo: ${quedan.length} (5 anteriores + ${quedan.length - 5} del respaldo)` });
  });

  test('IYG-NUB-05 el historial lee todos los movimientos aunque el servidor corte en 1000 por pedido (IYG-HAL-58) @nube @P0', async ({ nube, entrar }) => {
    const u = nube.usuario();
    nube.sembrar(u.id, ids(1500, 'mov-').map((i, n) => fila(i, { date: `2026-11-${String((n % 28) + 1).padStart(2, '0')}` })));
    const app = await entrar(u);
    await app.irA('history');
    await expect(app.historial.filas).toHaveCount(1500, { timeout: 15_000 });
    expect(nube.pedidosA('GET', '/transactions').filter((p) => p.consulta.get('select') === '*').length).toBeGreaterThanOrEqual(2);
  });

  test('IYG-NUB-11 restaurar un respaldo con un id que ya tiene otra cuenta no pisa lo de la otra cuenta @nube @P1', async ({ nube, entrar }) => {
    const u1 = nube.usuario();
    const u2 = nube.usuario();
    nube.sembrar(u1.id, [fila('propio-1')]);
    nube.sembrar(u2.id, [fila('tx-1', { description: 'De la otra cuenta' })]);
    const app = await entrar(u1);
    await restaurar(app, /restaurada/, { transactions: [mov('tx-1'), mov('tx-2')] });
    await expect.poll(() => nube.pedidos.filter((p) => p.metodo !== 'GET' && p.ruta.startsWith('/rest/v1')).length).toBeGreaterThan(0);
    await expect(app.avisoDeNube).toBeVisible();
    expect(nube.de(u2.id).map((f) => [f.id, f.description]), 'la otra cuenta queda intacta').toEqual([['tx-1', 'De la otra cuenta']]);
    expect(nube.idsDe(u1.id), 'esta cuenta tampoco pierde lo suyo').toContain('propio-1');
    test.info().annotations.push({ type: 'observado', description: `aviso al usuario: «${(await app.avisoDeNube.innerText()).trim()}»` });
  });
});

test.describe('Nube simulada: sin conexión', () => {
  test('IYG-NUB-06 un alta sin conexión queda en cola y se sube sola al volver internet @nube @P0', async ({ nube, entrar, page }) => {
    const u = nube.usuario();
    const app = await entrar(u);
    const cola = new Cola(page);
    nube.sinConexion = true;
    await app.nuevoMovimiento({ tipo: 'egreso', categoria: 'Nafta', monto: '4321', descripcion: 'Alta sin conexión' });
    await expect(app.avisoDeNube).toContainText('Sin conexión: el cambio quedó guardado en este equipo');
    expect((await cola.de(u.id)).map((c) => [c.tipo, c.tx.description])).toEqual([['guardar', 'Alta sin conexión']]);
    expect(nube.de(u.id)).toHaveLength(0);
    nube.sinConexion = false;
    await cola.volverInternet();
    await expect.poll(() => nube.de(u.id).map((f) => f.description)).toEqual(['Alta sin conexión']);
    await expect.poll(() => cola.de(u.id)).toEqual([]);
    await app.irA('history');
    await expect(app.historial.fila('Alta sin conexión').raiz, 'el movimiento sigue en pantalla').toHaveCount(1);
  });

  test('IYG-NUB-07 un borrado sin conexión queda en cola y se aplica al volver internet @nube @P0', async ({ nube, entrar, page }) => {
    const u = nube.usuario();
    nube.sembrar(u.id, [fila('a', { description: 'Se queda' }), fila('b', { description: 'Se borra' })]);
    const app = await entrar(u);
    const cola = new Cola(page);
    await app.irA('history');
    await expect(app.historial.filas).toHaveCount(2);
    nube.sinConexion = true;
    app.dialogos.aceptar();
    await app.historial.fila('Se borra').eliminar.click();
    await expect(app.historial.filas).toHaveCount(1);
    expect(await cola.de(u.id)).toEqual([{ tipo: 'borrar', id: 'b' }]);
    expect(nube.idsDe(u.id)).toEqual(['a', 'b']);
    nube.sinConexion = false;
    await cola.volverInternet();
    await expect.poll(() => nube.idsDe(u.id)).toEqual(['a']);
    await expect.poll(() => cola.de(u.id)).toEqual([]);
  });

  test('IYG-NUB-08 un cambio en cola que el servidor rechaza por sesión vencida no se descarta en silencio @nube @P0', async ({ nube, entrar, page }) => {
    const u = nube.usuario();
    const app = await entrar(u);
    const cola = new Cola(page);
    nube.sinConexion = true;
    await app.nuevoMovimiento({ tipo: 'egreso', categoria: 'Nafta', monto: '999', descripcion: 'Cambio que no debe perderse' });
    expect(await cola.de(u.id)).toHaveLength(1);
    nube.sinConexion = false;
    nube.jwtVencido = true;
    const antes = nube.pedidosA('POST', '/transactions').length;
    const lecturas = nube.pedidosA('GET', '/transactions').length;
    await cola.volverInternet();
    await expect.poll(() => nube.pedidosA('POST', '/transactions').length).toBeGreaterThan(antes);
    await expect.poll(() => nube.pedidosA('GET', '/transactions').length).toBeGreaterThan(lecturas);
    // Resultado esperado: sigue esperando (la sesión se renueva y se sube) o se avisa qué se descartó.
    expect(await cola.de(u.id), 'el cambio se borró de la cola sin haberse subido').toHaveLength(1);
    nube.jwtVencido = false;
    await cola.volverInternet();
    await expect.poll(() => nube.de(u.id).map((f) => f.description)).toEqual(['Cambio que no debe perderse']);
  });

  test('IYG-NUB-09 un cambio hecho mientras se sube la cola no se pierde @nube @P0', async ({ nube, entrar, page }) => {
    const u = nube.usuario();
    const app = await entrar(u);
    const cola = new Cola(page);
    nube.sinConexion = true;
    await app.nuevoMovimiento({ tipo: 'egreso', categoria: 'Nafta', monto: '100', descripcion: 'QA A' });
    expect(await cola.de(u.id)).toHaveLength(1);
    nube.sinConexion = false;
    let liberar!: () => void;
    const compuerta = new Promise<void>((r) => (liberar = r));
    const esA = (p: { metodo: string; ruta: string; cuerpo: any }) => p.metodo === 'POST' && p.ruta.endsWith('/transactions') && p.cuerpo?.description === 'QA A';
    const esB = (p: { metodo: string; ruta: string; cuerpo: any }) => p.metodo === 'POST' && p.ruta.endsWith('/transactions') && p.cuerpo?.description === 'QA B';
    nube.retener = (p) => (esA(p) ? compuerta : undefined);
    nube.fallar = (p) => (esB(p) ? 'cortar' : undefined);
    const lecturas = nube.pedidosA('GET', '/transactions').length;
    await cola.volverInternet(); // empieza a subir A y queda retenido
    await expect.poll(() => nube.pedidos.filter(esA).length).toBe(2); // el intento sin conexión y el retenido
    await app.nuevoMovimiento({ tipo: 'egreso', categoria: 'Nafta', monto: '200', descripcion: 'QA B' }); // se cae la conexión justo ahora
    await expect.poll(async () => (await cola.de(u.id)).map((c) => c.tx?.description)).toEqual(['QA A', 'QA B']);
    liberar();
    await expect.poll(() => nube.pedidosA('GET', '/transactions').length).toBeGreaterThan(lecturas);
    await expect.poll(() => nube.de(u.id).map((f) => f.description)).toEqual(['QA A']);
    expect((await cola.de(u.id)).map((c) => c.tx?.description), 'B sigue esperando para subirse').toEqual(['QA B']);
    await app.irA('history');
    await expect(app.historial.fila('QA B').raiz, 'B sigue en pantalla').toHaveCount(1);
  });

  test('IYG-NUB-10 la cola de una cuenta no se sube a otra cuenta @nube @P0', async ({ nube, entrar, ingreso, page }) => {
    const u1 = nube.usuario();
    const u2 = nube.usuario();
    const app = await entrar(u1);
    const cola = new Cola(page);
    nube.sinConexion = true;
    await app.nuevoMovimiento({ tipo: 'egreso', categoria: 'Nafta', monto: '300', descripcion: 'De la cuenta uno' });
    expect(await cola.de(u1.id)).toHaveLength(1);
    nube.sinConexion = false;
    await cerrarSesion(page).click();
    await ingreso.iniciarSesion(u2.email, u2.password);
    await expect(page.locator('header h1')).toBeVisible();
    await cola.volverInternet();
    await expect.poll(() => nube.pedidos.filter((p) => p.usuario === u2.email && p.metodo === 'GET').length).toBeGreaterThan(0);
    expect(nube.de(u2.id), 'nada de la cuenta uno se sube a la cuenta dos').toHaveLength(0);
    expect(nube.de(u1.id)).toHaveLength(0);
    expect(await cola.de(u1.id), 'la cola de la cuenta uno sigue intacta').toHaveLength(1);
  });

  test('IYG-NUB-12 restaurar un respaldo sin conexión: se registra lo observado @nube @P2', async ({ nube, entrar }) => {
    const u = nube.usuario();
    nube.sembrar(u.id, ids(2, 'viejo-').map((i) => fila(i)));
    const app = await entrar(u);
    await app.irA('history');
    await expect(app.historial.filas).toHaveCount(2);
    nube.sinConexion = true;
    await restaurar(app, /restaurada/, { transactions: ids(3, 'nuevo-').map((i) => mov(i)) });
    await expect(app.avisoDeNube).toBeVisible();
    const aviso = (await app.avisoDeNube.innerText()).trim();
    nube.sinConexion = false;
    await app.page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect.poll(() => nube.pedidosA('GET', '/transactions').length).toBeGreaterThan(1);
    await app.irA('history');
    test.info().annotations.push({ type: 'observado', description: `aviso al restaurar sin conexión: «${aviso}»; al volver internet la pantalla muestra ${await app.historial.filas.count()} movimientos y la nube tiene ${nube.de(u.id).length} (el respaldo traía 3, había 2)` });
  });
});

test.describe('Nube simulada: cuentas', () => {
  test('IYG-NUB-13 lo que aprende Golondrina no pasa de una cuenta a otra (IYG-HAL-01) @nube @P1', async ({ nube, entrar, ingreso, page }) => {
    const u1 = nube.usuario();
    const u2 = nube.usuario();
    const app = await entrar(u1);
    const cola = new Cola(page);
    await app.nuevoMovimiento({ tipo: 'egreso', categoria: 'Nafta', monto: '500', descripcion: 'Aprende la cuenta uno' });
    const clavesU1 = await cola.clavesDeGolondrina();
    await cerrarSesion(page).click();
    await ingreso.iniciarSesion(u2.email, u2.password);
    await expect(page.locator('header h1')).toBeVisible();
    const habitosDeU1 = (m: any) => JSON.stringify(m ?? {}).includes('registrar-egreso');
    const memorias = await Promise.all((await cola.clavesDeGolondrina()).map((k) => cola.memoriaDeGolondrina(k)));
    expect(clavesU1.length, 'la cuenta uno dejó memoria').toBeGreaterThan(0);
    // Una cuenta nueva no debe ver los hábitos de otra: se cuenta cuántas memorias con el hábito hay y de quién son.
    const conHabito = (await cola.clavesDeGolondrina()).filter((_, i) => habitosDeU1(memorias[i]));
    expect(conHabito.every((k) => k.includes(u1.id)), `la memoria con hábitos de la cuenta uno debe estar bajo su propia clave; claves: ${conHabito.join(', ')}`).toBe(true);
  });
});
