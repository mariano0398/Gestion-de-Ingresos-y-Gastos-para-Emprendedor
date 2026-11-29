import { expect, type Locator, type Page } from '@playwright/test';

/* Pantallas del modo nube: ingreso, registro, recuperación de contraseña y cola de cambios sin conexión.
   Es el único lugar con selectores de estas pantallas. */

export const PREFIJO_COLA = 'gastos-pendientes-nube:';
export const PREFIJO_GOLONDRINA = 'golondrina:germania-finanzas';

export class Ingreso {
  constructor(private page: Page) {}
  get formulario() { return this.page.getByTestId('login-form'); }
  get email() { return this.formulario.getByLabel('Email'); }
  get clave() { return this.formulario.getByLabel(/^Contraseña/); }
  get claveRepetida() { return this.formulario.getByLabel(/^Repetí la contraseña/); }
  get enviar() { return this.formulario.locator('button[type="submit"]'); }
  get crearCuenta() { return this.formulario.getByRole('button', { name: 'Crear una cuenta' }); }
  get olvide() { return this.formulario.getByRole('button', { name: '¿Olvidaste tu contraseña?' }); }
  get volver() { return this.formulario.getByRole('button', { name: 'Volver a ingresar' }); }
  get error() { return this.formulario.getByRole('alert'); }
  get aviso() { return this.formulario.getByRole('status'); }
  /* La versión sin registro ni recuperación (main) no tiene estos enlaces. */
  async tieneRegistro() { return (await this.crearCuenta.count()) > 0 && (await this.olvide.count()) > 0; }

  async iniciarSesion(correo: string, clave: string) {
    await expect(this.formulario).toBeVisible();
    await this.email.fill(correo);
    await this.clave.fill(clave);
    await this.enviar.click();
  }
  async completarRegistro(correo: string, clave: string, repetida = clave) {
    await this.crearCuenta.click();
    await this.email.fill(correo);
    await this.clave.fill(clave);
    await this.claveRepetida.fill(repetida);
    await this.enviar.click();
  }
  async pedirEnlace(correo: string) {
    await this.olvide.click();
    await this.email.fill(correo);
    await this.enviar.click();
  }
}

export class NuevaClave {
  constructor(private page: Page) {}
  get formulario() { return this.page.getByTestId('nueva-clave-form'); }
  get clave() { return this.formulario.getByLabel(/^Contraseña nueva/); }
  get repetida() { return this.formulario.getByLabel(/^Repetí la contraseña nueva/); }
  get enviar() { return this.formulario.locator('button[type="submit"]'); }
  get error() { return this.formulario.getByRole('alert'); }
  async cambiar(clave: string, repetida = clave) {
    await this.clave.fill(clave);
    await this.repetida.fill(repetida);
    await this.enviar.click();
  }
}

/* Cola de cambios que quedaron sin subir (por usuario, en localStorage). */
export class Cola {
  constructor(private page: Page) {}
  async de(userId: string): Promise<any[]> {
    return this.page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '[]'), PREFIJO_COLA + userId);
  }
  async claves(): Promise<string[]> {
    return this.page.evaluate((p) => Object.keys(localStorage).filter((k) => k.startsWith(p)), PREFIJO_COLA);
  }
  async clavesDeGolondrina(): Promise<string[]> {
    return this.page.evaluate((p) => Object.keys(localStorage).filter((k) => k.startsWith(p)), PREFIJO_GOLONDRINA);
  }
  async memoriaDeGolondrina(clave: string): Promise<any | null> {
    const crudo = await this.page.evaluate((k) => localStorage.getItem(k), clave);
    return crudo ? JSON.parse(crudo) : null;
  }
  /* Lo que la aplicación escucha cuando vuelve internet. */
  async volverInternet() { await this.page.evaluate(() => window.dispatchEvent(new Event('online'))); }
}

export function cerrarSesion(page: Page): Locator { return page.locator('aside').getByRole('button', { name: 'Cerrar sesión' }); }
