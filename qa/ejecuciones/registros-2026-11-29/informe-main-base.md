# 21.80 Ejecución automática del 2026-11-29 (Playwright)

- Versión probada: rama `fix/hallazgos-qa-2026-11-29`, commit `4794fb6`, dist compilado el 2026-11-29 08:18.
- Herramienta: Playwright 1.64.1, Chrome del equipo.
- Entorno: aislado con `bwrap` (`correr.sh`), sin red; la aplicación se sirve desde su `dist/` en loopback (modo local, sin Supabase).
- Las pruebas `@nube` y `@registro` (proyecto `nube`) usan la misma aplicación compilada contra una nube SIMULADA en loopback (`fixtures/nube.ts`): no hay ningún Supabase real, ni RLS, ni correo.
- Reloj simulado: 2026-11-19 12:00 (Buenos Aires); cada prueba abre la aplicación en un contexto nuevo, con los datos de prueba del plan (DS-01) o los que indica el caso.
- Resultado: **65 de 80 pruebas pasan**, 11 omitidas, 4 fallan.

## Resumen

| Prueba | Proyecto | Resultado | Tiempo |
|---|---|---|---|
| IYG-APR-01 fase A (control): una sola pareja y acciones aisladas no producen ninguna sugerencia aprendida | escritorio | Pasa | 14.6 s |
| IYG-APR-01 fase B (rutina): a la cuarta venta llega la sugerencia del canon y no carga nada sola | escritorio | Pasa | 14.1 s |
| IYG-APR-02 dos sugerencias no vuelan con menos de 90 segundos de diferencia | escritorio | Pasa | 19.6 s |
| IYG-APR-03 una sugerencia rechazada tres veces no vuelve | escritorio | Pasa | 32.6 s |
| IYG-APR-04 "No me muestres esto de nuevo" silencia esa sugerencia y no las demás | escritorio | Pasa | 26.4 s |
| IYG-APR-05 la memoria de Golondrina no guarda montos | escritorio | Pasa | 5.6 s |
| IYG-APR-05 "olvidá todo" borra la memoria de Golondrina | escritorio | Pasa | 2.2 s |
| IYG-SES-04 sin variables de nube no hay login y la primera vez carga datos de ejemplo | escritorio | Pasa | 1.2 s |
| IYG-DAT-01 de noche en Buenos Aires los datos de ejemplo usan la fecha local, no la de UTC (IYG-HAL-47) | escritorio | Pasa | 1.0 s |
| IYG-EXP-01 el CSV del mes trae solo los movimientos de ese mes | escritorio | Pasa | 3.5 s |
| IYG-EXP-01 un mes sin datos exporta solo la línea de encabezados | escritorio | Pasa | 2.0 s |
| IYG-EXP-06 los textos con comillas, punto y coma y saltos de línea no rompen el CSV | escritorio | Pasa | 1.4 s |
| IYG-EXP-06 un texto que empieza con "=" no se abre como fórmula en Excel (IYG-HAL-35) | escritorio | Pasa | 1.3 s |
| IYG-EXP-02 restaurar un respaldo deja movimientos y categorías como en el respaldo | escritorio | Pasa | 4.6 s |
| IYG-EXP-02 al restaurar un respaldo con categorías propias (DS-03) las subcategorías quedan disponibles | escritorio | Pasa | 1.8 s |
| IYG-EXP-03 un archivo mal armado avisa y no reemplaza ni altera los datos | escritorio | Pasa | 2.2 s |
| IYG-EXP-03 un respaldo con fecha imposible o lista vacía: se registra lo observado (sin resultado esperado definido en el plan) | escritorio | Pasa | 1.4 s |
| IYG-GOL-01 la frase del documento guarda el egreso correcto y los demás ejemplos también | escritorio | Pasa | 4.4 s |
| IYG-GOL-02 cada formato de monto que Golondrina declara entender guarda el monto correcto | escritorio | Pasa | 5.7 s |
| IYG-GOL-03 las palabras de fecha guardan la fecha correcta, incluidos los límites de mes y año | escritorio | Pasa | 3.8 s |
| IYG-GOL-03 en "gasté 15 el 12/10" la fecha no se toma como monto | escritorio | Pasa | 1.6 s |
| IYG-GOL-03 fechas sin criterio definido en el documento: se registra lo observado | escritorio | Pasa | 2.4 s |
| IYG-GOL-04 montos en cero, negativos o vacíos no se guardan; los grandes y los de "mil" sí | escritorio | **Falla** | 6.1 s |
| IYG-GOL-04 frases con varios números o separadores ambiguos: se registra lo observado (el plan no define el esperado) | escritorio | Pasa | 3.2 s |
| IYG-GOL-05 las cifras de ganancia coinciden con las de la vista general del mismo mes | escritorio | Pasa | 3.2 s |
| IYG-GOL-05 meses sin criterio definido: se registra lo observado | escritorio | Pasa | 2.1 s |
| IYG-GOL-06 sin monto o sin rubro abre el formulario y no guarda por su cuenta | escritorio | Pasa | 3.9 s |
| IYG-GOL-06 un formulario abierto por Golondrina y cerrado sin guardar no cuenta como acción aprendida | escritorio | Pasa | 2.0 s |
| IYG-HIS-01 los filtros combinados devuelven exactamente los movimientos que cumplen todos (50 movimientos) | escritorio | Pasa | 4.0 s |
| IYG-HIS-02 búsqueda por texto, orden y rango de fechas con sus límites | escritorio | Pasa | 3.2 s |
| IYG-HIS-03 el filtro de medio de pago ofrece todos los medios y el resultado vacío se anuncia | escritorio | Pasa | 1.6 s |
| IYG-RNF-02 las ventanas se anuncian como diálogos (IYG-HAL-64) | escritorio | Pasa | 1.6 s |
| IYG-RNF-02 los botones de solo icono tienen nombre accesible (IYG-HAL-65) | escritorio | Pasa | 1.8 s |
| IYG-RNF-02 los campos del formulario tienen etiqueta asociada (IYG-HAL-66) | escritorio | Pasa | 1.7 s |
| IYG-RNF-02 las tarjetas de categoría se alcanzan con el teclado (IYG-HAL-67) | escritorio | Pasa | 1.2 s |
| IYG-RNF-01 en móvil la navegación pasa a la barra inferior y el "+" registra un ingreso | movil | Pasa | 3.0 s |
| IYG-MOV-01 alta de un egreso de $ 15.000 recalcula los totales en todas las vistas | escritorio | Pasa | 5.0 s |
| IYG-MOV-02 un monto vacío, 0 o negativo nunca se guarda | escritorio | Pasa | 5.1 s |
| IYG-MOV-03 montos con decimales y muy grandes se guardan y se muestran como se escribieron | escritorio | Pasa | 8.5 s |
| IYG-MOV-04 editar cambia el mismo movimiento y eliminar siempre confirma | escritorio | Pasa | 10.0 s |
| IYG-MOV-05 carga rápida y medios de pago por defecto | escritorio | Pasa | 3.9 s |
| IYG-MOV-07 alta de un ingreso: categorías por tipo y campos opcionales | escritorio | Pasa | 2.3 s |
| IYG-MOV-08 una subcategoría escrita a mano no sobrevive al cambio de categoría | escritorio | Pasa | 2.4 s |
| IYG-MOV-09 el medio de pago por defecto se repone después de editar otro movimiento | escritorio | Pasa | 1.9 s |
| IYG-RES-01 vaciar todo pide confirmación, solo actúa si se confirma y deja la base vacía | escritorio | Pasa | 5.5 s |
| IYG-RES-01 el diálogo de restablecer se abre desde la barra lateral, el panel de exportar y el historial | escritorio | Pasa | 2.1 s |
| IYG-RES-02 cargar datos de ejemplo pide confirmación y deja los 12 movimientos | escritorio | Pasa | 1.9 s |
| IYG-RES-03 restablecer categorías vuelve a las originales | escritorio | Pasa | 2.1 s |
| IYG-VIS-01 los indicadores del mes coinciden con el cálculo manual de DS-01 | escritorio | Pasa | 5.5 s |
| IYG-VIS-01 el gráfico diario y los registros recientes de noviembre | escritorio | Pasa | 3.3 s |
| IYG-VIS-02 al cambiar de mes todas las cifras y el gráfico muestran ese mes | escritorio | Pasa | 9.0 s |
| IYG-VIS-05 el detalle por categoría y subcategoría suma bien y usa "General" sin subcategoría | escritorio | Pasa | 1.4 s |
| IYG-VIS-03 registro por día y límites de día (America/Argentina/Buenos_Aires) | escritorio | Pasa | 2.5 s |
| IYG-VIS-03 en un día sin movimientos, "+ Ingreso Día" y "+ Egreso Día" traen la fecha del día elegido | escritorio | Pasa | 1.9 s |
| IYG-VIS-03 desde la vista general hay un acceso directo al registro de hoy con más de 7 movimientos | escritorio | Pasa | 2.3 s |
| IYG-VIS-03 registro por día y límites de día (Europe/Madrid) | escritorio | Pasa | 2.9 s |
| IYG-NUB-01 un alta sube una fila propia con un id que no se repite entre cuentas | nube | Pasa | 2.5 s |
| IYG-NUB-02 restaurar un respaldo: si la subida falla, la nube conserva lo que tenía (IYG-HAL-14) | nube | Pasa | 2.3 s |
| IYG-NUB-03 restaurar un respaldo deja en la nube exactamente la lista del respaldo | nube | Pasa | 2.1 s |
| IYG-NUB-04 restaurar: si falla a mitad de camino no se pierde nada de lo anterior (IYG-HAL-14) | nube | Pasa | 1.9 s |
| IYG-NUB-05 el historial lee todos los movimientos aunque el servidor corte en 1000 por pedido (IYG-HAL-58) | nube | Pasa | 10.6 s |
| IYG-NUB-11 restaurar un respaldo con un id que ya tiene otra cuenta no pisa lo de la otra cuenta | nube | Pasa | 2.3 s |
| IYG-NUB-06 un alta sin conexión queda en cola y se sube sola al volver internet | nube | Pasa | 2.9 s |
| IYG-NUB-07 un borrado sin conexión queda en cola y se aplica al volver internet | nube | Pasa | 2.3 s |
| IYG-NUB-08 un cambio en cola que el servidor rechaza por sesión vencida no se descarta en silencio | nube | **Falla** | 3.1 s |
| IYG-NUB-09 un cambio hecho mientras se sube la cola no se pierde | nube | **Falla** | 3.6 s |
| IYG-NUB-10 la cola de una cuenta no se sube a otra cuenta | nube | Pasa | 2.7 s |
| IYG-NUB-12 restaurar un respaldo sin conexión: se registra lo observado | nube | Pasa | 3.0 s |
| IYG-NUB-13 lo que aprende Golondrina no pasa de una cuenta a otra (IYG-HAL-01) | nube | **Falla** | 3.6 s |
| IYG-REG-01 la pantalla de ingreso ofrece crear una cuenta y recuperar la contraseña, y se puede volver | nube | Omitida | 0.7 s |
| IYG-REG-02 dos contraseñas distintas o de menos de 8 caracteres no crean la cuenta | nube | Omitida | 0.6 s |
| IYG-REG-03 con confirmación de correo, registrarse avisa que hay que confirmar y no inicia sesión | nube | Omitida | 0.8 s |
| IYG-REG-04 sin confirmación de correo, registrarse inicia sesión y abre la aplicación | nube | Omitida | 0.6 s |
| IYG-REG-05 registrarse con un correo que ya existe no revela que la cuenta existe | nube | Omitida | 0.6 s |
| IYG-REG-06 pedir el enlace de recuperación responde igual exista o no la cuenta y vuelve a la aplicación | nube | Omitida | 0.7 s |
| IYG-REG-07 si el servicio limita los enlaces, se avisa que hay que esperar | nube | Omitida | 0.7 s |
| IYG-REG-08 abrir el enlace de recuperación pide la contraseña nueva, la cambia y entra | nube | Omitida | 0.7 s |
| IYG-REG-09 la contraseña nueva igual a la anterior se rechaza con un aviso | nube | Omitida | 0.8 s |
| IYG-REG-10 un enlace de recuperación vencido avisa a la persona en lugar de dejarla en el ingreso sin explicación | nube | Omitida | 0.7 s |
| IYG-REG-11 una dirección con #type=recovery pero sin enlace real no muestra la pantalla de contraseña nueva a quien ya inició sesión | nube | Omitida | 0.6 s |

## Fallas

### IYG-GOL-04 montos en cero, negativos o vacíos no se guardan; los grandes y los de "mil" sí (escritorio)

Archivo: `tests/golondrina.spec.ts`

```
Error: monto guardado con "-500" (RN-01: debe ser mayor a 0 y no se guarda otro distinto del escrito)

expect(received).toBeNull()

Received: 500

  123 |       await app.golondrina.decir('gasté -500 en nafta');
  124 |       const guardado = (await app.guardados()).length > antes ? (await ultimo(app)).amount : null;
> 125 |       expect.soft(guardado, 'monto guardado con "-500" (RN-01: debe ser mayor a 0 y no se guarda otro distinto del escrito)').toBeNull();
      |                                                                                                                               ^
  126 |       if (await app.formulario.raiz.isVisible()) { await app.formulario.cerrar.click(); await app.formulario.cerrado(); }
  127 |     });
  128 |     for (const [frase, monto] of [['gasté 0,5 en nafta', 0.5], ['gasté 15 mil pesos en madera', 15000], ['gasté 1.000.000 en madera', 1000000], ['gasté 999.999.999.999 en madera', 999999999999]] as [string, number][]) {
    at tests/golondrina.spec.ts:125:127
    at tests/golondrina.spec.ts:121:5
```

### IYG-NUB-08 un cambio en cola que el servidor rechaza por sesión vencida no se descarta en silencio (nube)

Archivo: `tests/nube.spec.ts`

```
Error: el cambio se borró de la cola sin haberse subido

expect(received).toHaveLength(expected)

Expected length: 1
Received length: 0
Received array:  []

  152 |     await expect.poll(() => nube.pedidosA('GET', '/transactions').length).toBeGreaterThan(lecturas);
  153 |     // Resultado esperado: sigue esperando (la sesión se renueva y se sube) o se avisa qué se descartó.
> 154 |     expect(await cola.de(u.id), 'el cambio se borró de la cola sin haberse subido').toHaveLength(1);
      |                                                                                     ^
  155 |     nube.jwtVencido = false;
  156 |     await cola.volverInternet();
  157 |     await expect.poll(() => nube.de(u.id).map((f) => f.description)).toEqual(['Cambio que no debe perderse']);
    at tests/nube.spec.ts:154:85
```

### IYG-NUB-09 un cambio hecho mientras se sube la cola no se pierde (nube)

Archivo: `tests/nube.spec.ts`

```
Error: B sigue esperando para subirse

expect(received).toEqual(expected) // deep equality

- Expected  - 3
+ Received  + 1

- Array [
-   "QA B",
- ]
+ Array []

  180 |     await expect.poll(() => nube.pedidosA('GET', '/transactions').length).toBeGreaterThan(lecturas);
  181 |     await expect.poll(() => nube.de(u.id).map((f) => f.description)).toEqual(['QA A']);
> 182 |     expect((await cola.de(u.id)).map((c) => c.tx?.description), 'B sigue esperando para subirse').toEqual(['QA B']);
      |                                                                                                   ^
  183 |     await app.irA('history');
  184 |     await expect(app.historial.fila('QA B').raiz, 'B sigue en pantalla').toHaveCount(1);
  185 |   });
    at tests/nube.spec.ts:182:99
```

### IYG-NUB-13 lo que aprende Golondrina no pasa de una cuenta a otra (IYG-HAL-01) (nube)

Archivo: `tests/nube.spec.ts`

```
Error: la memoria con hábitos de la cuenta uno debe estar bajo su propia clave; claves: golondrina:germania-finanzas

expect(received).toBe(expected) // Object.is equality

Expected: true
Received: false

  238 |     // Una cuenta nueva no debe ver los hábitos de otra: se cuenta cuántas memorias con el hábito hay y de quién son.
  239 |     const conHabito = (await cola.clavesDeGolondrina()).filter((_, i) => habitosDeU1(memorias[i]));
> 240 |     expect(conHabito.every((k) => k.includes(u1.id)), `la memoria con hábitos de la cuenta uno debe estar bajo su propia clave; claves: ${conHabito.join(', ')}`).toBe(true);
      |                                                                                                                                                                   ^
  241 |   });
  242 | });
  243 |
    at tests/nube.spec.ts:240:163
```

## Observado sin resultado esperado definido

Pasos del plan marcados `[A]`: la prueba no afirma nada y anota lo que hizo la aplicación.

- IYG-APR-01 fase A (control): una sola pareja y acciones aisladas no producen ninguna sugerencia aprendida: sugerencia por tipo de acción en la fase A: «Cada vez que hacés registrar una venta diciéndomela, por ejemplo «vendí 32.500 en la feria», después seguís con «Registrar gasto». ¿Te lo adelanto?»
- IYG-EXP-03 un respaldo con fecha imposible o lista vacía: se registra lo observado (sin resultado esperado definido en el plan): fecha-imposible.json: confirm «Se van a reemplazar todos los movimientos actuales por los 11 del respaldo. ¿Continuar?»
- IYG-EXP-03 un respaldo con fecha imposible o lista vacía: se registra lo observado (sin resultado esperado definido en el plan): lista-vacia.json: confirm «Se van a reemplazar todos los movimientos actuales por los 0 del respaldo. ¿Continuar?»
- IYG-GOL-03 fechas sin criterio definido en el documento: se registra lo observado: «gasté 3000 en nafta hoy»: guardó fecha 2026-11-19
- IYG-GOL-03 fechas sin criterio definido en el documento: se registra lo observado: «gasté 3000 en nafta el 29/02»: guardó fecha 2026-02-29
- IYG-GOL-03 fechas sin criterio definido en el documento: se registra lo observado: «gasté 3000 en nafta el 31/04»: guardó fecha 2026-04-31
- IYG-GOL-03 fechas sin criterio definido en el documento: se registra lo observado: «gasté 3000 en nafta el 1/13»: guardó fecha 2026-13-01
- IYG-GOL-04 frases con varios números o separadores ambiguos: se registra lo observado (el plan no define el esperado): «gasté 15,000 en nafta»: guardó monto 15
- IYG-GOL-04 frases con varios números o separadores ambiguos: se registra lo observado (el plan no define el esperado): «gasté 12.5 en nafta»: guardó monto 12
- IYG-GOL-04 frases con varios números o separadores ambiguos: se registra lo observado (el plan no define el esperado): «compré 4 placas MDF por 42000»: guardó monto 4
- IYG-GOL-04 frases con varios números o separadores ambiguos: se registra lo observado (el plan no define el esperado): «gasté 3 mil 500 en madera»: guardó monto 3000
- IYG-GOL-05 meses sin criterio definido: se registra lo observado: «¿cuánto gané en diciembre?» estando en noviembre de 2026: «No hay movimientos en Diciembre de 2025.»
- IYG-NUB-04 restaurar: si falla a mitad de camino no se pierde nada de lo anterior (IYG-HAL-14): filas en la nube tras el fallo: 8 (5 anteriores + 3 del respaldo)
- IYG-NUB-11 restaurar un respaldo con un id que ya tiene otra cuenta no pisa lo de la otra cuenta: aviso al usuario: «Tu sesión venció o no tenés permiso. Volvé a iniciar sesión.
✕»
- IYG-NUB-12 restaurar un respaldo sin conexión: se registra lo observado: aviso al restaurar sin conexión: «Sin conexión con la nube. Revisá internet y probá de nuevo.
✕»; al volver internet la pantalla muestra 2 movimientos y la nube tiene 2 (el respaldo traía 3, había 2)

