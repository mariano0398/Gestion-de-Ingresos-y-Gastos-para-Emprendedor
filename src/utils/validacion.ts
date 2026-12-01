import { getTodayDateString } from './formatters';

/**
 * Reglas de validación compartidas por los dos formularios (rápido y completo),
 * el asistente y la restauración de respaldos. Son las mismas que exige la base
 * (supabase/schema.sql): si el front deja pasar algo que la base rechaza, la
 * persona pierde lo que cargó.
 */

/** Largo máximo de cada texto (también son CHECK en la base). */
export const LIMITES = {
  concepto: 200,
  subtipo: 60,
  cliente: 80,
  comprobante: 40,
} as const;

export const MONTO_MIN = 0.01;
/** NUMERIC(14, 2) en la base: 12 enteros y 2 decimales. */
export const MONTO_MAX = 999_999_999_999.99;

export const FECHA_MIN = '2000-01-01';

/** Texto de RN-01 (documento funcional): monto vacío, cero o negativo. */
export const AVISO_MONTO = 'Por favor ingrese un monto válido mayor a 0';

export type MontoValidado = { ok: true; valor: number } | { ok: false; error: string };

/** Valida el monto tal como lo escribió la persona ("1500", "1500.50", "1500,5"). */
export function validarMonto(texto: string): MontoValidado {
  const limpio = (texto ?? '').trim();
  const numero = Number(limpio.replace(',', '.'));
  if (!limpio || !Number.isFinite(numero) || numero <= 0) return { ok: false, error: AVISO_MONTO };
  // "1e-7" o "1E5" son números válidos para el navegador, pero no es lo que alguien quiere cargar.
  if (!/^\d+(?:[.,]\d+)?$/.test(limpio)) {
    return { ok: false, error: 'Escribí el monto solo con números, por ejemplo 1500 o 1500,50.' };
  }
  if (numero < MONTO_MIN) return { ok: false, error: 'El monto mínimo es $ 0,01.' };
  if (/[.,]\d{3,}$/.test(limpio)) return { ok: false, error: 'El monto puede tener hasta 2 decimales.' };
  if (numero > MONTO_MAX) return { ok: false, error: 'El monto es demasiado grande (máximo $ 999.999.999.999,99).' };
  return { ok: true, valor: redondearMonto(numero) };
}

/** Valida un monto que ya es número (asistente, respaldos). */
export function montoValido(valor: number): boolean {
  return Number.isFinite(valor) && redondearMonto(valor) >= MONTO_MIN && valor <= MONTO_MAX;
}

/** Los montos se guardan siempre con 2 decimales como máximo. */
export function redondearMonto(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

/** "2026-13-45" tiene el formato pero no existe. */
export function fechaReal(iso: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

/** Última fecha que acepta el formulario: un año desde hoy. */
export function fechaMaxima(): string {
  const [a, m, d] = getTodayDateString().split('-');
  return `${Number(a) + 1}-${m}-${d === '29' && m === '02' ? '28' : d}`;
}

export type FechaValidada = { ok: true; futura: boolean } | { ok: false; error: string };

export function validarFecha(iso: string): FechaValidada {
  if (!iso || !fechaReal(iso)) return { ok: false, error: 'Elegí una fecha válida.' };
  if (iso < FECHA_MIN) return { ok: false, error: 'La fecha no puede ser anterior al 01/01/2000.' };
  if (iso > fechaMaxima()) return { ok: false, error: 'La fecha no puede estar a más de un año de hoy.' };
  return { ok: true, futura: iso > getTodayDateString() };
}

/** Recorta un texto opcional al largo permitido. */
export function recortar(texto: string | undefined, max: number): string | undefined {
  if (texto === undefined || texto === null) return undefined;
  return String(texto).slice(0, max);
}
