import React, { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import { Transaction, CategoryOption } from './types';
import { 
  loadTransactions, 
  saveTransactions, 
  loadCategories, 
  saveCategories, 
  exportTransactionsToCSV 
} from './utils/storage';
import { 
  isSupabaseConfigured,
  fetchTransactionsFromSupabase,
  syncTransactionToSupabase,
  deleteTransactionFromSupabase,
  replaceAllTransactionsInSupabase,
  aplicarPendientes,
  leerPendientes,
  subirPendientes,
  fetchCategoriesFromSupabase,
  saveCategoriesToSupabase,
  signOut,
  Result,
} from './lib/supabase';
import { BRAND } from './config/brand';
import { asistente, accionesDeFinanzas, FiltroHistorial } from './asistente';
import { 
  getCurrentMonthKey, 
  getTodayDateString, 
  formatCurrency, 
  getMonthLabel,
  getShortMonthLabel,
  formatFullDateSpanish
} from './utils/formatters';
import { AVISO_MONTO, LIMITES, montoValido, recortar, redondearMonto, validarFecha } from './utils/validacion';
import { nombreDelMedio } from './utils/mediosDePago';
import { alCambiarModales } from './hooks/useModal';
import { Dialogos, confirmar } from './components/Dialogos';
import { getSampleTransactions } from './data/sampleTransactions';

// Cada vista y cada ventana se descarga recién cuando se usa (antes todo iba en un solo archivo de 1 MB).
const Dashboard = lazy(() => import('./components/Dashboard').then((m) => ({ default: m.Dashboard })));
const DailyView = lazy(() => import('./components/DailyView').then((m) => ({ default: m.DailyView })));
const CategoryBreakdown = lazy(() => import('./components/CategoryBreakdown').then((m) => ({ default: m.CategoryBreakdown })));
const TransactionsTable = lazy(() => import('./components/TransactionsTable').then((m) => ({ default: m.TransactionsTable })));
const TransactionModal = lazy(() => import('./components/TransactionModal').then((m) => ({ default: m.TransactionModal })));
const ExportModal = lazy(() => import('./components/ExportModal').then((m) => ({ default: m.ExportModal })));
const ResetDataModal = lazy(() => import('./components/ResetDataModal').then((m) => ({ default: m.ResetDataModal })));
import { DEFAULT_CATEGORIES } from './data/initialCategories';
import { 
  LayoutDashboard, 
  CalendarDays,
  Calendar,
  Boxes, 
  ReceiptText, 
  Download, 
  RotateCcw,
  Plus, 
  ChevronLeft, 
  ChevronRight, 
  Menu, 
  X,
  LogOut,
  AlertTriangle
} from 'lucide-react';

/** Id único de un movimiento (no se repite entre equipos ni entre cuentas). */
const nuevoId = () => `tx-${typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`}`;

type Vista = 'dashboard' | 'daily' | 'categories' | 'history';

// Cada vista tiene su dirección: se puede recargar, compartir y usar el botón Atrás.
const RUTAS: Record<Vista, string> = {
  dashboard: '#/',
  daily: '#/diario',
  categories: '#/insumos',
  history: '#/historial',
};

function vistaDeLaDireccion(): Vista | null {
  const hash = window.location.hash;
  if (hash === '' || hash === '#') return 'dashboard';
  const vista = (Object.keys(RUTAS) as Vista[]).find((v) => RUTAS[v] === hash);
  return vista ?? null;
}

/** Días que tiene un mes "AAAA-MM". */
const diasDelMes = (mes: string) => {
  const [a, m] = mes.split('-').map(Number);
  return new Date(a, m, 0).getDate();
};

const Cargando = () => (
  <div className="py-16 text-center text-sm text-slate-400" role="status">
    Cargando…
  </div>
);

export default function App() {
  // En modo nube los datos salen de Supabase (nunca los de ejemplo ni los
  // guardados en el navegador); en modo local, del navegador.
  const [transactions, setTransactions] = useState<Transaction[]>(() => (isSupabaseConfigured ? [] : loadTransactions()));
  const [categories, setCategories] = useState<CategoryOption[]>(() => (isSupabaseConfigured ? DEFAULT_CATEGORIES : loadCategories()));
  const [cloudLoaded, setCloudLoaded] = useState<boolean>(!isSupabaseConfigured);
  const [syncError, setSyncError] = useState<string | null>(null);
  const currencySymbol = '$'; // Pesos argentinos únicamente
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getCurrentMonthKey());
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayDateString());
  const [currentView, setVista] = useState<Vista>(() => vistaDeLaDireccion() ?? 'dashboard');
  // Pestaña elegida en Insumos & Categorías (el título de la pantalla depende de ella).
  const [tipoCategorias, setTipoCategorias] = useState<'egreso' | 'ingreso'>('egreso');
  const cuerpoRef = useRef<HTMLDivElement>(null);

  const setCurrentView = useCallback((vista: Vista) => {
    setVista(vista);
    if (window.location.hash !== RUTAS[vista] && !(vista === 'dashboard' && window.location.hash === '')) {
      window.history.pushState(null, '', RUTAS[vista]);
    }
  }, []);

  // Botones Atrás / Adelante del navegador y direcciones escritas a mano.
  useEffect(() => {
    const alNavegar = () => {
      const vista = vistaDeLaDireccion();
      if (vista) setVista(vista);
    };
    window.addEventListener('popstate', alNavegar);
    window.addEventListener('hashchange', alNavegar);
    return () => {
      window.removeEventListener('popstate', alNavegar);
      window.removeEventListener('hashchange', alNavegar);
    };
  }, []);

  // Cada vista abre desde arriba (antes heredaba el scroll de la anterior).
  useEffect(() => {
    cuerpoRef.current?.scrollTo(0, 0);
  }, [currentView]);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);

  // Modals state
  const [isTxModalOpen, setIsTxModalOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [modalDefaultType, setModalDefaultType] = useState<'egreso' | 'ingreso'>('egreso');
  const [modalDefaultDate, setModalDefaultDate] = useState<string>(getTodayDateString());
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  // Asistente Golondrina: formulario con rubro elegido y filtros del historial pedidos por voz/texto
  const [modalDefaultCategory, setModalDefaultCategory] = useState<{ id?: string; sub?: string; amount?: string } | null>(null);
  const [filtroHistorial, setFiltroHistorial] = useState<FiltroHistorial | null>(null);

  useEffect(() => {
    asistente.montar();
    // Con una ventana abierta, Golondrina no muestra avisos ni deja su panel encima.
    const soltar = alCambiarModales((abiertas) => asistente.pausar(abiertas > 0));
    return () => {
      soltar();
      asistente.destruir();
    };
  }, []);

  // Contexto para Golondrina: pantalla actual y mes que se está mirando.
  useEffect(() => {
    asistente.contexto(currentView, { mes: selectedMonth });
  }, [currentView, selectedMonth]);

  // Modo local: se guarda en el navegador
  useEffect(() => {
    if (!isSupabaseConfigured) saveTransactions(transactions);
  }, [transactions]);

  useEffect(() => {
    if (!isSupabaseConfigured) saveCategories(categories);
  }, [categories]);

  // Modo nube: carga inicial desde Supabase
  const reloadFromCloud = React.useCallback(async () => {
    if (!isSupabaseConfigured) return;
    // Primero se sube lo que quedó esperando conexión; lo que siga pendiente se respeta sobre lo leído.
    await subirPendientes();
    const [txRes, catRes] = await Promise.all([fetchTransactionsFromSupabase(), fetchCategoriesFromSupabase()]);
    if (txRes.ok) setTransactions(aplicarPendientes(txRes.data || [], await leerPendientes()));
    else setSyncError(txRes.error || 'No se pudieron leer los datos.');
    if (catRes.ok && catRes.data) setCategories(catRes.data);
    else if (!catRes.ok) setSyncError(catRes.error || 'No se pudieron leer las categorías.');
    setCloudLoaded(true);
  }, []);

  useEffect(() => {
    reloadFromCloud();
    // Al volver internet se suben los cambios que quedaron en este equipo.
    window.addEventListener('online', reloadFromCloud);
    return () => window.removeEventListener('online', reloadFromCloud);
  }, [reloadFromCloud]);

  // Si un guardado en la nube falla, se avisa y se vuelve a leer lo que hay allá
  // (antes fallaba en silencio y la pantalla mostraba datos que no estaban guardados).
  const handleCloudResult = (result: Result) => {
    if (result.pendiente) {
      setSyncError('Sin conexión: el cambio quedó guardado en este equipo y se sube solo cuando vuelva internet.');
      return;
    }
    if (!result.ok) {
      setSyncError(result.error || 'No se pudo guardar en la nube.');
      // Sin conexión no se recarga: se pisaría lo que la persona acaba de cargar.
      if (!result.sinConexion) reloadFromCloud();
    }
  };

  useEffect(() => {
    if (!syncError) return;
    const t = setTimeout(() => setSyncError(null), 8000);
    return () => clearTimeout(t);
  }, [syncError]);

  const updateCategories = (next: CategoryOption[]) => {
    setCategories(next);
    if (isSupabaseConfigured) saveCategoriesToSupabase(next).then(handleCloudResult);
  };

  // El mes del encabezado y el día de «Registro por Día» van siempre juntos.
  const cambiarMes = useCallback((mes: string) => {
    setSelectedMonth(mes);
    setSelectedDate((actual) => {
      if (actual.startsWith(mes)) return actual;
      if (mes === getCurrentMonthKey()) return getTodayDateString();
      const dia = Math.min(Number(actual.slice(8, 10)) || 1, diasDelMes(mes));
      return `${mes}-${String(dia).padStart(2, '0')}`;
    });
  }, []);

  const moverMes = (delta: number) => {
    const [year, month] = selectedMonth.split('-').map(Number);
    const date = new Date(year, month - 1 + delta, 1);
    cambiarMes(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`);
  };
  const handlePrevMonth = () => moverMes(-1);
  const handleNextMonth = () => moverMes(1);

  const handleOpenAddTx = (type: 'egreso' | 'ingreso' = 'egreso', customDate?: string) => {
    setEditingTransaction(null);
    setModalDefaultCategory(null);
    setModalDefaultType(type);
    setModalDefaultDate(customDate || getTodayDateString());
    setIsTxModalOpen(true);
  };

  const handleOpenAddTxWithCategory = (type: 'egreso' | 'ingreso' = 'egreso', categoryId?: string) => {
    setEditingTransaction(null);
    setModalDefaultCategory(categoryId ? { id: categoryId } : null);
    setModalDefaultType(type);
    setModalDefaultDate(getTodayDateString());
    setIsTxModalOpen(true);
  };

  const handleEditTx = (tx: Transaction) => {
    setEditingTransaction(tx);
    setIsTxModalOpen(true);
  };

  const handleDeleteTx = async (id: string) => {
    const tx = transactions.find((t) => t.id === id);
    const acepta = await confirmar({
      titulo: 'Eliminar registro',
      mensaje: '¿Estás seguro de que deseas eliminar este registro?',
      detalle: tx ? `${tx.description || tx.categoryName} · ${tx.type === 'ingreso' ? '+' : '-'}${formatCurrency(tx.amount, currencySymbol)}` : undefined,
      aceptar: 'Eliminar',
      peligro: true,
    });
    if (!acepta) return;
    setTransactions((prev) => prev.filter((t) => t.id !== id));
    deleteTransactionFromSupabase(id).then(handleCloudResult);
  };

  /**
   * Guarda un movimiento nuevo o editado. Devuelve el resultado para que el
   * formulario sepa si puede limpiarse o cerrarse: si la nube lo rechaza, en
   * pantalla no cambia nada y la persona no pierde lo que cargó.
   */
  const handleSaveTx = async (
    txData: Omit<Transaction, 'id' | 'createdAt'>,
    editingId?: string
  ): Promise<Result> => {
    const amount = redondearMonto(Number(txData.amount));
    if (!montoValido(amount)) return { ok: false, error: AVISO_MONTO };
    const fecha = validarFecha(txData.date);
    if (fecha.ok === false) return { ok: false, error: fecha.error };

    const existing = editingId ? transactions.find((t) => t.id === editingId) : undefined;
    const tx: Transaction = {
      ...txData,
      amount,
      description: recortar(txData.description, LIMITES.concepto) ?? '',
      subcategory: recortar(txData.subcategory, LIMITES.subtipo),
      supplierOrClient: recortar(txData.supplierOrClient, LIMITES.cliente),
      receiptNumber: recortar(txData.receiptNumber, LIMITES.comprobante),
      id: editingId ?? nuevoId(),
      createdAt: existing?.createdAt || Date.now(),
    };

    const result = await syncTransactionToSupabase(tx);
    if (!result.ok) return result;
    if (result.pendiente) {
      setSyncError('Sin conexión: el cambio quedó guardado en este equipo y se sube solo cuando vuelva internet.');
    }

    if (editingId) {
      setTransactions((prev) => prev.map((t) => (t.id === editingId ? tx : t)));
    } else {
      setTransactions((prev) => [tx, ...prev]);
      // Golondrina aprende qué se registra (rubro), no el monto.
      asistente.registrar(tx.type === 'ingreso' ? 'registrar-ingreso' : 'registrar-egreso', {
        rubro: tx.subcategory || tx.categoryName,
      });

      const txMonth = tx.date.slice(0, 7);
      if (txMonth !== selectedMonth) {
        cambiarMes(txMonth);
        setSelectedDate(tx.date);
      }
    }
    return result;
  };

  // Restaurar / restablecer también se aplica en la nube (antes solo en el
  // navegador y los datos viejos reaparecían al recargar).
  const replaceAll = (list: Transaction[]) => {
    setTransactions(list);
    if (isSupabaseConfigured) replaceAllTransactionsInSupabase(list).then(handleCloudResult);
    else saveTransactions(list);
  };

  const handleRestoreBackup = (newTxList: Transaction[], newCategories?: CategoryOption[]) => {
    replaceAll(newTxList);
    if (newCategories && newCategories.length > 0) {
      updateCategories(newCategories);
    }
  };

  const handleResetToEmpty = () => {
    replaceAll([]);
  };

  const handleResetToSample = () => {
    // En la nube el id es único entre todas las cuentas: los de ejemplo (tx-1, tx-2…) se renombran.
    replaceAll(isSupabaseConfigured ? getSampleTransactions().map((t) => ({ ...t, id: nuevoId() })) : getSampleTransactions());
  };

  const handleResetCategories = () => {
    updateCategories(DEFAULT_CATEGORIES);
  };

  const handleDateChangeFromDaily = (newDate: string) => {
    setSelectedDate(newDate);
    const monthOfDate = newDate.slice(0, 7);
    if (monthOfDate !== selectedMonth) {
      setSelectedMonth(monthOfDate);
    }
  };

  // En cada render el asistente recibe las acciones con el estado actual.
  asistente.definirAcciones(
    accionesDeFinanzas({
      transactions,
      categories,
      selectedMonth,
      currentView,
      setCurrentView,
      setSelectedMonth: cambiarMes,
      setSelectedDate,
      // El asistente responde enseguida; si la nube rechaza el movimiento, se avisa arriba.
      guardar: (tx) => {
        handleSaveTx(tx).then((r) => {
          if (!r.ok) setSyncError(r.error || 'No se pudo guardar el movimiento.');
        });
      },
      abrirFormulario: (tipo, categoryId, sub, monto) => {
        setEditingTransaction(null);
        setModalDefaultType(tipo);
        setModalDefaultDate(getTodayDateString());
        setModalDefaultCategory({ id: categoryId, sub, amount: monto === undefined ? undefined : String(monto) });
        setIsTxModalOpen(true);
      },
      editar: handleEditTx,
      borrar: handleDeleteTx,
      abrirExportar: () => setIsExportOpen(true),
      filtrarHistorial: setFiltroHistorial,
    })
  );

  // Month stats for sidebar
  const monthTransactions = transactions.filter((t) => t.date.startsWith(selectedMonth));
  const monthIncome = monthTransactions
    .filter((t) => t.type === 'ingreso')
    .reduce((acc, t) => acc + t.amount, 0);
  const monthExpense = monthTransactions
    .filter((t) => t.type === 'egreso')
    .reduce((acc, t) => acc + t.amount, 0);
  const monthBalance = monthIncome - monthExpense;

  const viewTitles: Record<string, { title: string; subtitle: string }> = {
    dashboard: {
      title: 'Vista General',
      subtitle: `Resumen de ingresos, egresos y balance para ${getMonthLabel(selectedMonth)}`,
    },
    daily: {
      title: 'Registro Diario',
      subtitle: `Detalle por día del calendario (${formatFullDateSpanish(selectedDate)})`,
    },
    categories:
      tipoCategorias === 'egreso'
        ? {
            title: 'Desglose de Egresos & Rubros',
            subtitle: 'Insumos (Madera, Vinilo, Cola, Clavos, Tornillos), Corte Láser, Nafta y Feria',
          }
        : {
            title: 'Desglose de Ingresos & Rubros',
            subtitle: 'Ventas en ferias y trabajos personalizados por encargue',
          },
    history: {
      title: 'Historial de Movimientos',
      subtitle: 'Registro completo de transacciones con filtros avanzados y exportación',
    },
  };

  return (
    <div className="h-screen w-full bg-slate-50 flex overflow-hidden font-sans text-slate-900 antialiased selection:bg-indigo-500 selection:text-white">
      
      {/* Mobile Drawer Overlay */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-40 lg:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sleek Dark Aside Navigation (Desktop & Mobile Drawer) */}
      <aside 
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-900 text-white flex flex-col h-full shrink-0 transition-transform duration-300 ease-in-out lg:static lg:translate-x-0 ${
          isMobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        {/* Marca del negocio (src/config/brand.ts) */}
        <div className="p-5 border-b border-slate-800/80 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img 
              src={BRAND.logo} 
              alt={`${BRAND.name} Logo`} 
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-xl object-cover border border-slate-700/80 shadow-md shadow-amber-950/20 shrink-0"
            />
            <div className="min-w-0">
              <h2 className="text-base font-extrabold tracking-tight text-white uppercase leading-tight truncate">
                {BRAND.name}
              </h2>
              <p className="text-[10px] text-amber-400 font-bold uppercase tracking-widest leading-tight mt-0.5">
                {BRAND.tagline}
              </p>
            </div>
          </div>
          <button 
            onClick={() => setIsMobileMenuOpen(false)}
            className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
            aria-label="Cerrar menú"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* El menú y el recuadro de balance hacen scroll juntos: en pantallas bajas no queda ninguna opción escondida */}
        <div className="flex-1 min-h-0 overflow-y-auto flex flex-col">
        <nav aria-label="Menú principal" className="flex-1 px-4 space-y-1.5 mt-4 pb-4">
          <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Navegación
          </div>

          <button
            onClick={() => {
              setCurrentView('dashboard');
              setIsMobileMenuOpen(false);
            }}
            id="nav-dashboard"
            data-golondrina="ver-panel"
            className={`w-full flex items-center space-x-3 p-3 rounded-xl transition-all text-left text-sm ${
              currentView === 'dashboard'
                ? 'bg-indigo-600/20 text-indigo-300 font-semibold border border-indigo-500/30 shadow-xs'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <span 
              className={`w-2 h-2 rounded-full transition-all ${
                currentView === 'dashboard' ? 'bg-indigo-400 ring-2 ring-indigo-400/40' : 'bg-slate-600'
              }`} 
            />
            <LayoutDashboard className="w-4 h-4 shrink-0" />
            <span>Dashboard</span>
          </button>

          <button
            onClick={() => {
              setCurrentView('daily');
              setIsMobileMenuOpen(false);
            }}
            id="nav-daily"
            data-golondrina="ver-dia"
            className={`w-full flex items-center space-x-3 p-3 rounded-xl transition-all text-left text-sm ${
              currentView === 'daily'
                ? 'bg-indigo-600/20 text-indigo-300 font-semibold border border-indigo-500/30 shadow-xs'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <span 
              className={`w-2 h-2 rounded-full transition-all ${
                currentView === 'daily' ? 'bg-indigo-400 ring-2 ring-indigo-400/40' : 'bg-slate-600'
              }`} 
            />
            <CalendarDays className="w-4 h-4 shrink-0" />
            <span>Registro por Día</span>
          </button>

          <button
            onClick={() => {
              setCurrentView('categories');
              setIsMobileMenuOpen(false);
            }}
            id="nav-categories"
            data-golondrina="ver-insumos"
            className={`w-full flex items-center space-x-3 p-3 rounded-xl transition-all text-left text-sm ${
              currentView === 'categories'
                ? 'bg-indigo-600/20 text-indigo-300 font-semibold border border-indigo-500/30 shadow-xs'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <span 
              className={`w-2 h-2 rounded-full transition-all ${
                currentView === 'categories' ? 'bg-indigo-400 ring-2 ring-indigo-400/40' : 'bg-slate-600'
              }`} 
            />
            <Boxes className="w-4 h-4 shrink-0" />
            <span>Insumos & Categorías</span>
          </button>

          <button
            onClick={() => {
              setCurrentView('history');
              setIsMobileMenuOpen(false);
            }}
            id="nav-history"
            data-golondrina="ver-historial"
            className={`w-full flex items-center space-x-3 p-3 rounded-xl transition-all text-left text-sm ${
              currentView === 'history'
                ? 'bg-indigo-600/20 text-indigo-300 font-semibold border border-indigo-500/30 shadow-xs'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <span 
              className={`w-2 h-2 rounded-full transition-all ${
                currentView === 'history' ? 'bg-indigo-400 ring-2 ring-indigo-400/40' : 'bg-slate-600'
              }`} 
            />
            <ReceiptText className="w-4 h-4 shrink-0" />
            <span>Todos los Movimientos</span>
          </button>

          <div className="pt-4 px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Opciones
          </div>

          <button
            onClick={() => {
              setIsExportOpen(true);
              setIsMobileMenuOpen(false);
            }}
            id="nav-export"
            data-golondrina="abrir-exportar"
            className="w-full flex items-center space-x-3 p-3 rounded-xl transition-all text-left text-sm text-slate-400 hover:text-white hover:bg-slate-800/60"
          >
            <span className="w-2 h-2 rounded-full bg-slate-600" />
            <Download className="w-4 h-4 shrink-0 text-slate-400" />
            <span>Exportar & Respaldos</span>
          </button>

          <button
            onClick={() => {
              setIsResetModalOpen(true);
              setIsMobileMenuOpen(false);
            }}
            id="nav-reset-data"
            className="w-full flex items-center space-x-3 p-3 rounded-xl transition-all text-left text-sm text-amber-400/90 hover:text-amber-300 hover:bg-slate-800/60"
          >
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            <RotateCcw className="w-4 h-4 shrink-0 text-amber-400" />
            <span>Restablecer Datos</span>
          </button>

          {isSupabaseConfigured && (
            <button
              onClick={() => signOut()}
              id="nav-logout"
              className="w-full flex items-center space-x-3 p-3 rounded-xl transition-all text-left text-sm text-slate-400 hover:text-white hover:bg-slate-800/60"
            >
              <span className="w-2 h-2 rounded-full bg-slate-600" />
              <LogOut className="w-4 h-4 shrink-0 text-slate-400" />
              <span>Cerrar sesión</span>
            </button>
          )}
        </nav>

        {/* Sidebar Monthly Balance Box */}
        <div className="p-4 border-t border-slate-800 shrink-0">
          <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700/40 backdrop-blur-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-400 uppercase font-semibold tracking-wider">
                Balance Mensual
              </p>
              <span className="text-[10px] text-slate-500 font-mono">
                {selectedMonth}
              </span>
            </div>
            <p className={`text-lg font-bold mt-1 tracking-tight ${
              monthBalance >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}>
              {monthBalance >= 0 ? '+' : ''}{formatCurrency(monthBalance, currencySymbol)}
            </p>
            <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2 pt-2 border-t border-slate-700/50">
              <span>Ing: <strong className="text-emerald-400 font-mono">{formatCurrency(monthIncome, currencySymbol)}</strong></span>
              <span>Egr: <strong className="text-rose-400 font-mono">{formatCurrency(monthExpense, currencySymbol)}</strong></span>
            </div>
            
            <div className="mt-3 pt-2 border-t border-slate-700/30 flex items-center justify-between text-[10px]">
              <span className="text-slate-400">Almacenamiento:</span>
              <span className={`inline-flex items-center gap-1 font-medium ${
                isSupabaseConfigured ? 'text-emerald-400' : 'text-amber-400'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${
                  isSupabaseConfigured ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                }`} />
                {isSupabaseConfigured ? 'Nube Supabase' : 'Local'}
              </span>
            </div>
          </div>
        </div>
        </div>
      </aside>

      {/* Main Content Viewport */}
      <main className="flex-1 flex flex-col h-full overflow-hidden bg-slate-50">
        
        {/* Sleek Top Header Bar */}
        <header className="h-20 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between shrink-0 z-10 shadow-xs">
          
          {/* Left Title & Mobile Toggle */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setIsMobileMenuOpen(true)}
              className="w-10 h-10 -ml-2 inline-flex items-center justify-center text-slate-600 hover:text-slate-900 rounded-lg lg:hidden hover:bg-slate-100"
              title="Abrir menú"
              aria-label="Abrir menú"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex flex-col min-w-0">
              <h1 className="text-lg sm:text-2xl font-bold text-slate-800 tracking-tight leading-tight truncate">
                {viewTitles[currentView]?.title || 'Vista General'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 hidden sm:block truncate">
                {viewTitles[currentView]?.subtitle || 'Control diario y mensual'}
              </p>
            </div>
          </div>

          {/* Right Controls & Actions */}
          <div className="flex items-center space-x-2 sm:space-x-4 shrink-0">
            
            {/* Month Navigator Pill: en el Historial no se muestra porque ahí no filtra nada (tiene su propio rango de fechas) */}
            {currentView !== 'history' && (
            <div className="flex items-center bg-slate-100/90 rounded-full p-1 border border-slate-200 shadow-xs">
              <button
                onClick={handlePrevMonth}
                id="btn-header-prev-month"
                data-golondrina="mes-anterior"
                title="Mes anterior"
                aria-label="Mes anterior"
                className="w-10 h-10 inline-flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-white rounded-full transition-all"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              {/* En celular va abreviado ("Nov 2026") para que entre el título de la vista */}
              <span className="text-xs font-bold text-slate-700 px-1 sm:px-3 whitespace-nowrap" aria-live="polite">
                <span className="sm:hidden" aria-hidden="true">{getShortMonthLabel(selectedMonth)}</span>
                <span className="max-sm:sr-only" data-mes-completo>{getMonthLabel(selectedMonth)}</span>
              </span>
              <button
                onClick={handleNextMonth}
                id="btn-header-next-month"
                data-golondrina="mes-siguiente"
                title="Mes siguiente"
                aria-label="Mes siguiente"
                className="w-10 h-10 inline-flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-white rounded-full transition-all"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            )}

            {/* Quick Action Buttons - Ingreso first, then Egreso (en celular se usa el + de abajo) */}
            <div className="hidden sm:flex items-center space-x-1.5 sm:space-x-2">
              <button
                onClick={() => handleOpenAddTx('ingreso')}
                id="btn-header-add-income"
                className="flex items-center gap-1.5 px-2.5 sm:px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl shadow-xs transition-all active:scale-95"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span>Ingreso</span>
              </button>
              <button
                onClick={() => handleOpenAddTx('egreso')}
                id="btn-header-add-expense"
                className="flex items-center gap-1.5 px-2.5 sm:px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 rounded-xl shadow-xs transition-all active:scale-95"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span>Egreso</span>
              </button>
            </div>
          </div>
        </header>

        {/* Aviso de error de la nube */}
        {syncError && (
          <div role="alert" className="mx-4 sm:mx-8 mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <span className="flex-1 [overflow-wrap:anywhere]">{syncError}</span>
            <button onClick={() => setSyncError(null)} className="text-rose-500 hover:text-rose-700" aria-label="Cerrar aviso">✕</button>
          </div>
        )}
        {!cloudLoaded && (
          <div className="mx-4 sm:mx-8 mt-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500">
            Cargando datos de la nube…
          </div>
        )}

        {/* Scrollable View Body. Desde 640 px se reserva a la derecha la columna del botón del asistente
            (antes tapaba el botón Eliminar); en celular la reservan las filas con `reserva-asistente`. */}
        <div ref={cuerpoRef} id="cuerpo-de-vista" className="flex-1 overflow-y-auto p-3 sm:p-6 sm:pr-20 lg:p-8 lg:pr-20 pb-28 sm:pb-28 lg:pb-8">
          <div className="max-w-7xl mx-auto space-y-6">
            <Suspense fallback={<Cargando />}>
            {currentView === 'dashboard' && (
              <Dashboard
                transactions={transactions}
                categories={categories}
                selectedMonth={selectedMonth}
                currencySymbol={currencySymbol}
                onOpenTransactionModal={handleOpenAddTxWithCategory}
                onSelectDay={(d) => {
                  handleDateChangeFromDaily(d);
                  setCurrentView('daily');
                }}
                onEditTransaction={handleEditTx}
                onDeleteTransaction={handleDeleteTx}
                onSaveDirectTransaction={handleSaveTx}
              />
            )}

            {currentView === 'daily' && (
              <DailyView
                transactions={transactions}
                categories={categories}
                selectedDate={selectedDate}
                onDateChange={handleDateChangeFromDaily}
                currencySymbol={currencySymbol}
                onOpenTransactionModal={handleOpenAddTx}
                onEditTransaction={handleEditTx}
                onDeleteTransaction={handleDeleteTx}
              />
            )}

            {currentView === 'categories' && (
              <CategoryBreakdown
                transactions={transactions}
                categories={categories}
                selectedMonth={selectedMonth}
                currencySymbol={currencySymbol}
                filterType={tipoCategorias}
                onFilterTypeChange={setTipoCategorias}
                onOpenTransactionModal={handleOpenAddTxWithCategory}
                onEditTransaction={handleEditTx}
                onDeleteTransaction={handleDeleteTx}
              />
            )}

            {currentView === 'history' && (
              <TransactionsTable
                transactions={transactions}
                categories={categories}
                currencySymbol={currencySymbol}
                onOpenTransactionModal={handleOpenAddTx}
                onEditTransaction={handleEditTx}
                onDeleteTransaction={handleDeleteTx}
                onExportCSV={() => {
                  asistente.registrar('exportar-excel');
                  exportTransactionsToCSV(transactions, 'completo');
                }}
                filtroExterno={filtroHistorial}
                onOpenResetModal={() => setIsResetModalOpen(true)}
              />
            )}
            </Suspense>
          </div>
        </div>

        {/* Mobile Bottom Navigation Bar (Mobile First Thumb UX) */}
        <nav 
          id="mobile-bottom-nav"
          aria-label="Vistas"
          className="lg:hidden fixed bottom-0 inset-x-0 bg-slate-900/95 backdrop-blur-md border-t border-slate-800 z-30 flex items-center justify-around px-2 py-2 text-[10px] font-semibold text-slate-400 shadow-2xl"
        >
          <button
            onClick={() => setCurrentView('dashboard')}
            id="mobile-nav-dashboard"
            data-golondrina="ver-panel"
            className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition-all ${
              currentView === 'dashboard' ? 'text-indigo-400 font-bold bg-slate-800/70' : 'hover:text-white'
            }`}
          >
            <LayoutDashboard className="w-5 h-5" />
            <span>General</span>
          </button>

          <button
            onClick={() => setCurrentView('daily')}
            id="mobile-nav-daily"
            data-golondrina="ver-dia"
            className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition-all ${
              currentView === 'daily' ? 'text-indigo-400 font-bold bg-slate-800/70' : 'hover:text-white'
            }`}
          >
            <Calendar className="w-5 h-5" />
            <span>Diario</span>
          </button>

          <button
            onClick={() => handleOpenAddTx('ingreso')}
            className="flex flex-col items-center justify-center -mt-4 w-12 h-12 rounded-full bg-emerald-600 text-white shadow-lg shadow-emerald-600/40 active:scale-95 transition-transform"
            title="Registrar Ingreso"
            aria-label="Registrar ingreso"
          >
            <Plus className="w-6 h-6" aria-hidden="true" />
          </button>

          <button
            onClick={() => setCurrentView('categories')}
            id="mobile-nav-categories"
            data-golondrina="ver-insumos"
            className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition-all ${
              currentView === 'categories' ? 'text-indigo-400 font-bold bg-slate-800/70' : 'hover:text-white'
            }`}
          >
            <Boxes className="w-5 h-5" />
            <span>Insumos</span>
          </button>

          <button
            onClick={() => setCurrentView('history')}
            id="mobile-nav-history"
            data-golondrina="ver-historial"
            className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition-all ${
              currentView === 'history' ? 'text-indigo-400 font-bold bg-slate-800/70' : 'hover:text-white'
            }`}
          >
            <ReceiptText className="w-5 h-5" />
            <span>Historial</span>
          </button>
        </nav>
      </main>

      <Suspense fallback={null}>
      {/* Transaction Add / Edit Modal */}
      {isTxModalOpen && (
      <TransactionModal
        isOpen={isTxModalOpen}
        onClose={() => setIsTxModalOpen(false)}
        onSave={handleSaveTx}
        editingTransaction={editingTransaction}
        categories={categories}
        defaultDate={modalDefaultDate}
        defaultType={modalDefaultType}
        defaultCategoryId={modalDefaultCategory?.id}
        defaultSubcategory={modalDefaultCategory?.sub}
        defaultAmount={modalDefaultCategory?.amount}
        currencySymbol={currencySymbol}
      />
      )}

      {/* Export & Backup Modal */}
      {isExportOpen && (
      <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        transactions={transactions}
        categories={categories}
        selectedMonth={selectedMonth}
        currencySymbol={currencySymbol}
        onRestoreBackup={handleRestoreBackup}
        onOpenResetModal={() => {
          setIsExportOpen(false);
          setIsResetModalOpen(true);
        }}
      />
      )}

      {/* Reset Data Modal */}
      {isResetModalOpen && (
      <ResetDataModal
        isOpen={isResetModalOpen}
        onClose={() => setIsResetModalOpen(false)}
        onResetToEmpty={handleResetToEmpty}
        onResetToSample={handleResetToSample}
        onResetCategories={handleResetCategories}
        totalTransactionsCount={transactions.length}
      />
      )}
      </Suspense>

      {/* Diálogos propios de confirmación y aviso */}
      <Dialogos />

      {/* Printable Report View (Visible only during print preview) */}
      <div className="hidden print:block fixed inset-0 bg-white p-8 z-50 text-black">
        <div className="border-b pb-4 mb-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <img 
              src={BRAND.logo} 
              alt={`${BRAND.name} Logo`} 
              className="w-12 h-12 rounded-lg object-cover border"
            />
            <div>
              <p className="text-xl font-black uppercase tracking-tight">{BRAND.name} - {BRAND.tagline}</p>
              <p className="text-xs text-gray-600">Período: {getMonthLabel(selectedMonth)}</p>
            </div>
          </div>
          <div className="text-right text-xs text-gray-500">
            Generado: {new Date().toLocaleDateString('es-AR')}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 mb-6 border p-4 rounded-xl">
          <div>
            <p className="text-xs text-gray-500">Total Ingresos</p>
            <p className="text-lg font-bold text-green-700">
              {formatCurrency(monthIncome, currencySymbol)}
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Total Egresos</p>
            <p className="text-lg font-bold text-red-700">
              {formatCurrency(monthExpense, currencySymbol)}
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Balance Neto</p>
            <p className="text-lg font-bold">
              {formatCurrency(monthBalance, currencySymbol)}
            </p>
          </div>
        </div>

        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="border-b bg-gray-100">
              <th className="p-2">Fecha</th>
              <th className="p-2">Tipo</th>
              <th className="p-2">Categoría</th>
              <th className="p-2">Descripción</th>
              <th className="p-2">Medio Pago</th>
              <th className="p-2 text-right">Monto</th>
            </tr>
          </thead>
          <tbody>
            {monthTransactions.map((t) => (
              <tr key={t.id} className="border-b">
                <td className="p-2">{t.date}</td>
                <td className="p-2">{t.type === 'ingreso' ? 'Ingreso' : 'Egreso'}</td>
                <td className="p-2">{t.categoryName} {t.subcategory ? `(${t.subcategory})` : ''}</td>
                <td className="p-2 [overflow-wrap:anywhere]">{t.description}</td>
                <td className="p-2">{nombreDelMedio(t.paymentMethod)}</td>
                <td className="p-2 text-right font-bold">
                  {t.type === 'ingreso' ? '+' : '-'}{formatCurrency(t.amount, currencySymbol)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
