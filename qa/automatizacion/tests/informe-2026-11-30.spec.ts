import { readFileSync } from 'node:fs';
import { expect, test } from '../fixtures/app';
import { ds01, F, type Mov } from '../data/ds';
import type { App } from '../pages/app.page';

/* Pruebas de regresión del «Informe de bugs — GER-MANIA» del 30/11/2026 (modo local).
   Cada prueba lleva el ID del informe (A1…A5, M1…M10, B1…B12, I5). Las que necesitan la nube (el POST que tarda o
   que el servidor rechaza) están en informe-2026-11-30-nube.spec.ts. */

const BAJA = { width: 1366, height: 551 }; // notebook con zoom: el alto del informe
const MEDIANA = { width: 980, height: 543 };
const CELULAR = { width: 375, height: 540 };
const largo = (n: number) => 'TESTQAlargo'.padEnd(n, 'x');

/* En pantallas angostas el menú lateral está fuera de la pantalla: se navega con la barra inferior. */
const irAbajo = (app: App, vista: 'dashboard' | 'daily' | 'categories' | 'history') => app.page.locator(`#mobile-nav-${vista}`).click();

/* Hace `veces` clics seguidos en el mismo instante (más rápido que cualquier doble clic real). */
const clicsSeguidos = (app: App, selector: string, veces: number) =>
  app.page.evaluate(({ s, n }) => { const b = document.querySelector<HTMLButtonElement>(s)!; for (let i = 0; i < n; i++) b.click(); }, { s: selector, n: veces });

/* Todos los botones «Eliminar» visibles quedan a la izquierda del botón flotante del asistente. */
async function eliminarLibreDelAsistente(app: App) {
  const lanzador = (await app.golondrina.lanzador.boundingBox())!;
  const botones = app.page.locator('main').getByTitle('Eliminar').filter({ visible: true });
  await expect(botones.first(), 'hay movimientos en pantalla').toBeVisible();
  const cuantos = await botones.count();
  expect(cuantos, 'hay movimientos en pantalla').toBeGreaterThan(0);
  for (let i = 0; i < cuantos; i++) {
    const caja = (await botones.nth(i).boundingBox())!;
    expect(caja.x + caja.width, `el botón Eliminar n.º ${i + 1} no queda debajo del asistente`).toBeLessThanOrEqual(lanzador.x);
  }
}

test.describe('Informe 30/11: severidad alta', () => {
  test('IYG-INF-A1 tres clics seguidos en «Guardar registro» crean un solo movimiento @P0', async ({ app }) => {
    const antes = (await app.guardados()).length;
    await app.general.rapidoDescripcion.fill('TEST QA doble click');
    await app.general.rapidoMonto.fill('5');
    await clicsSeguidos(app, 'form button[type="submit"]', 3);
    await expect(app.general.rapidoExito).toBeVisible();
    const nuevos = (await app.guardados()).filter((t) => t.description === 'TEST QA doble click');
    expect(nuevos, 'un solo movimiento').toHaveLength(1);
    expect((await app.guardados()).length).toBe(antes + 1);
  });

  test('IYG-INF-A1 tres clics seguidos en «Registrar Movimiento» y en «Guardar Cambios» no duplican @P0', async ({ app }) => {
    await app.botonEgreso.click();
    await app.formulario.completar({ monto: '7', categoria: 'Nafta', descripcion: 'Doble clic en el formulario' });
    await clicsSeguidos(app, '#btn-submit-transaction', 3);
    await app.formulario.cerrado();
    expect((await app.guardados()).filter((t) => t.description === 'Doble clic en el formulario')).toHaveLength(1);

    const total = (await app.guardados()).length;
    await app.general.fila('Doble clic en el formulario').getByTitle('Editar').click();
    await app.formulario.monto.fill('8');
    await clicsSeguidos(app, '#btn-submit-transaction', 3);
    await app.formulario.cerrado();
    const guardados = await app.guardados();
    expect(guardados.length, 'editar no agrega movimientos').toBe(total);
    expect(guardados.filter((t) => t.description === 'Doble clic en el formulario').map((t) => t.amount)).toEqual([8]);
  });

  test.describe('pantalla baja (1366 × 551)', () => {
    test.use({ viewport: BAJA });

    test('IYG-INF-A2 «Exportar & Respaldos» y «Restablecer Datos» entran en pantalla y se pueden cerrar @P0', async ({ app }) => {
      const alto = BAJA.height;
      for (const [abrir, titulo] of [
        [() => app.abrirExportar(), app.exportar.titulo],
        [() => app.abrirReinicio(), app.reinicio.titulo],
      ] as const) {
        await abrir();
        const ventana = app.page.getByRole('dialog').filter({ has: titulo });
        const caja = (await ventana.boundingBox())!;
        expect(caja.y, 'el borde superior queda dentro de la pantalla').toBeGreaterThanOrEqual(0);
        expect(caja.y + caja.height, 'el borde inferior queda dentro de la pantalla').toBeLessThanOrEqual(alto);
        await expect(titulo).toBeInViewport();
        const x = ventana.getByRole('button', { name: 'Cerrar ventana' });
        await expect(x).toBeInViewport();
        // El contenido que no entra se alcanza con scroll dentro de la ventana.
        const ultimo = ventana.getByRole('button').filter({ hasText: /Restablecer/ }).last();
        await ultimo.scrollIntoViewIfNeeded();
        await expect(ultimo).toBeInViewport();
        await x.click();
        await expect(titulo).toBeHidden();
      }
    });

    test('IYG-INF-A2 IYG-INF-M2 Escape y el clic en el fondo cierran las ventanas y el foco vuelve al botón que las abrió @P0', async ({ app }) => {
      const exportar = app.barra.getByRole('button', { name: 'Exportar & Respaldos' });
      await exportar.click();
      await expect(app.exportar.titulo).toBeVisible();
      await app.page.keyboard.press('Escape');
      await expect(app.exportar.titulo).toBeHidden();
      await expect(exportar, 'el foco vuelve al botón del menú').toBeFocused();

      await app.abrirReinicio();
      await app.reinicio.vaciar.click();
      await expect(app.reinicio.confirmaVaciar).toBeVisible();
      await app.page.keyboard.press('Escape');
      await expect(app.reinicio.confirmaVaciar, 'el primer Escape cancela la confirmación').toBeHidden();
      await expect(app.reinicio.titulo).toBeVisible();
      await app.page.keyboard.press('Escape');
      await expect(app.reinicio.titulo).toBeHidden();
      expect((await app.guardados()).length, 'no se borró nada').toBe(ds01.length);

      await app.abrirExportar();
      await app.page.mouse.click(5, 5); // fondo oscuro
      await expect(app.exportar.titulo).toBeHidden();

      await app.botonEgreso.click();
      await app.formulario.abierto();
      await app.page.keyboard.press('Escape');
      await app.formulario.cerrado();
      await expect(app.botonEgreso).toBeFocused();
    });

    test('IYG-INF-M7 con la pantalla baja se llega a todas las opciones del menú lateral @P1', async ({ app }) => {
      for (const nombre of ['Dashboard', 'Todos los Movimientos', 'Exportar & Respaldos', 'Restablecer Datos']) {
        const opcion = app.barra.getByRole('button', { name: nombre, exact: true });
        await opcion.scrollIntoViewIfNeeded();
        await expect(opcion, nombre).toBeInViewport({ ratio: 1 });
      }
      // El recuadro de balance ya no le quita lugar al menú: hace scroll con él.
      await app.balanceMensual.scrollIntoViewIfNeeded();
      await expect(app.balanceMensual).toBeInViewport();
    });

    test('IYG-INF-M6 con una ventana abierta el asistente queda detrás y su panel no supera la pantalla @P1', async ({ app }) => {
      await app.golondrina.abrir();
      const panel = (await app.golondrina.panel.boundingBox())!;
      expect(panel.y, 'el encabezado del panel no se corta arriba').toBeGreaterThanOrEqual(0);
      const encabezado = (await app.page.locator('header').first().boundingBox())!;
      expect(panel.y, 'el panel no tapa los botones del encabezado').toBeGreaterThanOrEqual(encabezado.y + encabezado.height);

      await app.botonEgreso.click();
      await app.formulario.abierto();
      await expect(app.page.locator('golondrina-asistente'), 'el asistente no recibe foco ni clics').toHaveAttribute('inert', '');
      // La X del formulario se puede usar aunque el panel haya quedado abierto.
      await app.formulario.cerrar.click();
      await app.formulario.cerrado();
      await expect(app.page.locator('golondrina-asistente')).not.toHaveAttribute('inert', '');
      await expect(app.golondrina.panel).toBeVisible();
    });
  });

  test.describe('ancho mediano (980 × 543)', () => {
    test.use({ viewport: MEDIANA });

    test('IYG-INF-A3 el botón del asistente no tapa «Eliminar» en Registro por Día, Vista General ni Historial @P0', async ({ app }) => {
      await eliminarLibreDelAsistente(app);
      await irAbajo(app, 'daily');
      await expect(app.dia.detalle).toBeVisible();
      await app.dia.fecha.fill(F.ayer);
      await eliminarLibreDelAsistente(app);
      await irAbajo(app, 'history');
      await eliminarLibreDelAsistente(app);
    });

    test('IYG-INF-B10 en el Historial «Egreso» no cae solo a otra línea y «Restablecer Datos» está lejos de «Descargar Excel» @P2', async ({ app }) => {
      await irAbajo(app, 'history');
      const main = app.page.locator('#cuerpo-de-vista');
      const descargar = (await main.getByRole('button', { name: 'Descargar Excel (CSV)' }).boundingBox())!;
      const ingreso = (await main.getByRole('button', { name: 'Ingreso', exact: true }).boundingBox())!;
      const egreso = (await main.getByRole('button', { name: 'Egreso', exact: true }).boundingBox())!;
      expect(egreso.y, 'Ingreso y Egreso en la misma línea').toBe(ingreso.y);
      expect(descargar.y, 'los tres botones en la misma línea').toBe(ingreso.y);
      await app.historial.botonVaciar.scrollIntoViewIfNeeded();
      const restablecer = (await app.historial.botonVaciar.boundingBox())!;
      const descargarAhora = (await main.getByRole('button', { name: 'Descargar Excel (CSV)' }).boundingBox())!;
      expect(Math.abs(restablecer.y - descargarAhora.y), 'no están pegados').toBeGreaterThan(150);
    });
  });

  test.describe('celular (375 × 540)', () => {
    test.use({ viewport: CELULAR });

    test('IYG-INF-A3 en celular el botón del asistente no tapa «Eliminar» en el Historial ni en Registro por Día @P0', async ({ app }) => {
      await irAbajo(app, 'history');
      await eliminarLibreDelAsistente(app);
      await irAbajo(app, 'daily');
      await expect(app.dia.detalle).toBeVisible();
      await app.dia.fecha.fill(F.ayer);
      await eliminarLibreDelAsistente(app);
    });

    test('IYG-INF-A5 en celular un concepto de 3.000 caracteres no ensancha las tarjetas @P0', async ({ abrir }) => {
      const app = await abrir([...ds01, { ...ds01[6], id: 'largo', description: largo(3000), createdAt: 1790000000099 }]);
      await irAbajo(app, 'history');
      const desborde = await app.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(desborde, 'la página no hace scroll horizontal').toBeLessThanOrEqual(0);
      await eliminarLibreDelAsistente(app);
    });
  });

  test('IYG-INF-A4 montos que la base rechaza (0.004, 1e-7, enormes, 3 decimales) no se aceptan y el formulario conserva lo cargado @P0', async ({ app }) => {
    const antes = await app.guardadosCrudo();
    await test.step('carga rápida', async () => {
      await app.general.rapidoDescripcion.fill('No debe perderse');
      for (const [monto, aviso] of [
        ['0.004', 'El monto mínimo es $ 0,01.'],
        ['1e-7', /solo con números/],
        ['1e3', /solo con números/],
        ['99999999999999999999999', /demasiado grande/],
        ['100.555', 'El monto puede tener hasta 2 decimales.'],
      ] as const) {
        await app.general.rapidoMonto.fill(monto);
        await app.general.rapidoGuardar.click();
        await expect(app.general.rapidoError, `monto ${monto}`).toHaveText(aviso);
        await expect(app.general.rapidoDescripcion, 'el concepto sigue cargado').toHaveValue('No debe perderse');
        await expect(app.general.rapidoMonto, 'el monto sigue cargado').toHaveValue(monto);
        await expect(app.general.rapidoExito).toBeHidden();
      }
    });
    await test.step('formulario completo', async () => {
      await app.botonEgreso.click();
      await app.formulario.completar({ categoria: 'Nafta', descripcion: 'Tampoco debe perderse', proveedor: 'YPF' });
      for (const [monto, aviso] of [
        ['0.004', 'El monto mínimo es $ 0,01.'],
        ['1e-7', /solo con números/],
        ['99999999999999999999999', /demasiado grande/],
      ] as const) {
        await app.formulario.monto.fill(monto);
        await app.formulario.guardar.click();
        await expect(app.formulario.errorMonto, `monto ${monto}`).toHaveText(aviso);
        await expect(app.formulario.raiz).toBeVisible();
        await expect(app.formulario.descripcion).toHaveValue('Tampoco debe perderse');
        await expect(app.formulario.proveedor).toHaveValue('YPF');
      }
    });
    expect(await app.guardadosCrudo(), 'no se guardó nada').toBe(antes);
    expect(app.dialogos.mensajes, 'sin diálogos').toEqual([]);
  });

  test('IYG-INF-A5 un concepto de 3.000 caracteres sin espacios no ensancha las tablas y los campos tienen largo máximo @P0', async ({ abrir }) => {
    const raro: Mov = { ...ds01[6], id: 'largo', description: largo(3000), subcategory: largo(300), supplierOrClient: largo(300), receiptNumber: largo(300), date: F.dia, createdAt: 1790000000099 };
    const app = await abrir([...ds01, raro]);
    const sinDesborde = async (donde: string) => {
      const tabla = app.page.locator('main table').first();
      await expect(tabla).toBeVisible();
      const [ancho, contenedor] = await tabla.evaluate((t) => [t.scrollWidth, t.parentElement!.clientWidth]);
      expect(ancho, `${donde}: la tabla entra en su contenedor`).toBeLessThanOrEqual(contenedor + 1);
      await expect(app.page.locator('main').getByTitle('Eliminar').filter({ visible: true }).first(), `${donde}: las acciones se alcanzan sin scroll horizontal`).toBeInViewport();
    };
    await sinDesborde('Vista General');
    await app.irA('history');
    await sinDesborde('Historial');
    await app.irA('daily');
    await expect(app.dia.tacho('TESTQAlargo')).toBeInViewport();

    await app.irA('dashboard');
    await expect(app.general.rapidoDescripcion).toHaveAttribute('maxlength', '200');
    await app.botonEgreso.click();
    await expect(app.formulario.descripcion).toHaveAttribute('maxlength', '200');
    await expect(app.formulario.subcategoriaPropia).toHaveAttribute('maxlength', '60');
    await expect(app.formulario.proveedor).toHaveAttribute('maxlength', '80');
    await expect(app.formulario.comprobante).toHaveAttribute('maxlength', '40');
    await app.formulario.descripcion.fill(largo(500));
    await expect(app.formulario.descripcion).toHaveValue(largo(200));
  });
});

test.describe('Informe 30/11: severidad media', () => {
  test('IYG-INF-M1 eliminar pide confirmación con un diálogo propio, no con confirm() del navegador @P1', async ({ app }) => {
    app.dialogos.cancelar();
    await app.general.fila('Venta del dia').getByTitle('Eliminar').click();
    await expect.poll(() => app.dialogos.mensajes).toEqual([{ tipo: 'confirm', texto: '¿Estás seguro de que deseas eliminar este registro?' }]);
    await expect(app.general.fila('Venta del dia')).toHaveCount(1);
    app.dialogos.aceptar();
    await app.general.fila('Venta del dia').getByTitle('Eliminar').click();
    await expect(app.general.fila('Venta del dia')).toHaveCount(0);
    expect(app.dialogos.mensajes.every((m) => !m.tipo.startsWith('nativo')), 'ningún diálogo nativo').toBe(true);
  });

  test('IYG-INF-M3 el mes del encabezado y el día de Registro por Día van juntos; en el Historial el selector no aparece @P1', async ({ app }) => {
    await app.irA('daily');
    await app.dia.fecha.fill('2026-11-30');
    await app.dia.siguiente.click();
    await expect(app.dia.fecha).toHaveValue('2026-12-01');
    await expect(app.mes).toHaveText('Diciembre de 2026');
    await app.mesAnterior.click();
    await expect(app.mes).toHaveText('Noviembre de 2026');
    await expect(app.dia.fecha, 'el día vuelve a noviembre').toHaveValue(F.dia);
    await expect(app.dia.calendarioMes).toHaveText('2026-11');
    await app.mesAnterior.click();
    await expect(app.dia.fecha, 'mismo número de día en el mes elegido').toHaveValue('2026-10-19');
    await expect(app.dia.calendarioMes).toHaveText('2026-10');
    await app.dia.fecha.fill('2026-10-31');
    await app.mesAnterior.click();
    await expect(app.dia.fecha, 'septiembre tiene 30 días').toHaveValue('2026-09-30');

    await app.irA('history');
    await expect(app.mesAnterior).toHaveCount(0);
    await expect(app.mesSiguiente).toHaveCount(0);
  });

  test('IYG-INF-M4 las tarjetas del día dicen «Hoy» solo cuando el día elegido es hoy @P1', async ({ app }) => {
    await app.irA('daily');
    await expect(app.dia.tituloIngresos).toHaveText('Ingresos Hoy');
    await expect(app.dia.tituloEgresos).toHaveText('Egresos Hoy');
    await app.dia.anterior.click();
    await expect(app.dia.tituloIngresos).toHaveText('Ingresos del Día');
    await expect(app.dia.tituloEgresos).toHaveText('Egresos del Día');
    await expect(app.dia.ingresos).toHaveText('$ 20.000');
  });

  test('IYG-INF-M5 una fecha futura pide confirmación y una fecha fuera de rango se rechaza @P1', async ({ app }) => {
    const antes = await app.guardadosCrudo();
    await app.botonIngreso.click();
    await app.formulario.completar({ monto: '777', fecha: '2031-05-20', categoria: 'Ventas en Feria', descripcion: 'TEST QA fecha futura' });
    await app.formulario.guardar.click();
    await expect(app.formulario.errorFecha).toHaveText('La fecha no puede estar a más de un año de hoy.');
    await app.formulario.fecha.fill('1999-12-31');
    await app.formulario.guardar.click();
    await expect(app.formulario.errorFecha).toHaveText('La fecha no puede ser anterior al 01/01/2000.');
    expect(await app.guardadosCrudo()).toBe(antes);

    await app.formulario.fecha.fill('2027-05-20');
    app.dialogos.cancelar();
    await app.formulario.guardar.click();
    await expect.poll(() => app.dialogos.textos).toEqual(['Vas a registrar este movimiento con fecha 20/05/2027, que todavía no llegó. ¿Es correcto?']);
    await expect(app.formulario.raiz, 'al cancelar, el formulario sigue abierto con lo cargado').toBeVisible();
    await expect(app.formulario.descripcion).toHaveValue('TEST QA fecha futura');
    expect(await app.guardadosCrudo()).toBe(antes);

    app.dialogos.aceptar();
    await app.formulario.guardar.click();
    await app.formulario.cerrado();
    expect((await app.guardados()).find((t) => t.description === 'TEST QA fecha futura').date).toBe('2027-05-20');
    await expect(app.formulario.fecha).toHaveCount(0);
  });

  test('IYG-INF-M9 IYG-INF-M8 IYG-INF-B8 el CSV del mes y el completo tienen nombres distintos, llevan BOM y exportan la etiqueta del medio de pago @P1', async ({ app }) => {
    await app.abrirExportar();
    const mes = await app.exportar.descargar(app.exportar.mes);
    const completo = await app.exportar.descargar(app.exportar.completo);
    expect(mes.suggestedFilename()).toBe('registro_ingresos_egresos_2026-11.csv');
    expect(completo.suggestedFilename()).toBe(`registro_ingresos_egresos_completo_${F.dia}.csv`);
    const bytes = readFileSync((await completo.path())!);
    expect([...bytes.subarray(0, 3)], 'BOM UTF-8 al principio del archivo').toEqual([0xef, 0xbb, 0xbf]);
    const texto = bytes.toString('utf8');
    expect(texto).toContain('"Transferencia"');
    expect(texto).toContain('"Mercado Pago"');
    expect(texto).toContain('"Tarjeta de Débito"');
    expect(texto, 'no sale el valor interno').not.toMatch(/"(transferencia|mercado_pago|tarjeta_debito|efectivo)"/);

    await app.exportar.cerrar.click();
    await app.irA('history');
    const desdeHistorial = await app.exportar.descargar(app.page.getByRole('button', { name: 'Descargar Excel (CSV)' }));
    expect(desdeHistorial.suggestedFilename()).toBe(`registro_ingresos_egresos_completo_${F.dia}.csv`);
  });

  test('IYG-INF-M10 al cambiar de vista se empieza desde arriba @P2', async ({ app }) => {
    await app.page.setViewportSize(BAJA);
    await app.irA('categories');
    await expect(app.categorias.egresos).toBeVisible();
    const cuerpo = app.page.locator('#cuerpo-de-vista');
    await cuerpo.evaluate((c) => c.scrollTo(0, c.scrollHeight));
    expect(await cuerpo.evaluate((c) => c.scrollTop)).toBeGreaterThan(0);
    await app.irA('history');
    await expect.poll(() => cuerpo.evaluate((c) => c.scrollTop)).toBe(0);
    await expect(app.page.getByRole('heading', { name: 'Historial de Movimientos', level: 2 })).toBeInViewport();
  });
});

test.describe('Informe 30/11: severidad baja', () => {
  test('IYG-INF-B1 IYG-INF-B9 «1 registro de egreso», «Sin egresos» y gráfico con estado vacío propio @P2', async ({ abrir }) => {
    const app = await abrir([ds01[7]]); // un solo egreso, en noviembre
    await expect(app.general.nota('Egresos del Mes')).toHaveText('1 registro de egreso');
    await expect(app.general.graficoVacio.first()).toBeVisible();
    await app.irAMes('2026-09');
    await expect(app.general.nota('Egresos del Mes')).toHaveText('Sin egresos');
    await expect(app.general.nota('Ingresos del Mes')).toHaveText('Sin ingresos');
    await expect(app.general.graficoSinDatos).toContainText('Todavía no hay movimientos en este mes');
    await expect(app.general.graficoVacio, 'sin ejes de $1 a $4').toHaveCount(0);
  });

  test('IYG-INF-B2 IYG-INF-B3 la fecha larga lleva mayúscula solo al principio y los porcentajes usan coma @P2', async ({ app }) => {
    await expect(app.general.nota('Ingresos del Mes')).toHaveText('Margen sobre ventas: 38,0%');
    await expect(app.page.locator('main')).toContainText('(43,5%)'); // Compra de Insumos: 13.500 de 31.000,25
    await app.irA('daily');
    await expect(app.dia.titulo).toHaveText('Jueves, 19 de noviembre de 2026');
    expect(await app.dia.titulo.evaluate((h) => getComputedStyle(h).textTransform)).toBe('none');
    await app.irA('categories');
    await expect(app.page.locator('main')).toContainText('43,5% del total');
    await app.irAMes('2026-10');
    await expect(app.categorias.egresos).toHaveText('Egresos ($ 15.000,50)');
  });

  test('IYG-INF-B4 IYG-INF-B5 el campo libre de subtipo habla del tipo elegido y se precarga al editar @P2', async ({ app }) => {
    await app.botonEgreso.click();
    await expect(app.formulario.raiz).toContainText('¿Qué insumo compraste?');
    await expect(app.formulario.raiz).not.toContainText('Elegí uno');
    await expect(app.formulario.subcategoriaPropia).toHaveAttribute('placeholder', /otro insumo/);
    await app.formulario.tipo('ingreso').click();
    await expect(app.formulario.subcategoriaPropia).toHaveAttribute('placeholder', /otro tipo de venta/);
    await app.formulario.completar({ monto: '900', propia: 'Llaveros grabados', descripcion: 'Caso B4' });
    await app.formulario.guardar.click();
    await app.formulario.cerrado();
    await app.general.fila('Caso B4').getByTitle('Editar').click();
    await expect(app.formulario.subcategoriaPropia, 'el subtipo propio se ve al editar').toHaveValue('Llaveros grabados');
    await expect(app.formulario.subcategoriaElegida).toHaveCount(0);
    await app.formulario.guardar.click();
    await app.formulario.cerrado();
    expect((await app.guardados()).find((t) => t.description === 'Caso B4').subcategory).toBe('Llaveros grabados');
  });

  test('IYG-INF-B6 IYG-INF-B8 el enlace al formulario completo no promete adjuntar comprobantes y los dos formularios ofrecen los mismos medios @P2', async ({ app }) => {
    await expect(app.general.rapidoFormularioCompleto).not.toContainText(/comprobante/i);
    const rapido = await app.general.rapidoMedio.locator('option').evaluateAll((o) => o.map((x) => [(x as HTMLOptionElement).value, x.textContent]));
    await expect(app.general.rapidoMedio).toHaveValue('efectivo');
    await app.botonEgreso.click();
    await expect(app.formulario.medio).toHaveValue('efectivo');
    const completo = await app.formulario.medio.locator('option').evaluateAll((o) => o.map((x) => [(x as HTMLOptionElement).value, x.textContent]));
    expect(rapido).toEqual(completo);
    expect(rapido.map((m) => m[0])).toContain('otro');
  });

  test('IYG-INF-B7 el título de Insumos & Categorías sigue a la pestaña y el detalle queda a la vista @P2', async ({ app }) => {
    await app.irA('categories');
    await expect(app.tituloDeVista).toHaveText('Desglose de Egresos & Rubros');
    await app.categorias.ingresos.click();
    await expect(app.tituloDeVista).toHaveText('Desglose de Ingresos & Rubros');
    await app.categorias.egresos.click();
    await expect(app.tituloDeVista).toHaveText('Desglose de Egresos & Rubros');
    await app.page.setViewportSize(BAJA);
    await app.categorias.tarjeta('Compra de Insumos').click();
    await expect(app.categorias.detalle('Compra de Insumos')).toBeInViewport();
  });

  test('IYG-INF-B10 el Historial tiene «Limpiar filtros» y avisa un rango de fechas invertido @P2', async ({ app }) => {
    await app.irA('history');
    const h = app.historial;
    await expect(h.limpiar).toBeVisible();
    await expect(h.limpiar, 'sin filtros no hay nada que limpiar').toBeDisabled();
    await h.orden.selectOption('amount_desc');
    await expect(h.limpiar, 'el orden también se limpia').toBeEnabled();
    await h.limpiar.click();
    await expect(h.orden).toHaveValue('date_desc');

    await h.desde.fill('2026-11-20');
    await h.hasta.fill('2026-11-10');
    await expect(h.rangoInvertido).toContainText('El rango está invertido');
    await expect(h.vacio).toBeVisible();
    await h.rangoInvertido.getByRole('button', { name: 'Invertir las fechas' }).click();
    await expect(h.desde).toHaveValue('2026-11-10');
    await expect(h.hasta).toHaveValue('2026-11-20');
    await expect(h.rangoInvertido).toBeHidden();
    await expect(h.filas).toHaveCount(3); // m06 (10/11), m07 y m08 (18/11)
  });

  test('IYG-INF-B11 botones de ícono con nombre y 40 × 40 px, selección expuesta con aria-pressed y un solo h1 @P2', async ({ app }) => {
    expect(await app.page.locator('h1').count(), 'un solo h1').toBe(1);
    await expect(app.page.getByRole('img', { name: /Gráfico de barras de Noviembre de 2026/ })).toBeVisible();
    await expect(app.mesAnterior).toHaveAttribute('aria-label', 'Mes anterior');
    for (const boton of [app.mesAnterior, app.mesSiguiente, app.general.fila('Venta del dia').getByTitle('Editar'), app.general.fila('Venta del dia').getByTitle('Eliminar')]) {
      const caja = (await boton.boundingBox())!;
      expect(Math.min(caja.width, caja.height), 'área táctil de al menos 40 px').toBeGreaterThanOrEqual(40);
    }
    await expect(app.general.fila('Venta del dia').getByRole('button', { name: 'Eliminar Venta del dia' })).toBeVisible();
    await expect(app.general.rapidoTipoIngreso).toHaveAttribute('aria-pressed', 'true');
    await expect(app.general.rapidoTipoEgreso).toHaveAttribute('aria-pressed', 'false');

    await app.botonEgreso.click();
    await expect(app.formulario.tipo('egreso')).toHaveAttribute('aria-pressed', 'true');
    await expect(app.formulario.categoria('Compra de Insumos')).toHaveAttribute('aria-pressed', 'true');
    await app.formulario.subcategoria('Vinilo').click();
    await expect(app.formulario.subcategoria('Vinilo')).toHaveAttribute('aria-pressed', 'true');
    await expect(app.formulario.subcategoria('Madera')).toHaveAttribute('aria-pressed', 'false');
    await app.formulario.cerrar.click();

    await app.irA('daily');
    for (const boton of [app.dia.anterior, app.dia.siguiente]) {
      const caja = (await boton.boundingBox())!;
      expect(Math.min(caja.width, caja.height)).toBeGreaterThanOrEqual(40);
      await expect(boton).toHaveAttribute('aria-label', /Día (anterior|siguiente)/);
    }
  });

  test('IYG-INF-B12 cada vista tiene su dirección: se conserva al recargar y funciona el botón Atrás @P2', async ({ app }) => {
    const page = app.page;
    await app.irA('daily');
    await expect(page).toHaveURL(/#\/diario$/);
    await app.irA('history');
    await expect(page).toHaveURL(/#\/historial$/);
    await page.reload();
    await expect(app.tituloDeVista, 'al recargar se queda en el Historial').toHaveText('Historial de Movimientos');
    await page.goBack();
    await expect(app.tituloDeVista).toHaveText('Registro Diario');
    await page.goBack();
    await expect(app.tituloDeVista, 'Atrás no sale de la aplicación').toHaveText('Vista General');
    await page.goForward();
    await expect(app.tituloDeVista).toHaveText('Registro Diario');
    await page.goto('/#/insumos');
    await expect(app.tituloDeVista).toHaveText('Desglose de Egresos & Rubros');
  });

  test('IYG-INF-I5 hay favicon, manifest, color de tema y el título de la pestaña lleva la marca @P2', async ({ app }) => {
    const page = app.page;
    await expect(page).toHaveTitle('GER-MANIA · Ingresos y Gastos');
    for (const ruta of ['/favicon.ico', '/favicon.svg', '/apple-touch-icon.png', '/icon-192.png', '/icon-512.png']) {
      const r = await page.request.get(ruta);
      expect(r.status(), ruta).toBe(200);
      expect((await r.body()).subarray(0, 15).toString('latin1'), `${ruta} no es la página de la app`).not.toContain('<!doctype');
    }
    const manifest = await (await page.request.get('/manifest.webmanifest')).json();
    expect(manifest.icons.length).toBeGreaterThanOrEqual(2);
    await expect(page.locator('link[rel="icon"]').first()).toHaveAttribute('href', '/favicon.ico');
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest.webmanifest');
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', /#/);
  });
});
