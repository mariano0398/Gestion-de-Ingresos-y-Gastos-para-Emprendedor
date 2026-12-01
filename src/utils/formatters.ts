export function formatCurrency(amount: number, currencySymbol: string = '$'): string {
  if (isNaN(amount)) return `${currencySymbol} 0`;
  // Siempre 0 o 2 decimales: "$ 1.500" o "$ 1.500,50" (antes salía "$ 1.500,5").
  const redondeado = Math.round((Math.abs(amount) + Number.EPSILON) * 100) / 100;
  const decimales = Number.isInteger(redondeado) ? 0 : 2;
  const formatted = new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  }).format(redondeado);

  return `${amount < 0 && redondeado !== 0 ? '-' : ''}${currencySymbol} ${formatted}`;
}

/** Porcentaje con coma decimal, igual que los montos: 78.3 → "78,3%". */
export function formatPercent(value: number, decimales: number = 1): string {
  const n = Number.isFinite(value) ? value : 0;
  return `${new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  }).format(n)}%`;
}

export function formatDateSpanish(dateStr: string): string {
  if (!dateStr) return '';
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  ) {
    return 'Hoy';
  }

  if (
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate()
  ) {
    return 'Ayer';
  }

  return date.toLocaleDateString('es-ES', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: date.getFullYear() !== today.getFullYear() ? 'numeric' : undefined,
  });
}

export function formatFullDateSpanish(dateStr: string): string {
  if (!dateStr) return '';
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  const texto = date.toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  // Solo la primera letra en mayúscula: "Lunes, 30 de noviembre de 2026".
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export function getMonthLabel(monthKey: string): string {
  if (!monthKey) return '';
  const [year, month] = monthKey.split('-').map(Number);
  const date = new Date(year, month - 1, 1);
  const monthName = date.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  return monthName.charAt(0).toUpperCase() + monthName.slice(1);
}

/** Mes abreviado para pantallas angostas: "Nov 2026". */
export function getShortMonthLabel(monthKey: string): string {
  if (!monthKey) return '';
  const [year, month] = monthKey.split('-').map(Number);
  const nombre = new Date(year, month - 1, 1).toLocaleDateString('es-ES', { month: 'short' }).replace('.', '');
  return `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} ${year}`;
}

export function getTodayDateString(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCurrentMonthKey(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

// Fecha local en formato AAAA-MM-DD (toISOString usa UTC y corre el día en zonas al este de UTC).
export function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
