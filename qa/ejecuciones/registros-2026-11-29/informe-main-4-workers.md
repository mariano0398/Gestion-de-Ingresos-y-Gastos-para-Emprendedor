# 21.80 Ejecución automática del 2026-11-29 (Playwright)

- Versión probada: rama `fix/hallazgos-qa-2026-11-29`, commit `4794fb6`, dist compilado el 2026-11-29 08:01.
- Herramienta: Playwright 1.64.1, Chrome del equipo.
- Entorno: aislado con `bwrap` (`correr.sh`), sin red; la aplicación se sirve desde su `dist/` en loopback (modo local, sin Supabase).
- Reloj simulado: 2026-11-19 12:00 (Buenos Aires); cada prueba abre la aplicación en un contexto nuevo, con los datos de prueba del plan (DS-01) o los que indica el caso.
- Resultado: **53 de 55 pruebas pasan**.

## Resumen

| Prueba | Proyecto | Resultado | Tiempo |
|---|---|---|---|
| IYG-APR-01 fase A (control): una sola pareja y acciones aisladas no producen ninguna sugerencia aprendida | escritorio | **Falla** | 106.1 s |
| IYG-APR-01 fase B (rutina): a la cuarta venta llega la sugerencia del canon y no carga nada sola | escritorio | Pasa | 90.7 s |
| IYG-APR-02 dos sugerencias no vuelan con menos de 90 segundos de diferencia | escritorio | Pasa | 146.4 s |
| IYG-APR-03 una sugerencia rechazada tres veces no vuelve | escritorio | Pasa | 173.6 s |
| IYG-APR-04 "No me muestres esto de nuevo" silencia esa sugerencia y no las demás | escritorio | Pasa | 107.6 s |
| IYG-APR-05 la memoria de Golondrina no guarda montos | escritorio | Pasa | 27.6 s |
| IYG-APR-05 "olvidá todo" borra la memoria de Golondrina | escritorio | Pasa | 10.8 s |
| IYG-SES-04 sin variables de nube no hay login y la primera vez carga datos de ejemplo | escritorio | Pasa | 3.3 s |
| IYG-EXP-01 el CSV del mes trae solo los movimientos de ese mes | escritorio | Pasa | 4.7 s |
| IYG-EXP-01 un mes sin datos exporta solo la línea de encabezados | escritorio | Pasa | 4.3 s |
| IYG-EXP-06 los textos con comillas, punto y coma y saltos de línea no rompen el CSV | escritorio | Pasa | 3.4 s |
| IYG-EXP-06 un texto que empieza con "=" no se abre como fórmula en Excel (IYG-HAL-35) | escritorio | Pasa | 3.3 s |
| IYG-EXP-02 restaurar un respaldo deja movimientos y categorías como en el respaldo | escritorio | Pasa | 17.8 s |
| IYG-EXP-02 al restaurar un respaldo con categorías propias (DS-03) las subcategorías quedan disponibles | escritorio | Pasa | 7.0 s |
| IYG-EXP-03 un archivo mal armado avisa y no reemplaza ni altera los datos | escritorio | Pasa | 12.6 s |
| IYG-EXP-03 un respaldo con fecha imposible o lista vacía: se registra lo observado (sin resultado esperado definido en el plan) | escritorio | Pasa | 7.0 s |
| IYG-GOL-01 la frase del documento guarda el egreso correcto y los demás ejemplos también | escritorio | Pasa | 15.8 s |
| IYG-GOL-02 cada formato de monto que Golondrina declara entender guarda el monto correcto | escritorio | Pasa | 20.7 s |
| IYG-GOL-03 las palabras de fecha guardan la fecha correcta, incluidos los límites de mes y año | escritorio | Pasa | 15.5 s |
| IYG-GOL-03 en "gasté 15 el 12/10" la fecha no se toma como monto | escritorio | Pasa | 5.8 s |
| IYG-GOL-03 fechas sin criterio definido en el documento: se registra lo observado | escritorio | Pasa | 7.4 s |
| IYG-GOL-04 montos en cero, negativos o vacíos no se guardan; los grandes y los de "mil" sí | escritorio | **Falla** | 14.0 s |
| IYG-GOL-04 frases con varios números o separadores ambiguos: se registra lo observado (el plan no define el esperado) | escritorio | Pasa | 6.2 s |
| IYG-GOL-05 las cifras de ganancia coinciden con las de la vista general del mismo mes | escritorio | Pasa | 7.8 s |
| IYG-GOL-05 meses sin criterio definido: se registra lo observado | escritorio | Pasa | 2.7 s |
| IYG-GOL-06 sin monto o sin rubro abre el formulario y no guarda por su cuenta | escritorio | Pasa | 6.9 s |
| IYG-GOL-06 un formulario abierto por Golondrina y cerrado sin guardar no cuenta como acción aprendida | escritorio | Pasa | 3.1 s |
| IYG-HIS-01 los filtros combinados devuelven exactamente los movimientos que cumplen todos (50 movimientos) | escritorio | Pasa | 8.2 s |
| IYG-HIS-02 búsqueda por texto, orden y rango de fechas con sus límites | escritorio | Pasa | 7.6 s |
| IYG-HIS-03 el filtro de medio de pago ofrece todos los medios y el resultado vacío se anuncia | escritorio | Pasa | 3.5 s |
| IYG-RNF-02 las ventanas se anuncian como diálogos (IYG-HAL-64) | escritorio | Pasa | 3.4 s |
| IYG-RNF-02 los botones de solo icono tienen nombre accesible (IYG-HAL-65) | escritorio | Pasa | 3.4 s |
| IYG-RNF-02 los campos del formulario tienen etiqueta asociada (IYG-HAL-66) | escritorio | Pasa | 3.7 s |
| IYG-RNF-02 las tarjetas de categoría se alcanzan con el teclado (IYG-HAL-67) | escritorio | Pasa | 2.4 s |
| IYG-RNF-01 en móvil la navegación pasa a la barra inferior y el "+" registra un ingreso | movil | Pasa | 6.4 s |
| IYG-MOV-01 alta de un egreso de $ 15.000 recalcula los totales en todas las vistas | escritorio | Pasa | 15.5 s |
| IYG-MOV-02 un monto vacío, 0 o negativo nunca se guarda | escritorio | Pasa | 15.7 s |
| IYG-MOV-03 montos con decimales y muy grandes se guardan y se muestran como se escribieron | escritorio | Pasa | 25.4 s |
| IYG-MOV-04 editar cambia el mismo movimiento y eliminar siempre confirma | escritorio | Pasa | 26.7 s |
| IYG-MOV-05 carga rápida y medios de pago por defecto | escritorio | Pasa | 9.6 s |
| IYG-MOV-07 alta de un ingreso: categorías por tipo y campos opcionales | escritorio | Pasa | 6.8 s |
| IYG-MOV-08 una subcategoría escrita a mano no sobrevive al cambio de categoría | escritorio | Pasa | 4.7 s |
| IYG-MOV-09 el medio de pago por defecto se repone después de editar otro movimiento | escritorio | Pasa | 3.9 s |
| IYG-RES-01 vaciar todo pide confirmación, solo actúa si se confirma y deja la base vacía | escritorio | Pasa | 10.8 s |
| IYG-RES-01 el diálogo de restablecer se abre desde la barra lateral, el panel de exportar y el historial | escritorio | Pasa | 6.2 s |
| IYG-RES-02 cargar datos de ejemplo pide confirmación y deja los 12 movimientos | escritorio | Pasa | 3.9 s |
| IYG-RES-03 restablecer categorías vuelve a las originales | escritorio | Pasa | 6.5 s |
| IYG-VIS-01 los indicadores del mes coinciden con el cálculo manual de DS-01 | escritorio | Pasa | 14.3 s |
| IYG-VIS-01 el gráfico diario y los registros recientes de noviembre | escritorio | Pasa | 5.6 s |
| IYG-VIS-02 al cambiar de mes todas las cifras y el gráfico muestran ese mes | escritorio | Pasa | 22.9 s |
| IYG-VIS-05 el detalle por categoría y subcategoría suma bien y usa "General" sin subcategoría | escritorio | Pasa | 2.8 s |
| IYG-VIS-03 registro por día y límites de día (America/Argentina/Buenos_Aires) | escritorio | Pasa | 8.1 s |
| IYG-VIS-03 en un día sin movimientos, "+ Ingreso Día" y "+ Egreso Día" traen la fecha del día elegido | escritorio | Pasa | 6.9 s |
| IYG-VIS-03 desde la vista general hay un acceso directo al registro de hoy con más de 7 movimientos | escritorio | Pasa | 7.2 s |
| IYG-VIS-03 registro por día y límites de día (Europe/Madrid) | escritorio | Pasa | 7.9 s |

## Fallas

### IYG-APR-01 fase A (control): una sola pareja y acciones aisladas no producen ninguna sugerencia aprendida (escritorio)

Archivo: `tests/aprendizaje.spec.ts`

```
Error: no hay sugerencia de canon ni de otra rutina aprendida

expect(received).toEqual(expected) // deep equality

- Expected  - 1
+ Received  + 3

- Array []
+ Array [
+   "Veo que hacés «registrar ingreso Puesto Feria» seguido. No hace falta buscarlo: escribime «vendí …» y lo hago yo.",
+ ]

  37 |     // Plan, A8 y A9: sin sugerencia de canon ni de otra rutina por rubro (secuencia, entrada, hábito o atajo).
  38 |     const sugeridas = vuelos.filter(aprendida).filter((v) => !/^Cada vez que hacés registrar/.test(v));
> 39 |     expect(sugeridas, 'no hay sugerencia de canon ni de otra rutina aprendida').toEqual([]);
     |                                                                                 ^
  40 |     // Observado: la secuencia por tipo de acción ("después de un ingreso, un egreso") sí se sugiere: ocurrió tres veces con rubros distintos.
  41 |     for (const v of new Set(vuelos.filter((x) => /^Cada vez que hacés registrar/.test(x)))) test.info().annotations.push({ type: 'observado', description: `sugerencia por tipo de acción en la fase A: «${v}»` });
  42 |     const memoria = (await app.golondrina.memoria())!;
    at tests/aprendizaje.spec.ts:39:81
```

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

## Observado sin resultado esperado definido

Pasos del plan marcados `[A]`: la prueba no afirma nada y anota lo que hizo la aplicación.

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

