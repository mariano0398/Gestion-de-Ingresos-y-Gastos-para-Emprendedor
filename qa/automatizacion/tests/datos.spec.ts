import { expect, test } from '../fixtures/app';

test.describe('Datos de ejemplo', () => {
  /* IYG-HAL-47: la fecha de los ejemplos se calculaba en UTC y de noche corría los movimientos un día. */
  test('IYG-DAT-01 de noche en Buenos Aires los datos de ejemplo usan la fecha local, no la de UTC (IYG-HAL-47) @P2', async ({ abrir, page }) => {
    // 22:30 del 2026-11-19 en Buenos Aires son las 01:30 del 2026-11-20 en UTC.
    await page.clock.setSystemTime(new Date('2026-11-19T22:30:00-03:00'));
    const app = await abrir('ejemplo');
    const fechas = (await app.guardados()).map((t) => t.date as string);
    expect(fechas.length).toBeGreaterThan(0);
    expect(fechas.filter((f) => f > '2026-11-19'), 'ningún ejemplo queda en el futuro').toEqual([]);
    expect(fechas, 'hay ejemplos de hoy (2026-11-19)').toContain('2026-11-19');
  });
});
