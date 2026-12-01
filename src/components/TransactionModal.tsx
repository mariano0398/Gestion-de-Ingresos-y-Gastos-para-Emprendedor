import React, { useState, useEffect, useRef } from 'react';
import { Transaction, TransactionType, PaymentMethod, CategoryOption } from '../types';
import { CategoryIcon } from './CategoryIcon';
import { getTodayDateString } from '../utils/formatters';
import { FECHA_MIN, LIMITES, MONTO_MAX, MONTO_MIN, fechaMaxima, validarFecha, validarMonto } from '../utils/validacion';
import { MEDIOS_DE_PAGO, MEDIO_POR_DEFECTO } from '../utils/mediosDePago';
import { useModal } from '../hooks/useModal';
import { confirmar } from './Dialogos';
import { X, Check, Calendar, User, FileText, ArrowDownRight, ArrowUpRight, Loader2, Layers, Tag, TreePine, Palette, Droplet, Hammer, Wrench } from 'lucide-react';

/** Resultado de guardar: lo devuelve App para saber si la ventana se puede cerrar. */
type ResultadoGuardar = { ok: boolean; error?: string; pendiente?: boolean };

// Íconos de los insumos (antes eran emojis: el de madera se veía como un cuadrado vacío en Windows).
const ICONO_INSUMO: Record<string, React.ReactNode> = {
  Madera: <TreePine className="w-3.5 h-3.5" aria-hidden="true" />,
  Vinilo: <Palette className="w-3.5 h-3.5" aria-hidden="true" />,
  Cola: <Droplet className="w-3.5 h-3.5" aria-hidden="true" />,
  Clavos: <Hammer className="w-3.5 h-3.5" aria-hidden="true" />,
  Tornillos: <Wrench className="w-3.5 h-3.5" aria-hidden="true" />,
};

const fechaLegible = (iso: string) => iso.split('-').reverse().join('/');

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (transaction: Omit<Transaction, 'id' | 'createdAt'>, editingId?: string) => Promise<ResultadoGuardar> | void;
  editingTransaction?: Transaction | null;
  categories: CategoryOption[];
  defaultDate?: string;
  defaultType?: TransactionType;
  /** Rubro ya elegido (lo usa el asistente Golondrina). */
  defaultCategoryId?: string;
  defaultSubcategory?: string;
  /** Monto ya dicho (lo usa el asistente Golondrina). */
  defaultAmount?: string;
  currencySymbol: string;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingTransaction,
  categories,
  defaultDate,
  defaultType = 'egreso',
  defaultCategoryId,
  defaultSubcategory,
  defaultAmount,
  currencySymbol,
}) => {
  const [type, setType] = useState<TransactionType>(defaultType);
  const [amount, setAmount] = useState<string>('');
  const [date, setDate] = useState<string>(getTodayDateString());
  const [categoryId, setCategoryId] = useState<string>('');
  const [subcategory, setSubcategory] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(MEDIO_POR_DEFECTO);
  const [supplierOrClient, setSupplierOrClient] = useState<string>('');
  const [receiptNumber, setReceiptNumber] = useState<string>('');
  const [customSubcategory, setCustomSubcategory] = useState<string>('');
  const [errorMonto, setErrorMonto] = useState<string>('');
  const [errorFecha, setErrorFecha] = useState<string>('');
  const [errorGuardar, setErrorGuardar] = useState<string>('');
  const [guardando, setGuardando] = useState<boolean>(false);
  // Un solo guardado por vez: el doble clic no crea registros repetidos.
  const guardandoRef = useRef(false);
  const ventanaRef = useRef<HTMLDivElement>(null);

  // Escape cierra la ventana (salvo mientras guarda) y el foco vuelve al botón que la abrió.
  useModal(isOpen, () => {
    if (!guardandoRef.current) onClose();
  }, ventanaRef);

  useEffect(() => {
    setErrorMonto('');
    setErrorFecha('');
    setErrorGuardar('');
    if (editingTransaction) {
      setType(editingTransaction.type);
      setAmount(editingTransaction.amount.toString());
      setDate(editingTransaction.date);
      setCategoryId(editingTransaction.categoryId);
      setSubcategory(editingTransaction.subcategory || '');
      // Un subtipo escrito a mano (que no está entre los botones) se muestra en el campo libre.
      const delRubro = categories.find((c) => c.id === editingTransaction.categoryId)?.subcategories ?? [];
      setCustomSubcategory(
        editingTransaction.subcategory && !delRubro.includes(editingTransaction.subcategory) ? editingTransaction.subcategory : ''
      );
      setDescription(editingTransaction.description);
      setPaymentMethod(editingTransaction.paymentMethod);
      setSupplierOrClient(editingTransaction.supplierOrClient || '');
      setReceiptNumber(editingTransaction.receiptNumber || '');
    } else {
      setType(defaultType);
      setAmount(defaultAmount ?? '');
      setPaymentMethod(MEDIO_POR_DEFECTO);
      setDate(defaultDate || getTodayDateString());
      setDescription('');
      setSupplierOrClient('');
      setReceiptNumber('');
      setCustomSubcategory('');

      // Rubro pedido (asistente) o, si no, la primera categoría del tipo
      const matchingCats = categories.filter((c) => c.type === defaultType);
      const pedida = matchingCats.find((c) => c.id === defaultCategoryId);
      if (pedida) {
        setCategoryId(pedida.id);
        setSubcategory(defaultSubcategory && pedida.subcategories.includes(defaultSubcategory) ? defaultSubcategory : pedida.subcategories[0] || '');
      } else if (matchingCats.length > 0) {
        setCategoryId(matchingCats[0].id);
        setSubcategory(matchingCats[0].subcategories[0] || '');
      } else {
        setCategoryId('');
        setSubcategory('');
      }
    }
  }, [editingTransaction, isOpen, defaultDate, defaultType, defaultCategoryId, defaultSubcategory, defaultAmount, categories]);

  // When type changes, adjust available categories
  const handleTypeChange = (newType: TransactionType) => {
    setType(newType);
    setCustomSubcategory('');
    const available = categories.filter((c) => c.type === newType);
    if (available.length > 0) {
      setCategoryId(available[0].id);
      setSubcategory(available[0].subcategories[0] || '');
    } else {
      setCategoryId('');
      setSubcategory('');
    }
  };

  const currentCategory = categories.find((c) => c.id === categoryId);

  const handleCategorySelect = (cat: CategoryOption) => {
    setCategoryId(cat.id);
    setCustomSubcategory('');
    if (cat.subcategories.length > 0) {
      setSubcategory(cat.subcategories[0]);
    } else {
      setSubcategory('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardandoRef.current) return;
    setErrorGuardar('');

    const monto = validarMonto(amount);
    const fecha = validarFecha(date);
    setErrorMonto(monto.ok === false ? monto.error : '');
    setErrorFecha(fecha.ok === false ? fecha.error : '');
    if (monto.ok === false) {
      document.getElementById('input-transaction-amount')?.focus();
      return;
    }
    if (fecha.ok === false) {
      document.getElementById('input-transaction-date')?.focus();
      return;
    }

    // Una fecha futura suele ser un error de tipeo: se pregunta antes de guardar.
    // (Al editar sin cambiar la fecha no se vuelve a preguntar.)
    if (fecha.futura && date !== editingTransaction?.date) {
      const sigue = await confirmar({
        titulo: 'La fecha es futura',
        mensaje: `Vas a registrar este movimiento con fecha ${fechaLegible(date)}, que todavía no llegó. ¿Es correcto?`,
        aceptar: 'Sí, guardar con esa fecha',
        cancelar: 'Corregir la fecha',
      });
      if (!sigue) {
        document.getElementById('input-transaction-date')?.focus();
        return;
      }
    }

    const cat = categories.find((c) => c.id === categoryId);
    const finalCategoryName = cat ? cat.name : (type === 'egreso' ? 'Egreso General' : 'Ingreso General');
    const finalSubcategory = customSubcategory.trim() || subcategory;

    guardandoRef.current = true;
    setGuardando(true);
    let resultado: ResultadoGuardar;
    try {
      resultado = (await onSave(
        {
          type,
          amount: monto.valor,
          date,
          categoryId: categoryId || 'otro',
          categoryName: finalCategoryName,
          subcategory: finalSubcategory || undefined,
          description: description.trim(),
          paymentMethod,
          supplierOrClient: supplierOrClient.trim() || undefined,
          receiptNumber: receiptNumber.trim() || undefined,
        },
        editingTransaction?.id
      )) ?? { ok: true };
    } catch {
      resultado = { ok: false, error: 'No se pudo guardar el movimiento. Probá de nuevo.' };
    }
    guardandoRef.current = false;
    setGuardando(false);

    // Si no se pudo guardar, la ventana queda abierta con todo lo cargado y el motivo.
    if (!resultado.ok) {
      setErrorGuardar(resultado.error || 'No se pudo guardar el movimiento. Probá de nuevo.');
      return;
    }
    onClose();
  };

  const cerrarSiNoGuarda = () => {
    if (!guardandoRef.current) onClose();
  };

  if (!isOpen) return null;

  const filteredCategories = categories.filter((c) => c.type === type);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs">
      <div 
        ref={ventanaRef}
        tabIndex={-1}
        id="transaction-modal"
        role="dialog"
        aria-modal="true"
        aria-label={editingTransaction ? 'Editar Movimiento' : 'Registrar Nuevo Movimiento'}
        className="ventana-modal relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col focus:outline-none"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 sm:py-5 border-b border-slate-100 bg-slate-50/80 shrink-0">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-800 tracking-tight">
              {editingTransaction ? 'Editar Movimiento' : 'Registrar Nuevo Movimiento'}
            </h2>
            <p className="text-xs text-slate-500">
              {type === 'egreso' ? 'Compra de insumos (madera, vinilo, cola, clavos, tornillos), corte láser, nafta o canon de feria' : 'Ventas en ferias o productos personalizados por encargue'}
            </p>
          </div>
          <button
            onClick={cerrarSiNoGuarda}
            id="btn-close-modal"
            type="button"
            aria-label="Cerrar ventana"
            className="boton-icono shrink-0 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-full"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} noValidate className="overflow-y-auto flex-1 min-h-0 p-5 sm:p-6 space-y-5">
          {/* Type Selector (Ingreso first, then Egreso) */}
          <div className="grid grid-cols-2 gap-3 p-1.5 bg-slate-100 rounded-2xl border border-slate-200/80">
            <button
              type="button"
              id="btn-type-ingreso"
              onClick={() => handleTypeChange('ingreso')}
              aria-pressed={type === 'ingreso'}
              className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl font-bold text-xs transition-all shadow-xs ${
                type === 'ingreso'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
              }`}
            >
              <ArrowUpRight className="w-4 h-4" />
              Ingreso (Venta / Cobro)
            </button>
            <button
              type="button"
              id="btn-type-egreso"
              onClick={() => handleTypeChange('egreso')}
              aria-pressed={type === 'egreso'}
              className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl font-bold text-xs transition-all shadow-xs ${
                type === 'egreso'
                  ? 'bg-rose-600 text-white shadow-md'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
              }`}
            >
              <ArrowDownRight className="w-4 h-4" />
              Egreso (Insumo / Compra)
            </button>
          </div>

          {/* Amount & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="input-transaction-amount" className="block text-xs font-bold text-slate-600 mb-1 uppercase tracking-wider">
                Monto ({currencySymbol}) *
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-base">
                  {currencySymbol}
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min={MONTO_MIN}
                  max={MONTO_MAX}
                  id="input-transaction-amount"
                  required
                  aria-required="true"
                  aria-invalid={errorMonto ? true : undefined}
                  aria-describedby={errorMonto ? 'error-transaction-amount' : undefined}
                  placeholder="0,00"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    if (errorMonto) setErrorMonto('');
                  }}
                  className="w-full pl-9 pr-4 py-2.5 text-lg font-mono font-bold text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all placeholder:text-slate-300"
                  autoFocus={!editingTransaction}
                />
              </div>
              {errorMonto && (
                <p id="error-transaction-amount" role="alert" className="mt-1.5 text-xs font-semibold text-rose-600">
                  {errorMonto}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="input-transaction-date" className="block text-xs font-bold text-slate-600 mb-1 uppercase tracking-wider">
                Fecha del Movimiento *
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="date"
                  id="input-transaction-date"
                  required
                  aria-required="true"
                  min={FECHA_MIN}
                  max={fechaMaxima()}
                  aria-invalid={errorFecha ? true : undefined}
                  aria-describedby={errorFecha ? 'error-transaction-date' : undefined}
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    if (errorFecha) setErrorFecha('');
                  }}
                  className="w-full pl-10 pr-3 py-2.5 text-sm font-semibold text-slate-800 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                />
              </div>
              {errorFecha && (
                <p id="error-transaction-date" role="alert" className="mt-1.5 text-xs font-semibold text-rose-600">
                  {errorFecha}
                </p>
              )}
            </div>
          </div>

          {/* Categories Grid */}
          <div role="group" aria-labelledby="titulo-categoria">
            <p id="titulo-categoria" className="block text-xs font-bold text-slate-600 mb-2 uppercase tracking-wider">
              Categoría Principal *
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-2 gap-2.5">
              {filteredCategories.map((cat) => {
                const isSelected = categoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    id={`cat-btn-${cat.id}`}
                    onClick={() => handleCategorySelect(cat)}
                    aria-pressed={isSelected}
                    className={`flex items-center gap-3 p-3 rounded-2xl border text-left text-xs font-medium transition-all ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50/90 text-indigo-950 ring-2 ring-indigo-600/30 font-bold shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div
                      className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-white shadow-xs"
                      style={{ backgroundColor: cat.color }}
                    >
                      <CategoryIcon name={cat.icon} className="w-4 h-4" />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="truncate font-semibold">{cat.name}</span>
                      {cat.id === 'compra_insumos' && (
                        <span className="text-[10px] text-indigo-600 font-medium truncate">Madera, Vinilo, Cola, Clavos, Tornillos</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Subcategory / Insumo Selector */}
          {currentCategory && currentCategory.subcategories && currentCategory.subcategories.length > 0 && (
            <div role="group" aria-labelledby="titulo-subtipo" className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5 animate-in fade-in duration-200">
              <div className="flex items-center justify-between gap-2">
                <p id="titulo-subtipo" className="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase tracking-wider">
                  {currentCategory.id === 'compra_insumos' ? (
                    <>
                      <Layers className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                      ¿Qué insumo compraste?
                    </>
                  ) : (
                    <>
                      <Tag className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                      Subtipo / Detalle
                    </>
                  )}
                </p>
                <span className="text-[11px] text-slate-500 font-medium shrink-0">Opcional</span>
              </div>

              <div className="flex flex-wrap gap-2">
                {currentCategory.subcategories.map((sub) => {
                  const isSelected = (subcategory === sub && !customSubcategory);
                  return (
                    <button
                      key={sub}
                      type="button"
                      id={`subcat-btn-${sub.toLowerCase().replace(/\s+/g, '-')}`}
                      onClick={() => {
                        setSubcategory(sub);
                        setCustomSubcategory('');
                      }}
                      aria-pressed={isSelected}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                        isSelected
                          ? 'bg-indigo-600 text-white shadow-sm ring-2 ring-indigo-600/30 scale-[1.02]'
                          : 'bg-white text-slate-700 border border-slate-200 hover:border-slate-300 hover:bg-slate-100/70'
                      }`}
                    >
                      {ICONO_INSUMO[sub]}
                      <span className="[overflow-wrap:anywhere]">{sub}</span>
                    </button>
                  );
                })}
              </div>

              {/* Custom subcategory input */}
              <div className="pt-1.5">
                <input
                  type="text"
                  placeholder={
                    type === 'egreso'
                      ? 'O escribe otro insumo específico si no está en la lista...'
                      : 'O escribe otro tipo de venta si no está en la lista...'
                  }
                  aria-label={type === 'egreso' ? 'Otro insumo (opcional)' : 'Otro tipo de venta (opcional)'}
                  maxLength={LIMITES.subtipo}
                  value={customSubcategory}
                  onChange={(e) => {
                    setCustomSubcategory(e.target.value);
                    if (e.target.value) setSubcategory(e.target.value);
                  }}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>
          )}

          {/* Description */}
          <div>
            <label htmlFor="input-transaction-desc" className="block text-xs font-bold text-slate-600 mb-1 uppercase tracking-wider">
              Descripción / Concepto
            </label>
            <div className="relative">
              <FileText className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
              <textarea
                id="input-transaction-desc"
                rows={2}
                placeholder={
                  type === 'egreso'
                    ? 'Ej: Compra de insumos (madera, vinilo, cola, clavos, tornillos), corte láser, nafta o canon...'
                    : 'Ej: Venta en feria o cartel personalizado por encargue...'
                }
                value={description}
                maxLength={LIMITES.concepto}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full pl-10 pr-3 py-2.5 text-sm text-slate-800 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all placeholder:text-slate-300 resize-none"
              />
            </div>
          </div>

          {/* Payment Method, Supplier/Client & Receipt */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="select-payment-method" className="block text-xs font-bold text-slate-600 mb-1 uppercase tracking-wider">
                Método de Pago
              </label>
              <select
                id="select-payment-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2.5 text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 cursor-pointer"
              >
                {MEDIOS_DE_PAGO.map((m) => (
                  <option key={m.id} value={m.id}>{m.nombre}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="input-supplier-client" className="block text-xs font-bold text-slate-600 mb-1 uppercase tracking-wider">
                {type === 'egreso' ? 'Proveedor / Negocio' : 'Cliente / Comprador'}
              </label>
              <div className="relative">
                <User className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  id="input-supplier-client"
                  placeholder={type === 'egreso' ? 'Maderera / Ferretería' : 'Nombre cliente / Feria'}
                  value={supplierOrClient}
                  maxLength={LIMITES.cliente}
                  onChange={(e) => setSupplierOrClient(e.target.value)}
                  className="w-full pl-8 pr-3 py-2.5 text-xs text-slate-800 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="input-receipt-num" className="block text-xs font-bold text-slate-600 mb-1 uppercase tracking-wider">
                N° Ticket / Factura (Opcional)
              </label>
              <input
                type="text"
                id="input-receipt-num"
                placeholder="TK-00123 / Factura B"
                value={receiptNumber}
                maxLength={LIMITES.comprobante}
                onChange={(e) => setReceiptNumber(e.target.value)}
                className="w-full px-3 py-2.5 text-xs text-slate-800 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 font-mono"
              />
            </div>
          </div>

          {/* Si la nube rechaza el movimiento, se dice por qué y no se pierde lo cargado */}
          {errorGuardar && (
            <p id="error-transaction-save" role="alert" className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5 [overflow-wrap:anywhere]">
              {errorGuardar}
            </p>
          )}

          {/* Submit Buttons */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              id="btn-cancel-transaction"
              onClick={cerrarSiNoGuarda}
              disabled={guardando}
              className="min-h-10 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              id="btn-submit-transaction"
              disabled={guardando}
              aria-busy={guardando}
              className={`flex items-center gap-2 min-h-10 px-6 py-2.5 text-xs font-bold text-white rounded-xl shadow-md transition-all active:scale-95 disabled:opacity-70 disabled:cursor-wait ${
                type === 'egreso'
                  ? 'bg-rose-600 hover:bg-rose-500 shadow-rose-600/20'
                  : 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-600/20'
              }`}
            >
              {guardando ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Check className="w-4 h-4" aria-hidden="true" />}
              {guardando ? 'Guardando…' : editingTransaction ? 'Guardar Cambios' : 'Registrar Movimiento'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
