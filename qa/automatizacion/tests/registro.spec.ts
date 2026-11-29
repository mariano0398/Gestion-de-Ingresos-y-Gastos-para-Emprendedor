import { randomBytes } from 'node:crypto';
import type { Page } from '@playwright/test';
import { expect, test, ORIGEN_APP } from '../fixtures/nube';
import { NuevaClave } from '../pages/nube.page';

/* Registro y recuperación de contraseña (propuesta del PR #7) contra una Supabase SIMULADA (fixtures/nube.ts).
   En una versión sin esas pantallas (main) las pruebas se omiten: lo que dice un PR o un README no es funcionalidad
   implementada. No prueba el envío de correos, que el enlace sea de un solo uso ni su vencimiento, ni los límites de
   intentos del servicio real. */

const clave = () => `Pw-${randomBytes(9).toString('base64url')}`;
/* Un cambio solo del fragmento no recarga la página: se pasa por una página en blanco para que la aplicación lea el enlace al arrancar. */
async function abrirEnlace(page: Page, fragmento: string) {
  await page.goto('about:blank');
  await page.goto(`/${fragmento}`);
}
const correo = () => `qa-${randomBytes(3).toString('hex')}@example.test`;

test.describe('Registro y recuperación de contraseña (simulados)', () => {
  test.beforeEach(async ({ ingreso, page }) => {
    await page.goto('/');
    await expect(ingreso.formulario).toBeVisible();
    test.skip(!(await ingreso.tieneRegistro()), 'esta versión no tiene «Crear una cuenta» ni «¿Olvidaste tu contraseña?»');
  });

  test('IYG-REG-01 la pantalla de ingreso ofrece crear una cuenta y recuperar la contraseña, y se puede volver @nube @registro @P0', async ({ ingreso }) => {
    await ingreso.crearCuenta.click();
    await expect(ingreso.claveRepetida).toBeVisible();
    await ingreso.volver.click();
    await expect(ingreso.claveRepetida).toHaveCount(0);
    await ingreso.olvide.click();
    await expect(ingreso.clave).toHaveCount(0);
    await expect(ingreso.enviar).toHaveText('Enviar enlace');
  });

  test('IYG-REG-02 dos contraseñas distintas o de menos de 8 caracteres no crean la cuenta @nube @registro @P0', async ({ ingreso, nube }) => {
    const c = correo();
    await ingreso.completarRegistro(c, clave(), clave());
    await expect(ingreso.error).toHaveText('Las contraseñas no coinciden.');
    await ingreso.clave.fill('corta12');
    await ingreso.claveRepetida.fill('corta12');
    await ingreso.enviar.click();
    // El campo exige 8 caracteres (minLength): el navegador no deja enviar.
    expect(await ingreso.clave.evaluate((e: HTMLInputElement) => e.validity.tooShort)).toBe(true);
    expect(nube.pedidosA('POST', '/auth/v1/signup'), 'ningún pedido de registro salió').toHaveLength(0);
  });

  test('IYG-REG-03 con confirmación de correo, registrarse avisa que hay que confirmar y no inicia sesión @nube @registro @P0', async ({ ingreso, nube, page }) => {
    nube.confirmarCorreo = true;
    await ingreso.completarRegistro(correo(), clave());
    await expect(ingreso.aviso).toContainText('Te mandamos un email para confirmar la cuenta');
    await expect(page.locator('header h1')).toHaveCount(0);
    const [pedido] = nube.pedidosA('POST', '/auth/v1/signup');
    expect(pedido.consulta.get('redirect_to'), 'el enlace de confirmación vuelve a la propia aplicación').toBe(ORIGEN_APP);
  });

  test('IYG-REG-04 sin confirmación de correo, registrarse inicia sesión y abre la aplicación @nube @registro @P1', async ({ ingreso, nube, page }) => {
    nube.confirmarCorreo = false;
    await ingreso.completarRegistro(correo(), clave());
    await expect(page.locator('header h1')).toBeVisible();
    await expect(page.locator('aside').getByRole('button', { name: 'Cerrar sesión' })).toBeVisible();
  });

  test('IYG-REG-05 registrarse con un correo que ya existe no revela que la cuenta existe @nube @registro @P1', async ({ ingreso, nube }) => {
    const existente = nube.usuario();
    nube.confirmarCorreo = false; // proyecto sin confirmación de correo: el servicio contesta «User already registered»
    await ingreso.completarRegistro(existente.email, clave());
    const respuesta = ((await ingreso.error.count()) ? await ingreso.error.innerText() : await ingreso.aviso.innerText()).trim();
    test.info().annotations.push({ type: 'observado', description: `respuesta al registrar un correo existente (proyecto sin confirmación de correo): «${respuesta}»` });
    expect(respuesta, 'el mensaje delata que el correo ya tiene cuenta').not.toMatch(/ya hay una cuenta|ya existe|already/i);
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
