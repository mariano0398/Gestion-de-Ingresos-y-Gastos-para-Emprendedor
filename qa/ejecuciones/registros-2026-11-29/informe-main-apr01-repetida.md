# 21.80 Ejecución automática del 2026-11-29 (Playwright)

- Versión probada: rama `fix/hallazgos-qa-2026-11-29`, commit `4794fb6`, dist compilado el 2026-11-29 08:01.
- Herramienta: Playwright 1.64.1, Chrome del equipo.
- Entorno: aislado con `bwrap` (`correr.sh`), sin red; la aplicación se sirve desde su `dist/` en loopback (modo local, sin Supabase).
- Reloj simulado: 2026-11-19 12:00 (Buenos Aires); cada prueba abre la aplicación en un contexto nuevo, con los datos de prueba del plan (DS-01) o los que indica el caso.
- Resultado: **2 de 2 pruebas pasan**.

## Resumen

| Prueba | Proyecto | Resultado | Tiempo |
|---|---|---|---|
| IYG-APR-01 fase A (control): una sola pareja y acciones aisladas no producen ninguna sugerencia aprendida | escritorio | Pasa | 14.9 s |
| IYG-APR-01 fase A (control): una sola pareja y acciones aisladas no producen ninguna sugerencia aprendida | escritorio | Pasa | 14.6 s |
## Observado sin resultado esperado definido

Pasos del plan marcados `[A]`: la prueba no afirma nada y anota lo que hizo la aplicación.

- IYG-APR-01 fase A (control): una sola pareja y acciones aisladas no producen ninguna sugerencia aprendida: sugerencia por tipo de acción en la fase A: «Cada vez que hacés registrar una venta diciéndomela, por ejemplo «vendí 32.500 en la feria», después seguís con «Registrar gasto». ¿Te lo adelanto?»
- IYG-APR-01 fase A (control): una sola pareja y acciones aisladas no producen ninguna sugerencia aprendida: sugerencia por tipo de acción en la fase A: «Cada vez que hacés registrar una venta diciéndomela, por ejemplo «vendí 32.500 en la feria», después seguís con «Registrar gasto». ¿Te lo adelanto?»

