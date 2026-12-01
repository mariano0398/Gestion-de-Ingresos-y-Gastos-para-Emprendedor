import { RefObject, useEffect, useRef } from 'react';

/**
 * Comportamiento común de las ventanas modales:
 *  - Escape cierra la ventana que está más arriba (y solo esa).
 *  - Al cerrar, el foco vuelve al botón que la abrió.
 *  - Al abrir, el foco entra en la ventana (si nada adentro lo tomó ya).
 */
const pila: symbol[] = [];
const oyentes = new Set<(abiertas: number) => void>();

const avisar = () => oyentes.forEach((f) => f(pila.length));

// Último control usado fuera de cualquier ventana: es a donde vuelve el foco al cerrar.
// (No alcanza con mirar document.activeElement al abrir: un campo con autoFocus ya se lo llevó,
// y Safari no le da foco a un botón cuando se le hace clic.)
let ultimoFuera: HTMLElement | null = null;
const SELECTOR_ENFOCABLE = 'button, a[href], input, select, textarea, [tabindex]';
function recordar(e: Event) {
  const destino = e.target instanceof Element ? (e.target.closest(SELECTOR_ENFOCABLE) as HTMLElement | null) : null;
  if (!destino || destino.closest('[aria-modal="true"]') || destino.closest('golondrina-asistente')) return;
  ultimoFuera = destino;
}
if (typeof document !== 'undefined') {
  document.addEventListener('focusin', recordar, true);
  document.addEventListener('pointerdown', recordar, true);
}

/** Avisa cada vez que cambia la cantidad de ventanas abiertas (lo usa el asistente para no taparlas). */
export function alCambiarModales(f: (abiertas: number) => void): () => void {
  oyentes.add(f);
  return () => {
    oyentes.delete(f);
  };
}

export function useModal(abierto: boolean, alCerrar: () => void, ventana?: RefObject<HTMLElement | null>) {
  const cerrar = useRef(alCerrar);
  cerrar.current = alCerrar;

  useEffect(() => {
    if (!abierto) return;
    const id = Symbol('modal');
    pila.push(id);
    avisar();
    const nodo = ventana?.current;
    const activo = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    // Quién la abrió: el control con foco (si no es de esta misma ventana) o el último usado fuera de las ventanas.
    const previo = activo && !nodo?.contains(activo) ? activo : ultimoFuera;

    if (nodo && !nodo.contains(document.activeElement)) nodo.focus();

    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || pila[pila.length - 1] !== id) return;
      // El asistente tiene su propio Escape (cierra su panel): no debe cerrar además la ventana de atrás.
      if (e.target instanceof Element && e.target.closest('golondrina-asistente')) return;
      e.preventDefault();
      cerrar.current();
    };
    document.addEventListener('keydown', alTeclear);

    return () => {
      document.removeEventListener('keydown', alTeclear);
      const i = pila.indexOf(id);
      if (i >= 0) pila.splice(i, 1);
      avisar();
      if (previo && document.contains(previo)) previo.focus();
    };
  }, [abierto, ventana]);
}
