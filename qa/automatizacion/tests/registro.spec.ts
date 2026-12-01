import { randomBytes } from 'node:crypto';
import type { Page } from '@playwright/test';
import { expect, test, ORIGEN_APP } from '../fixtures/nube';
import { NuevaClave } from '../pages/nube.page';

/* Recuperación de contraseña contra una Supabase SIMULADA (fixtures/nube.ts). No hay registro público (RN-08):
   las cuentas las crea el administrador. En una versión sin «¿Olvidaste tu contraseña?» las pruebas se omiten. No prueba el envío de correos, que el enlace sea de un solo uso ni su vencimiento, ni los límites de
   intentos del servicio real. */

const clave = () => `Pw-${randomBytes(9).toString('base64url')}`;
/* Un cambio solo del fragmento no recarga la página: se pasa por una página en blanco para que la aplicación lea el enlace al arrancar. */
async function abrirEnlace(page: Page, fragmento: string) {
  await page.goto('about:blank');
  await page.goto(`/${fragmento}`);
}
const correo = () => `qa-${randomBytes(3).toString('hex')}@example.test`;

test.describe('Ingreso sin registro público y recuperación de contraseña (simulados)', () => {
  test.beforeEach(async ({ ingreso, page }) => {
    await page.goto('/');
    await expect(ingreso.formulario).toBeVisible();
    test.skip((await ingreso.olvide.count()) === 0, 'esta versión no tiene «¿Olvidaste tu contraseña?»');
  });

  test('IYG-REG-01 la pantalla de ingreso ofrece recuperar la contraseña pero no crear una cuenta (RN-08), y se puede volver @nube @registro @P0', async ({ ingreso, nube, page }) => {
    await expect(ingreso.crearCuenta, 'RN-08: no hay registro público').toHaveCount(0);
    await expect(page.getByText(/crear (una )?cuenta|registrarse/i)).toHaveCount(0);
    await ingreso.olvide.click();
    await expect(ingreso.clave).toHaveCount(0);
    await expect(ingreso.enviar).toHaveText('Enviar enlace');
    await ingreso.volver.click();
    await expect(ingreso.clave).toBeVisible();
    expect(nube.pedidosA('POST', '/auth/v1/signup'), 'ningún pedido de registro salió').toHaveLength(0);
  });

  test('IYG-REG-06 pedir el enlace de recuperación responde igual exista o no la cuenta y vuelve a la aplicación @nube @registro @P0', async ({ ingreso, nube }) => {
    const existente = nube.usuario();
    await ingreso.pedirEnlace(existente.email);
    await expect(ingreso.aviso).toBeVisible();
    const conCuenta = await ingreso.aviso.innerText();
    await ingreso.volver.click();
    await ingreso.pedirEnlace(correo());
    await expect(ingreso.aviso).toBeVisible();
    expect(await ingreso.aviso.innerText()).toBe(conCuenta);
    const pedidos = nube.pedidosA('POST', '/auth/v1/recover');
    expect(pedidos).toHaveLength(2);
    for (const p of pedidos) expect(p.consulta.get('redirect_to')).toBe(ORIGEN_APP);
  });

  test('IYG-REG-07 si el servicio limita los enlaces, se avisa que hay que esperar @nube @registro @P2', async ({ ingreso, nube }) => {
    nube.limiteDeEnlaces = true;
    await ingreso.pedirEnlace(correo());
    await expect(ingreso.error).toContainText('Esperá un minuto');
  });

  test('IYG-REG-08 abrir el enlace de recuperación pide la contraseña nueva, la cambia y entra @nube @registro @P0', async ({ nube, page }) => {
    const u = nube.usuario();
    const nueva = clave();
    await abrirEnlace(page, nube.enlaceDeRecuperacion(u));
    const pantalla = new NuevaClave(page);
    await expect(pantalla.formulario, 'primero se elige la contraseña, antes de ver la aplicación').toBeVisible();
    await expect(page.locator('header h1')).toHaveCount(0);
    await pantalla.cambiar(nueva, clave());
    await expect(pantalla.error).toHaveText('Las contraseñas no coinciden.');
    await pantalla.cambiar(nueva);
    await expect(page.locator('header h1')).toBeVisible();
    expect(nube.pedidosA('PUT', '/auth/v1/user')).toHaveLength(1);
    expect(u.password, 'la contraseña del servidor cambió').toBe(nueva);
    expect(page.url(), 'el fragmento con el token se borra de la dirección').not.toContain('access_token');
  });

  test('IYG-REG-09 la contraseña nueva igual a la anterior se rechaza con un aviso @nube @registro @P2', async ({ nube, page }) => {
    const u = nube.usuario();
    await abrirEnlace(page, nube.enlaceDeRecuperacion(u));
    const pantalla = new NuevaClave(page);
    await pantalla.cambiar(u.password);
    await expect(pantalla.error).toContainText('distinta de la anterior');
  });

  test('IYG-REG-10 un enlace de recuperación vencido avisa a la persona en lugar de dejarla en el ingreso sin explicación @nube @registro @P1', async ({ ingreso, nube, page }) => {
    await abrirEnlace(page, nube.enlaceVencido());
    await expect(ingreso.formulario).toBeVisible();
    const textos = await page.locator('body').innerText();
    expect(textos, 'ningún aviso de que el enlace venció o no sirve').toMatch(/venci|expir|no sirve|inválid|invalid|nuevo enlace|otro enlace/i);
  });

  test('IYG-REG-11 una dirección con #type=recovery pero sin enlace real no muestra la pantalla de contraseña nueva a quien ya inició sesión @nube @registro @P2', async ({ ingreso, nube, page }) => {
    const u = nube.usuario();
    await ingreso.iniciarSesion(u.email, u.password);
    await expect(page.locator('header h1')).toBeVisible();
    await abrirEnlace(page, '#type=recovery');
    await expect(page.locator('header h1').or(page.getByTestId('nueva-clave-form'))).toBeVisible();
    expect(await page.getByTestId('nueva-clave-form').count(), 'se muestra «Elegí tu contraseña nueva» sin haber pedido ni abierto ningún enlace').toBe(0);
  });
});
