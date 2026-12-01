import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Info } from 'lucide-react';
import { useModal } from '../hooks/useModal';

/**
 * Diálogos propios de confirmación y de aviso (reemplazan a `confirm()` y
 * `alert()` del navegador, que bloquean la pestaña, no respetan el diseño y
 * se pueden silenciar).
 *
 *   if (await confirmar({ titulo: '¿Eliminar?', mensaje: '…', peligro: true })) …
 *   await avisar('No se pudo leer el archivo.');
 *
 * `<Dialogos />` se monta una sola vez (en App).
 */
export interface OpcionesConfirmar {
  titulo: string;
  mensaje: string;
  /** Segunda línea opcional: sobre qué se está preguntando (por ejemplo, el concepto y el monto). */
  detalle?: string;
  /** Texto del botón que confirma. */
  aceptar?: string;
  cancelar?: string;
  /** Acción destructiva: botón rojo y el foco arranca en «Cancelar». */
  peligro?: boolean;
}

interface Pedido extends OpcionesConfirmar {
  tipo: 'confirmar' | 'avisar';
  resolver: (valor: boolean) => void;
}

let encolar: ((p: Pedido) => void) | null = null;

export function confirmar(opciones: OpcionesConfirmar): Promise<boolean> {
  return new Promise((resolver) => {
    if (encolar) encolar({ ...opciones, tipo: 'confirmar', resolver });
    else resolver(window.confirm(opciones.mensaje));
  });
}

export function avisar(mensaje: string, titulo = 'Aviso'): Promise<void> {
  return new Promise((resolver) => {
    if (encolar) encolar({ titulo, mensaje, tipo: 'avisar', resolver: () => resolver() });
    else {
      window.alert(mensaje);
      resolver();
    }
  });
}

export const Dialogos: React.FC = () => {
  const [cola, setCola] = useState<Pedido[]>([]);
  const actual = cola[0];
  const ventana = useRef<HTMLDivElement>(null);
  const botonInicial = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    encolar = (p) => setCola((c) => [...c, p]);
    return () => {
      encolar = null;
    };
  }, []);

  const responder = (valor: boolean) => {
    if (!actual) return;
    actual.resolver(valor);
    setCola((c) => c.slice(1));
  };

  useModal(Boolean(actual), () => responder(false), ventana);

  useEffect(() => {
    if (actual) botonInicial.current?.focus();
  }, [actual]);

  if (!actual) return null;

  const esAviso = actual.tipo === 'avisar';
  const Icono = actual.peligro ? AlertTriangle : Info;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) responder(false);
      }}
    >
      <div
        ref={ventana}
        tabIndex={-1}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="dialogo-titulo"
        aria-describedby="dialogo-mensaje"
        id="dialogo-app"
        data-tipo={actual.tipo}
        className="w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-slate-200 p-6 focus:outline-none"
      >
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              actual.peligro ? 'bg-rose-50 text-rose-600 border border-rose-200' : 'bg-indigo-50 text-indigo-600 border border-indigo-200'
            }`}
          >
            <Icono className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 id="dialogo-titulo" className="text-base font-bold text-slate-900 tracking-tight">
              {actual.titulo}
            </h2>
            <p id="dialogo-mensaje" className="text-sm text-slate-600 mt-1 leading-relaxed [overflow-wrap:anywhere]">
              {actual.mensaje}
            </p>
            {actual.detalle && (
              <p id="dialogo-detalle" className="text-xs font-semibold text-slate-800 mt-2 leading-relaxed [overflow-wrap:anywhere] line-clamp-4">
                {actual.detalle}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 mt-6">
          {!esAviso && (
            <button
              type="button"
              ref={actual.peligro ? botonInicial : undefined}
              onClick={() => responder(false)}
              className="min-h-10 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-xl transition-colors"
            >
              {actual.cancelar ?? 'Cancelar'}
            </button>
          )}
          <button
            type="button"
            ref={esAviso || !actual.peligro ? botonInicial : undefined}
            onClick={() => responder(true)}
            className={`min-h-10 px-5 py-2 text-xs font-bold text-white rounded-xl shadow-xs transition-all active:scale-95 ${
              actual.peligro ? 'bg-rose-600 hover:bg-rose-500' : 'bg-indigo-600 hover:bg-indigo-500'
            }`}
          >
            {esAviso ? 'Entendido' : actual.aceptar ?? 'Aceptar'}
          </button>
        </div>
      </div>
    </div>
  );
};
