import { PaymentMethod } from '../types';

/**
 * Medios de pago: una sola lista para el formulario rápido, el completo, los
 * filtros, las tablas, el reporte impreso y el CSV (antes cada uno tenía la suya).
 */
export const MEDIOS_DE_PAGO: { id: PaymentMethod; nombre: string }[] = [
  { id: 'efectivo', nombre: 'Efectivo' },
  { id: 'transferencia', nombre: 'Transferencia' },
  { id: 'mercado_pago', nombre: 'Mercado Pago' },
  { id: 'tarjeta_debito', nombre: 'Tarjeta de Débito' },
  { id: 'tarjeta_credito', nombre: 'Tarjeta de Crédito' },
  { id: 'otro', nombre: 'Otro medio' },
];

/** El mismo valor inicial en los dos formularios. */
export const MEDIO_POR_DEFECTO: PaymentMethod = 'efectivo';

/** Nombre visible de un medio de pago ("tarjeta_debito" → "Tarjeta de Débito"). */
export function nombreDelMedio(id: string | undefined | null): string {
  return MEDIOS_DE_PAGO.find((m) => m.id === id)?.nombre ?? (id ? String(id) : 'Efectivo');
}
