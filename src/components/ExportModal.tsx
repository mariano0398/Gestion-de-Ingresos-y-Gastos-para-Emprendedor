import React, { useRef } from 'react';
import { X, FileSpreadsheet, Download, Upload, Printer, RotateCcw, Database } from 'lucide-react';
import { Transaction, CategoryOption } from '../types';
import { exportTransactionsToCSV, exportBackupJSON, parseBackup } from '../utils/storage';
import { getMonthLabel } from '../utils/formatters';
import { useModal } from '../hooks/useModal';
import { avisar, confirmar } from './Dialogos';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  transactions: Transaction[];
  categories: CategoryOption[];
  selectedMonth: string;
  currencySymbol: string;
  onRestoreBackup: (transactions: Transaction[], categories?: CategoryOption[]) => void;
  onOpenResetModal?: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  transactions,
  categories,
  selectedMonth,
  currencySymbol,
  onRestoreBackup,
  onOpenResetModal,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const ventanaRef = useRef<HTMLDivElement>(null);
  useModal(isOpen, onClose, ventanaRef);

  if (!isOpen) return null;

  const monthTransactions = transactions.filter((t) => t.date.startsWith(selectedMonth));

  const handleExportCSV = () => {
    exportTransactionsToCSV(transactions, 'completo');
  };

  const handleExportMonthCSV = () => {
    exportTransactionsToCSV(monthTransactions, selectedMonth);
  };

  const handleExportJSON = () => {
    exportBackupJSON(transactions, categories);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Se limpia el selector: así se puede volver a elegir el mismo archivo (IYG-HAL-15).
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      let result: ReturnType<typeof parseBackup>;
      try {
        result = parseBackup(JSON.parse(event.target?.result as string));
      } catch (err) {
        await avisar('Error al leer el archivo JSON.', 'No se pudo restaurar');
        return;
      }
      if ('error' in result) {
        await avisar(result.error, 'No se pudo restaurar');
        return;
      }
      const acepta = await confirmar({
        titulo: '¿Restaurar este respaldo?',
        mensaje: `Se van a reemplazar todos los movimientos actuales por los ${result.transactions.length} del respaldo. ¿Continuar?`,
        aceptar: 'Sí, reemplazar',
        peligro: true,
      });
      if (!acepta) return;
      onRestoreBackup(result.transactions, result.categories);
      await avisar('¡Copia de seguridad restaurada con éxito!', 'Respaldo restaurado');
      onClose();
    };
    reader.onerror = () => {
      void avisar('Error al leer el archivo JSON.', 'No se pudo restaurar');
    };
    reader.readAsText(file);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs"
      onMouseDown={(e) => {
        // Clic en el fondo oscuro: cierra.
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={ventanaRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Exportar & Respaldos" className="ventana-modal relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col focus:outline-none">
        
        {/* Header (fijo: el título y la X siempre quedan a la vista) */}
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 sm:py-5 border-b border-slate-100 bg-slate-50/80 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <Download className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-800 tracking-tight">
                Exportar & Respaldos
              </h2>
              <p className="text-xs text-slate-500">
                Descarga tus datos en Excel, crea copias de seguridad o imprime informes
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            aria-label="Cerrar ventana"
            className="boton-icono text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-full"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Content (hace scroll si la pantalla es baja) */}
        <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1 min-h-0">
          
          {/* Option 1: Excel CSV */}
          <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 hover:bg-white hover:shadow-xs transition-all">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200/60 flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-xs font-bold text-slate-900">
                  Exportar a Excel / Planilla (CSV)
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Compatible con Excel, Google Sheets, LibreOffice y Calc.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    data-golondrina="exportar-excel"
                    onClick={handleExportMonthCSV}
                    className="px-3.5 py-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition-colors"
                  >
                    Descargar Mes ({getMonthLabel(selectedMonth)})
                  </button>
                  <button
                    data-golondrina="exportar-excel"
                    onClick={handleExportCSV}
                    className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors"
                  >
                    Historial Completo
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Option 2: JSON Backup */}
          <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 hover:bg-white hover:shadow-xs transition-all">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200/60 flex items-center justify-center shrink-0">
                <Database className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-xs font-bold text-slate-900">
                  Copia de Seguridad y Restauración (JSON)
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Guarda una copia completa o restaura en otra computadora o celular.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    data-golondrina="respaldo"
                    onClick={handleExportJSON}
                    className="px-3.5 py-1.5 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl transition-colors"
                  >
                    Descargar Respaldo
                  </button>
                  
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleImportFile}
                    accept=".json"
                    aria-label="Archivo de respaldo (JSON)"
                    className="hidden"
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" /> Restaurar Archivo
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Option 3: Print */}
          <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 hover:bg-white hover:shadow-xs transition-all">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center shrink-0">
                <Printer className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-xs font-bold text-slate-900">
                  Imprimir Informe / Guardar en PDF
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Genera una versión imprimible limpia o guarda el reporte en formato PDF.
                </p>
                <div className="mt-3">
                  <button
                    data-golondrina="imprimir"
                    onClick={handlePrint}
                    className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors"
                  >
                    Imprimir Vista Actual
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Option 4: Restablecer Datos */}
          <div className="p-4 rounded-2xl border border-amber-200/80 bg-amber-50/40 hover:bg-amber-50/70 hover:shadow-xs transition-all">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 border border-amber-200 flex items-center justify-center shrink-0">
                <RotateCcw className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-xs font-bold text-slate-900">
                  Restablecer Datos del Sistema
                </h3>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Vacía los movimientos de prueba para empezar de cero en producción o recarga los ejemplos.
                </p>
                <div className="mt-3">
                  <button
                    onClick={() => {
                      onClose();
                      if (onOpenResetModal) onOpenResetModal();
                    }}
                    className="px-3.5 py-1.5 text-xs font-bold text-amber-800 bg-amber-100/90 hover:bg-amber-200 border border-amber-300 rounded-xl transition-colors flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Abrir panel para Restablecer Datos</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-5 sm:px-6 py-3 sm:py-4 border-t border-slate-100 bg-slate-50 shrink-0">
          <button
            onClick={onClose}
            className="min-h-10 px-5 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl shadow-xs transition-all"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
