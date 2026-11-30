# 21.80 Ejecución automática del 2026-11-29 (Playwright)

- Versión probada: rama `pr7`, commit `1171f80`, dist compilado el 2026-11-29 08:18.
- Herramienta: Playwright 1.64.1, Chrome del equipo.
- Entorno: aislado con `bwrap` (`correr.sh`), sin red; la aplicación se sirve desde su `dist/` en loopback (modo local, sin Supabase).
- Las pruebas `@nube` y `@registro` (proyecto `nube`) usan la misma aplicación compilada contra una nube SIMULADA en loopback (`fixtures/nube.ts`): no hay ningún Supabase real, ni RLS, ni correo.
- Reloj simulado: 2026-11-19 12:00 (Buenos Aires); cada prueba abre la aplicación en un contexto nuevo, con los datos de prueba del plan (DS-01) o los que indica el caso.
- Resultado: **69 de 80 pruebas pasan**, 11 fallan.

## Resumen

| Prueba | Proyecto | Resultado | Tiempo |
|---|---|---|---|
| IYG-APR-01 fase A (control): una sola pareja y acciones aisladas no producen ninguna sugerencia aprendida | escritorio | Pasa | 19.6 s |
| IYG-APR-01 fase B (rutina): a la cuarta venta llega la sugerencia del canon y no carga nada sola | escritorio | Pasa | 18.7 s |
| IYG-APR-02 dos sugerencias no vuelan con menos de 90 segundos de diferencia | escritorio | Pasa | 19.3 s |
| IYG-APR-03 una sugerencia rechazada tres veces no vuelve | escritorio | Pasa | 32.2 s |
| IYG-APR-04 "No me muestres esto de nuevo" silencia esa sugerencia y no las demás | escritorio | Pasa | 26.6 s |
| IYG-APR-05 la memoria de Golondrina no guarda montos | escritorio | Pasa | 9.6 s |
| IYG-APR-05 "olvidá todo" borra la memoria de Golondrina | escritorio | Pasa | 2.5 s |
| IYG-SES-04 sin variables de nube no hay login y la primera vez carga datos de ejemplo | escritorio | Pasa | 1.2 s |
| IYG-DAT-01 de noche en Buenos Aires los datos de ejemplo usan la fecha local, no la de UTC (IYG-HAL-47) | escritorio | **Falla** | 1.2 s |
| IYG-EXP-01 el CSV del mes trae solo los movimientos de ese mes | escritorio | Pasa | 1.2 s |
| IYG-EXP-01 un mes sin datos exporta solo la línea de encabezados | escritorio | Pasa | 1.9 s |
| IYG-EXP-06 los textos con comillas, punto y coma y saltos de línea no rompen el CSV | escritorio | Pasa | 1.3 s |
| IYG-EXP-06 un texto que empieza con "=" no se abre como fórmula en Excel (IYG-HAL-35) | escritorio | Pasa | 1.3 s |
| IYG-EXP-02 restaurar un respaldo deja movimientos y categorías como en el respaldo | escritorio | Pasa | 6.8 s |
| IYG-EXP-02 al restaurar un respaldo con categorías propias (DS-03) las subcategorías quedan disponibles | escritorio | Pasa | 3.8 s |
| IYG-EXP-03 un archivo mal armado avisa y no reemplaza ni altera los datos | escritorio | Pasa | 2.6 s |
| IYG-EXP-03 un respaldo con fecha imposible o lista vacía: se registra lo observado (sin resultado esperado definido en el plan) | escritorio | Pasa | 1.9 s |
| IYG-GOL-01 la frase del documento guarda el egreso correcto y los demás ejemplos también | escritorio | Pasa | 5.3 s |
| IYG-GOL-02 cada formato de monto que Golondrina declara entender guarda el monto correcto | escritorio | Pasa | 6.7 s |
| IYG-GOL-03 las palabras de fecha guardan la fecha correcta, incluidos los límites de mes y año | escritorio | Pasa | 4.3 s |
| IYG-GOL-03 en "gasté 15 el 12/10" la fecha no se toma como monto | escritorio | Pasa | 1.8 s |
| IYG-GOL-03 fechas sin criterio definido en el documento: se registra lo observado | escritorio | Pasa | 2.6 s |
| IYG-GOL-04 montos en cero, negativos o vacíos no se guardan; los grandes y los de "mil" sí | escritorio | Pasa | 6.0 s |
| IYG-GOL-04 frases con varios números o separadores ambiguos: se registra lo observado (el plan no define el esperado) | escritorio | Pasa | 3.7 s |
| IYG-GOL-05 las cifras de ganancia coinciden con las de la vista general del mismo mes | escritorio | Pasa | 3.4 s |
| IYG-GOL-05 meses sin criterio definido: se registra lo observado | escritorio | Pasa | 1.3 s |
| IYG-GOL-06 sin monto o sin rubro abre el formulario y no guarda por su cuenta | escritorio | Pasa | 3.2 s |
| IYG-GOL-06 un formulario abierto por Golondrina y cerrado sin guardar no cuenta como acción aprendida | escritorio | Pasa | 1.9 s |
| IYG-HIS-01 los filtros combinados devuelven exactamente los movimientos que cumplen todos (50 movimientos) | escritorio | Pasa | 3.2 s |
| IYG-HIS-02 búsqueda por texto, orden y rango de fechas con sus límites | escritorio | Pasa | 2.5 s |
| IYG-HIS-03 el filtro de medio de pago ofrece todos los medios y el resultado vacío se anuncia | escritorio | Pasa | 1.4 s |
| IYG-RNF-02 las ventanas se anuncian como diálogos (IYG-HAL-64) | escritorio | Pasa | 1.4 s |
| IYG-RNF-02 los botones de solo icono tienen nombre accesible (IYG-HAL-65) | escritorio | Pasa | 1.9 s |
| IYG-RNF-02 los campos del formulario tienen etiqueta asociada (IYG-HAL-66) | escritorio | Pasa | 2.2 s |
| IYG-RNF-02 las tarjetas de categoría se alcanzan con el teclado (IYG-HAL-67) | escritorio | Pasa | 1.1 s |
| IYG-RNF-01 en móvil la navegación pasa a la barra inferior y el "+" registra un ingreso | movil | Pasa | 3.1 s |
| IYG-MOV-01 alta de un egreso de $ 15.000 recalcula los totales en todas las vistas | escritorio | Pasa | 3.9 s |
| IYG-MOV-02 un monto vacío, 0 o negativo nunca se guarda | escritorio | Pasa | 4.5 s |
| IYG-MOV-03 montos con decimales y muy grandes se guardan y se muestran como se escribieron | escritorio | Pasa | 7.7 s |
| IYG-MOV-04 editar cambia el mismo movimiento y eliminar siempre confirma | escritorio | Pasa | 8.6 s |
| IYG-MOV-05 carga rápida y medios de pago por defecto | escritorio | Pasa | 3.2 s |
| IYG-MOV-07 alta de un ingreso: categorías por tipo y campos opcionales | escritorio | Pasa | 1.9 s |
| IYG-MOV-08 una subcategoría escrita a mano no sobrevive al cambio de categoría | escritorio | Pasa | 1.9 s |
| IYG-MOV-09 el medio de pago por defecto se repone después de editar otro movimiento | escritorio | Pasa | 1.9 s |
| IYG-RES-01 vaciar todo pide confirmación, solo actúa si se confirma y deja la base vacía | escritorio | Pasa | 6.3 s |
| IYG-RES-01 el diálogo de restablecer se abre desde la barra lateral, el panel de exportar y el historial | escritorio | Pasa | 3.1 s |
| IYG-RES-02 cargar datos de ejemplo pide confirmación y deja los 12 movimientos | escritorio | Pasa | 1.9 s |
| IYG-RES-03 restablecer categorías vuelve a las originales | escritorio | Pasa | 1.9 s |
| IYG-VIS-01 los indicadores del mes coinciden con el cálculo manual de DS-01 | escritorio | Pasa | 6.0 s |
| IYG-VIS-01 el gráfico diario y los registros recientes de noviembre | escritorio | Pasa | 3.2 s |
| IYG-VIS-02 al cambiar de mes todas las cifras y el gráfico muestran ese mes | escritorio | Pasa | 9.1 s |
| IYG-VIS-05 el detalle por categoría y subcategoría suma bien y usa "General" sin subcategoría | escritorio | Pasa | 1.4 s |
| IYG-VIS-03 registro por día y límites de día (America/Argentina/Buenos_Aires) | escritorio | Pasa | 2.4 s |
| IYG-VIS-03 en un día sin movimientos, "+ Ingreso Día" y "+ Egreso Día" traen la fecha del día elegido | escritorio | Pasa | 1.8 s |
| IYG-VIS-03 desde la vista general hay un acceso directo al registro de hoy con más de 7 movimientos | escritorio | Pasa | 1.9 s |
| IYG-VIS-03 registro por día y límites de día (Europe/Madrid) | escritorio | Pasa | 2.5 s |
| IYG-NUB-01 un alta sube una fila propia con un id que no se repite entre cuentas | nube | **Falla** | 2.5 s |
| IYG-NUB-02 restaurar un respaldo: si la subida falla, la nube conserva lo que tenía (IYG-HAL-14) | nube | Pasa | 1.8 s |
| IYG-NUB-03 restaurar un respaldo deja en la nube exactamente la lista del respaldo | nube | Pasa | 2.3 s |
| IYG-NUB-04 restaurar: si falla a mitad de camino no se pierde nada de lo anterior (IYG-HAL-14) | nube | Pasa | 2.0 s |
| IYG-NUB-05 el historial lee todos los movimientos aunque el servidor corte en 1000 por pedido (IYG-HAL-58) | nube | **Falla** | 28.3 s |
| IYG-NUB-11 restaurar un respaldo con un id que ya tiene otra cuenta no pisa lo de la otra cuenta | nube | Pasa | 1.6 s |
| IYG-NUB-06 un alta sin conexión queda en cola y se sube sola al volver internet | nube | **Falla** | 7.8 s |
| IYG-NUB-07 un borrado sin conexión queda en cola y se aplica al volver internet | nube | **Falla** | 3.0 s |
| IYG-NUB-08 un cambio en cola que el servidor rechaza por sesión vencida no se descarta en silencio | nube | **Falla** | 3.4 s |
| IYG-NUB-09 un cambio hecho mientras se sube la cola no se pierde | nube | **Falla** | 3.6 s |
| IYG-NUB-10 la cola de una cuenta no se sube a otra cuenta | nube | **Falla** | 2.2 s |
| IYG-NUB-12 restaurar un respaldo sin conexión: se registra lo observado | nube | Pasa | 2.1 s |
| IYG-NUB-13 lo que aprende Golondrina no pasa de una cuenta a otra (IYG-HAL-01) | nube | Pasa | 2.7 s |
| IYG-REG-01 la pantalla de ingreso ofrece crear una cuenta y recuperar la contraseña, y se puede volver | nube | Pasa | 0.8 s |
| IYG-REG-02 dos contraseñas distintas o de menos de 8 caracteres no crean la cuenta | nube | Pasa | 1.0 s |
| IYG-REG-03 con confirmación de correo, registrarse avisa que hay que confirmar y no inicia sesión | nube | Pasa | 0.9 s |
| IYG-REG-04 sin confirmación de correo, registrarse inicia sesión y abre la aplicación | nube | Pasa | 1.2 s |
| IYG-REG-05 registrarse con un correo que ya existe no revela que la cuenta existe | nube | **Falla** | 1.0 s |
| IYG-REG-06 pedir el enlace de recuperación responde igual exista o no la cuenta y vuelve a la aplicación | nube | Pasa | 1.0 s |
| IYG-REG-07 si el servicio limita los enlaces, se avisa que hay que esperar | nube | Pasa | 1.0 s |
| IYG-REG-08 abrir el enlace de recuperación pide la contraseña nueva, la cambia y entra | nube | Pasa | 1.8 s |
| IYG-REG-09 la contraseña nueva igual a la anterior se rechaza con un aviso | nube | Pasa | 1.7 s |
| IYG-REG-10 un enlace de recuperación vencido avisa a la persona en lugar de dejarla en el ingreso sin explicación | nube | **Falla** | 1.7 s |
| IYG-REG-11 una dirección con #type=recovery pero sin enlace real no muestra la pantalla de contraseña nueva a quien ya inició sesión | nube | **Falla** | 1.6 s |

## Fallas

### IYG-DAT-01 de noche en Buenos Aires los datos de ejemplo usan la fecha local, no la de UTC (IYG-HAL-47) (escritorio)

Archivo: `tests/datos.spec.ts`

```
Error: ningún ejemplo queda en el futuro

expect(received).toEqual(expected) // deep equality

- Expected  - 1
+ Received  + 5

- Array []
+ Array [
+   "2026-11-20",
+   "2026-11-20",
+   "2026-11-20",
+ ]

   9 |     const fechas = (await app.guardados()).map((t) => t.date as string);
  10 |     expect(fechas.length).toBeGreaterThan(0);
> 11 |     expect(fechas.filter((f) => f > '2026-11-19'), 'ningún ejemplo queda en el futuro').toEqual([]);
     |                                                                                         ^
  12 |     expect(fechas, 'hay ejemplos de hoy (2026-11-19)').toContain('2026-11-19');
  13 |   });
  14 | });
    at tests/datos.spec.ts:11:89
```

### IYG-NUB-01 un alta sube una fila propia con un id que no se repite entre cuentas (nube)

Archivo: `tests/nube.spec.ts`

```
Error: id con UUID (d0c9ba1)

expect(received).toMatch(expected)

Expected pattern: /^tx-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
Received string:  "tx-1795100401577-dbg4f"

  37 |     expect(subida.description).toBe('Alta en la nube');
  38 |     expect(Number(subida.amount)).toBe(1234);
> 39 |     expect(subida.id, 'id con UUID (d0c9ba1)').toMatch(/^tx-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
     |                                                ^
  40 |   });
  41 |
  42 |   test('IYG-NUB-02 restaurar un respaldo: si la subida falla, la nube conserva lo que tenía (IYG-HAL-14) @nube @P0', async ({ nube, entrar }) => {
    at tests/nube.spec.ts:39:48
```

### IYG-NUB-05 el historial lee todos los movimientos aunque el servidor corte en 1000 por pedido (IYG-HAL-58) (nube)

Archivo: `tests/nube.spec.ts`

```
Error: expect(locator).toHaveCount(expected) failed

Locator:  locator('main table tbody tr').filter({ hasNotText: 'No se encontraron movimientos' })
Expected: 1500
Received: 1000
Timeout:  15000ms

Call log:
  - Expect "toHaveCount" locator('main table tbody tr').filter({ hasNotText: 'No se encontraron movimientos' }) with timeout 15000ms
  - waiting for locator('main table tbody tr').filter({ hasNotText: 'No se encontraron movimientos' })
    25 × locator resolved to 1000 elements
       - unexpected value "1000"


  81 |     const app = await entrar(u);
  82 |     await app.irA('history');
> 83 |     await expect(app.historial.filas).toHaveCount(1500, { timeout: 15_000 });
     |                                       ^
  84 |     expect(nube.pedidosA('GET', '/transactions').filter((p) => p.consulta.get('select') === '*').length).toBeGreaterThanOrEqual(2);
  85 |   });
  86 |
    at tests/nube.spec.ts:83:39
```

### IYG-NUB-06 un alta sin conexión queda en cola y se sube sola al volver internet (nube)

Archivo: `tests/nube.spec.ts`

```
Error: expect(locator).toContainText(expected) failed

Locator: getByRole('alert')
Expected substring: "Sin conexión: el cambio quedó guardado en este equipo"
Received string:    "Sin conexión con la nube. Revisá internet y probá de nuevo.✕"
Timeout: 5000ms

Call log:
  - Expect "toContainText" getByRole('alert') with timeout 5000ms
  - waiting for getByRole('alert')
    14 × locator resolved to <div role="alert" class="mx-4 sm:mx-8 mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">…</div>
       - unexpected value "Sin conexión con la nube. Revisá internet y probá de nuevo.✕"


  107 |     nube.sinConexion = true;
  108 |     await app.nuevoMovimiento({ tipo: 'egreso', categoria: 'Nafta', monto: '4321', descripcion: 'Alta sin conexión' });
> 109 |     await expect(app.avisoDeNube).toContainText('Sin conexión: el cambio quedó guardado en este equipo');
      |                                   ^
  110 |     expect((await cola.de(u.id)).map((c) => [c.tipo, c.tx.description])).toEqual([['guardar', 'Alta sin conexión']]);
  111 |     expect(nube.de(u.id)).toHaveLength(0);
  112 |     nube.sinConexion = false;
    at tests/nube.spec.ts:109:35
```

### IYG-NUB-07 un borrado sin conexión queda en cola y se aplica al volver internet (nube)

Archivo: `tests/nube.spec.ts`

```
Error: expect(received).toEqual(expected) // deep equality

- Expected  - 6
+ Received  + 1

- Array [
-   Object {
-     "id": "b",
-     "tipo": "borrar",
-   },
- ]
+ Array []

  129 |     await app.historial.fila('Se borra').eliminar.click();
  130 |     await expect(app.historial.filas).toHaveCount(1);
> 131 |     expect(await cola.de(u.id)).toEqual([{ tipo: 'borrar', id: 'b' }]);
      |                                 ^
  132 |     expect(nube.idsDe(u.id)).toEqual(['a', 'b']);
  133 |     nube.sinConexion = false;
  134 |     await cola.volverInternet();
    at tests/nube.spec.ts:131:33
```

### IYG-NUB-08 un cambio en cola que el servidor rechaza por sesión vencida no se descarta en silencio (nube)

Archivo: `tests/nube.spec.ts`

```
Error: expect(received).toHaveLength(expected)

Expected length: 1
Received length: 0
Received array:  []

  143 |     nube.sinConexion = true;
  144 |     await app.nuevoMovimiento({ tipo: 'egreso', categoria: 'Nafta', monto: '999', descripcion: 'Cambio que no debe perderse' });
> 145 |     expect(await cola.de(u.id)).toHaveLength(1);
      |                                 ^
  146 |     nube.sinConexion = false;
  147 |     nube.jwtVencido = true;
  148 |     const antes = nube.pedidosA('POST', '/transactions').length;
    at tests/nube.spec.ts:145:33
```

### IYG-NUB-09 un cambio hecho mientras se sube la cola no se pierde (nube)

Archivo: `tests/nube.spec.ts`

```
Error: expect(received).toHaveLength(expected)

Expected length: 1
Received length: 0
Received array:  []

  164 |     nube.sinConexion = true;
  165 |     await app.nuevoMovimiento({ tipo: 'egreso', categoria: 'Nafta', monto: '100', descripcion: 'QA A' });
> 166 |     expect(await cola.de(u.id)).toHaveLength(1);
      |                                 ^
  167 |     nube.sinConexion = false;
  168 |     let liberar!: () => void;
  169 |     const compuerta = new Promise<void>((r) => (liberar = r));
    at tests/nube.spec.ts:166:33
```

### IYG-NUB-10 la cola de una cuenta no se sube a otra cuenta (nube)

Archivo: `tests/nube.spec.ts`

```
Error: expect(received).toHaveLength(expected)

Expected length: 1
Received length: 0
Received array:  []

  192 |     nube.sinConexion = true;
  193 |     await app.nuevoMovimiento({ tipo: 'egreso', categoria: 'Nafta', monto: '300', descripcion: 'De la cuenta uno' });
> 194 |     expect(await cola.de(u1.id)).toHaveLength(1);
      |                                  ^
  195 |     nube.sinConexion = false;
  196 |     await cerrarSesion(page).click();
  197 |     await ingreso.iniciarSesion(u2.email, u2.password);
    at tests/nube.spec.ts:194:34
```

### IYG-REG-05 registrarse con un correo que ya existe no revela que la cuenta existe (nube)

Archivo: `tests/registro.spec.ts`

```
Error: el mensaje delata que el correo ya tiene cuenta

expect(received).not.toMatch(expected)

Expected pattern: not /ya hay una cuenta|ya existe|already/i
Received string:      "Ya hay una cuenta con ese email. Ingresá o recuperá la contraseña."

  68 |     const respuesta = ((await ingreso.error.count()) ? await ingreso.error.innerText() : await ingreso.aviso.innerText()).trim();
  69 |     test.info().annotations.push({ type: 'observado', description: `respuesta al registrar un correo existente (proyecto sin confirmación de correo): «${respuesta}»` });
> 70 |     expect(respuesta, 'el mensaje delata que el correo ya tiene cuenta').not.toMatch(/ya hay una cuenta|ya existe|already/i);
     |                                                                              ^
  71 |   });
  72 |
  73 |   test('IYG-REG-06 pedir el enlace de recuperación responde igual exista o no la cuenta y vuelve a la aplicación @nube @registro @P0', async ({ ingreso, nube }) => {
    at tests/registro.spec.ts:70:78
```

### IYG-REG-10 un enlace de recuperación vencido avisa a la persona en lugar de dejarla en el ingreso sin explicación (nube)

Archivo: `tests/registro.spec.ts`

```
Error: ningún aviso de que el enlace venció o no sirve

expect(received).toMatch(expected)

Expected pattern: /venci|expir|no sirve|inválid|invalid|nuevo enlace|otro enlace/i
Received string:  "GER-MANIA·
TRABAJOS EN MADERA·
Ingresá para ver tus ingresos y gastos·
Email
Contraseña
Ingresar
¿Olvidaste tu contraseña?
Crear una cuenta"

  119 |     await expect(ingreso.formulario).toBeVisible();
  120 |     const textos = await page.locator('body').innerText();
> 121 |     expect(textos, 'ningún aviso de que el enlace venció o no sirve').toMatch(/venci|expir|no sirve|inválid|invalid|nuevo enlace|otro enlace/i);
      |                                                                       ^
  122 |   });
  123 |
  124 |   test('IYG-REG-11 una dirección con #type=recovery pero sin enlace real no muestra la pantalla de contraseña nueva a quien ya inició sesión @nube @registro @P2', async ({ ingreso, nube, page }) => {
    at tests/registro.spec.ts:121:71
```

### IYG-REG-11 una dirección con #type=recovery pero sin enlace real no muestra la pantalla de contraseña nueva a quien ya inició sesión (nube)

Archivo: `tests/registro.spec.ts`

```
Error: se muestra «Elegí tu contraseña nueva» sin haber pedido ni abierto ningún enlace

expect(received).toBe(expected) // Object.is equality

Expected: 0
Received: 1

  128 |     await abrirEnlace(page, '#type=recovery');
  129 |     await expect(page.locator('header h1').or(page.getByTestId('nueva-clave-form'))).toBeVisible();
> 130 |     expect(await page.getByTestId('nueva-clave-form').count(), 'se muestra «Elegí tu contraseña nueva» sin haber pedido ni abierto ningún enlace').toBe(0);
      |                                                                                                                                                    ^
  131 |   });
  132 | });
  133 |
    at tests/registro.spec.ts:130:148
```

## Observado sin resultado esperado definido

Pasos del plan marcados `[A]`: la prueba no afirma nada y anota lo que hizo la aplicación.

- IYG-APR-01 fase A (control): una sola pareja y acciones aisladas no producen ninguna sugerencia aprendida: sugerencia por tipo de acción en la fase A: «Cada vez que hacés registrar una venta diciéndomela, por ejemplo «vendí 32.500 en la feria», después seguís con «Registrar gasto». ¿Te lo adelanto?»
- IYG-EXP-03 un respaldo con fecha imposible o lista vacía: se registra lo observado (sin resultado esperado definido en el plan): fecha-imposible.json: alert «El respaldo tiene un movimiento inválido (2° de la lista). No se cargó nada.»
- IYG-EXP-03 un respaldo con fecha imposible o lista vacía: se registra lo observado (sin resultado esperado definido en el plan): lista-vacia.json: confirm «Se van a reemplazar todos los movimientos actuales por los 0 del respaldo. ¿Continuar?»
- IYG-GOL-03 fechas sin criterio definido en el documento: se registra lo observado: «gasté 3000 en nafta hoy»: guardó fecha 2026-11-19
- IYG-GOL-03 fechas sin criterio definido en el documento: se registra lo observado: «gasté 3000 en nafta el 29/02»: no guardó nada
- IYG-GOL-03 fechas sin criterio definido en el documento: se registra lo observado: «gasté 3000 en nafta el 31/04»: no guardó nada
- IYG-GOL-03 fechas sin criterio definido en el documento: se registra lo observado: «gasté 3000 en nafta el 1/13»: no guardó nada
- IYG-GOL-04 frases con varios números o separadores ambiguos: se registra lo observado (el plan no define el esperado): «gasté 15,000 en nafta»: guardó monto 15000
- IYG-GOL-04 frases con varios números o separadores ambiguos: se registra lo observado (el plan no define el esperado): «gasté 12.5 en nafta»: guardó monto 12
- IYG-GOL-04 frases con varios números o separadores ambiguos: se registra lo observado (el plan no define el esperado): «compré 4 placas MDF por 42000»: guardó monto 42000
- IYG-GOL-04 frases con varios números o separadores ambiguos: se registra lo observado (el plan no define el esperado): «gasté 3 mil 500 en madera»: guardó monto 3500
- IYG-GOL-05 meses sin criterio definido: se registra lo observado: «¿cuánto gané en diciembre?» estando en noviembre de 2026: «No hay movimientos en Diciembre de 2025.»
- IYG-NUB-04 restaurar: si falla a mitad de camino no se pierde nada de lo anterior (IYG-HAL-14): filas en la nube tras el fallo: 5 (5 anteriores + 0 del respaldo)
- IYG-NUB-11 restaurar un respaldo con un id que ya tiene otra cuenta no pisa lo de la otra cuenta: aviso al usuario: «No se pudieron reemplazar los movimientos en la nube. No se borró nada.
✕»
- IYG-NUB-12 restaurar un respaldo sin conexión: se registra lo observado: aviso al restaurar sin conexión: «Sin conexión con la nube. Revisá internet y probá de nuevo.
✕»; al volver internet la pantalla muestra 3 movimientos y la nube tiene 2 (el respaldo traía 3, había 2)
- IYG-REG-05 registrarse con un correo que ya existe no revela que la cuenta existe: respuesta al registrar un correo existente (proyecto sin confirmación de correo): «Ya hay una cuenta con ese email. Ingresá o recuperá la contraseña.»

