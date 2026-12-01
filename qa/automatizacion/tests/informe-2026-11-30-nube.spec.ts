import { expect, test } from '../fixtures/nube';

/* Pruebas de regresión del «Informe de bugs — GER-MANIA» del 30/11/2026 que necesitan la nube (SIMULADA, ver
   fixtures/nube.ts): el guardado que tarda (A1) y el que el servidor rechaza (A4). */

const altas = (nube: { pedidosA(m: string, t: string): unknown[] }) => nube.pedidosA('POST', '/rest/v1/transactions');

test.describe('Informe 30/11 en la nube simulada', () => {
  test('IYG-INF-A1 mientras el guardado está en curso el botón queda deshabilitado y se envía un solo alta @nube @P0', async ({ nube, entrar }) => {
    const u = nube.usuario();
    const app = await entrar(u);
    let liberar!: () => void;
    const espera = new Promise<void>((r) => (liberar = r));
    nube.retener = (p) => (p.metodo === 'POST' && p.ruta.endsWith('/transactions') ? espera : undefined);

    await app.general.rapidoDescripcion.fill('TEST QA doble click');
    await app.general.rapidoMonto.fill('5');
    await app.general.rapidoGuardar.click();
    await expect(app.general.rapidoGuardar).toBeDisabled();
    await expect(app.general.rapidoGuardar).toHaveText('GUARDANDO…');
    // Más clics mientras guarda (forzados: el botón está deshabilitado) y un envío con Enter.
    await app.general.rapidoGuardar.click({ force: true });
    await app.general.rapidoGuardar.click({ force: true });
    await app.general.rapidoMonto.press('Enter');
    await expect(app.general.rapidoMonto, 'no se limpia hasta que la nube contesta').toHaveValue('5');
    expect(altas(nube), 'un solo pedido de alta').toHaveLength(1);

    liberar();
    await expect(app.general.rapidoExito).toBeVisible();
    await expect(app.general.rapidoMonto).toHaveValue('');
    expect(altas(nube)).toHaveLength(1);
    expect(nube.de(u.id).map((f) => f.description)).toEqual(['TEST QA doble click']);
    await expect(app.general.fila('TEST QA doble click')).toHaveCount(1);
  });

  test('IYG-INF-A1 el formulario completo tampoco duplica mientras guarda @nube @P0', async ({ nube, entrar }) => {
    const u = nube.usuario();
    const app = await entrar(u);
    let liberar!: () => void;
    const espera = new Promise<void>((r) => (liberar = r));
    nube.retener = (p) => (p.metodo === 'POST' && p.ruta.endsWith('/transactions') ? espera : undefined);

    await app.botonEgreso.click();
    await app.formulario.completar({ monto: '1500', categoria: 'Nafta', descripcion: 'Alta lenta' });
    await app.formulario.guardar.click();
    const boton = app.formulario.raiz.locator('#btn-submit-transaction');
    await expect(boton).toBeDisabled();
    await expect(boton).toHaveText('Guardando…');
    await boton.click({ force: true });
    await app.page.keyboard.press('Escape');
    await expect(app.formulario.raiz, 'no se cierra a mitad del guardado').toBeVisible();
    expect(altas(nube)).toHaveLength(1);

    liberar();
    await app.formulario.cerrado();
    expect(altas(nube)).toHaveLength(1);
    expect(nube.de(u.id).map((f) => [f.description, f.amount])).toEqual([['Alta lenta', 1500]]);
  });

  test('IYG-INF-A4 si la nube rechaza el alta, el formulario conserva lo cargado, dice el motivo y no aparece un movimiento fantasma @nube @P0', async ({ nube, entrar }) => {
    const u = nube.usuario();
    const app = await entrar(u);
    nube.fallar = (p) => (p.metodo === 'POST' && p.ruta.endsWith('/transactions') ? 400 : undefined);

    await test.step('carga rápida', async () => {
      await app.general.rapidoDescripcion.fill('Rechazado por la nube');
      await app.general.rapidoMonto.fill('250');
      await app.general.rapidoGuardar.click();
      await expect(app.general.rapidoError).toContainText('No se pudo guardar el movimiento en la nube');
      await expect(app.general.rapidoDescripcion).toHaveValue('Rechazado por la nube');
      await expect(app.general.rapidoMonto).toHaveValue('250');
      await expect(app.general.rapidoExito).toBeHidden();
      await expect(app.general.fila('Rechazado por la nube')).toHaveCount(0);
    });

    await test.step('formulario completo', async () => {
      await app.botonEgreso.click();
      await app.formulario.completar({ monto: '900', categoria: 'Nafta', descripcion: 'También rechazado', proveedor: 'YPF', comprobante: 'TK-1' });
      await app.formulario.guardar.click();
      await expect(app.formulario.errorGuardar).toContainText('No se pudo guardar el movimiento en la nube');
      await expect(app.formulario.raiz).toBeVisible();
      await expect(app.formulario.monto).toHaveValue('900');
      await expect(app.formulario.descripcion).toHaveValue('También rechazado');
      await expect(app.formulario.proveedor).toHaveValue('YPF');
      await expect(app.formulario.comprobante).toHaveValue('TK-1');
    });

    await test.step('cuando la nube vuelve a aceptar, el mismo formulario se guarda una sola vez', async () => {
      nube.fallar = undefined;
      await app.formulario.guardar.click();
      await app.formulario.cerrado();
      expect(nube.de(u.id).map((f) => f.description)).toEqual(['También rechazado']);
      await expect(app.general.fila('También rechazado')).toHaveCount(1);
    });
  });

  test('IYG-INF-A4 un monto fuera de rango ni siquiera llega a la nube @nube @P0', async ({ nube, entrar }) => {
    const u = nube.usuario();
    const app = await entrar(u);
    for (const monto of ['0.004', '1e-7', '99999999999999999999999']) {
      await app.general.rapidoMonto.fill(monto);
      await app.general.rapidoGuardar.click();
      await expect(app.general.rapidoError, `monto ${monto}`).toBeVisible();
    }
    expect(altas(nube), 'ningún pedido de alta').toHaveLength(0);
    expect(nube.de(u.id)).toHaveLength(0);
  });
});
