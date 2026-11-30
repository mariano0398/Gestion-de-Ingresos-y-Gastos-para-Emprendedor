import React, { useEffect, useState } from 'react';
import { KeyRound, Lock, LogIn, ShieldCheck, UserPlus } from 'lucide-react';
import { alta2FA, Estado2FA, sendPasswordReset, signIn, signOut, signUp, updatePassword, verificar2FA } from '../lib/supabase';
import { BRAND } from '../config/brand';

type Modo = 'ingresar' | 'registro' | 'olvido';

const inputClass =
  'w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500';
const botonClass =
  'w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 rounded-xl transition-colors';
const linkClass = 'text-xs font-semibold text-indigo-600 hover:underline';

const Encabezado: React.FC<{ texto: string }> = ({ texto }) => (
  <>
    <div className="flex items-center gap-3">
      <img src={BRAND.logo} alt={`${BRAND.name} Logo`} className="w-12 h-12 rounded-xl object-cover border border-slate-200" />
      <div>
        <h1 className="text-lg font-extrabold uppercase tracking-tight text-slate-900 leading-tight">{BRAND.name}</h1>
        <p className="text-[11px] font-bold uppercase tracking-widest text-amber-600">{BRAND.tagline}</p>
      </div>
    </div>
    <p className="text-xs text-slate-500 flex items-center gap-1.5">
      <Lock className="w-3.5 h-3.5" /> {texto}
    </p>
  </>
);

const Aviso: React.FC<{ error?: string | null; ok?: string | null }> = ({ error, ok }) => (
  <>
    {error && (
      <p role="alert" className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
        {error}
      </p>
    )}
    {ok && (
      <p role="status" className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
        {ok}
      </p>
    )}
  </>
);

// Ingresar, crear cuenta o pedir el enlace para recuperar la contraseña.
export const LoginScreen: React.FC = () => {
  const [modo, setModo] = useState<Modo>('ingresar');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const cambiar = (m: Modo) => {
    setModo(m);
    setError(null);
    setOk(null);
    setPassword('');
    setPassword2('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setOk(null);
    if (modo === 'registro' && password !== password2) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    setSending(true);
    if (modo === 'ingresar') {
      const r = await signIn(email, password);
      if (!r.ok) setError(r.error || 'No se pudo iniciar sesión.');
    } else if (modo === 'registro') {
      const r = await signUp(email, password);
      if (!r.ok) setError(r.error || 'No se pudo crear la cuenta.');
      else if (r.data?.needsConfirmation) setOk('Te mandamos un email para confirmar la cuenta. Abrí el enlace y después ingresá.');
      // Sin confirmación, la sesión ya quedó iniciada y se abre la app.
    } else {
      const r = await sendPasswordReset(email);
      if (!r.ok) setError(r.error || 'No se pudo enviar el enlace.');
      else setOk('Si el email está registrado, te llega un enlace para elegir una contraseña nueva. Revisá también spam.');
    }
    setSending(false);
  };

  const textos = {
    ingresar: { sub: 'Ingresá para ver tus ingresos y gastos', boton: sending ? 'Ingresando…' : 'Ingresar', icono: <LogIn className="w-4 h-4" /> },
    registro: { sub: 'Creá tu cuenta: tus datos los ves solo vos', boton: sending ? 'Creando…' : 'Crear cuenta', icono: <UserPlus className="w-4 h-4" /> },
    olvido: { sub: 'Te mandamos un enlace para elegir una contraseña nueva', boton: sending ? 'Enviando…' : 'Enviar enlace', icono: <KeyRound className="w-4 h-4" /> },
  }[modo];

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <form onSubmit={handleSubmit} data-testid="login-form" className="w-full max-w-sm bg-white rounded-2xl shadow-xl p-7 space-y-5">
        <Encabezado texto={textos.sub} />

        <label className="block space-y-1.5">
          <span className="text-xs font-bold text-slate-700">Email</span>
          <input type="email" required autoComplete="username" value={email}
            onChange={(e) => setEmail(e.target.value)} placeholder="tu@email.com" className={inputClass} />
        </label>

        {modo !== 'olvido' && (
          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-slate-700">{modo === 'registro' ? 'Contraseña (mínimo 8 caracteres)' : 'Contraseña'}</span>
            <input type="password" required minLength={modo === 'registro' ? 8 : undefined}
              autoComplete={modo === 'registro' ? 'new-password' : 'current-password'} value={password}
              onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className={inputClass} />
          </label>
        )}

        {modo === 'registro' && (
          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-slate-700">Repetí la contraseña</span>
            <input type="password" required minLength={8} autoComplete="new-password" value={password2}
              onChange={(e) => setPassword2(e.target.value)} placeholder="••••••••" className={inputClass} />
          </label>
        )}

        <Aviso error={error} ok={ok} />

        <button type="submit" disabled={sending} className={botonClass}>
          {textos.icono}
          {textos.boton}
        </button>

        <div className="flex flex-col items-center gap-2 pt-1">
          {modo === 'ingresar' && (
            <>
              <button type="button" className={linkClass} onClick={() => cambiar('olvido')}>¿Olvidaste tu contraseña?</button>
              <button type="button" className={linkClass} onClick={() => cambiar('registro')}>Crear una cuenta</button>
            </>
          )}
          {modo !== 'ingresar' && (
            <button type="button" className={linkClass} onClick={() => cambiar('ingresar')}>Volver a ingresar</button>
          )}
        </div>
      </form>
    </div>
  );
};

// Se muestra al abrir el enlace de recuperación: elegir la contraseña nueva.
export const NuevaClaveScreen: React.FC<{ onListo: () => void }> = ({ onListo }) => {
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== password2) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    setSending(true);
    const r = await updatePassword(password);
    setSending(false);
    if (!r.ok) setError(r.error || 'No se pudo cambiar la contraseña.');
    else onListo();
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <form onSubmit={handleSubmit} data-testid="nueva-clave-form" className="w-full max-w-sm bg-white rounded-2xl shadow-xl p-7 space-y-5">
        <Encabezado texto="Elegí tu contraseña nueva" />
        <label className="block space-y-1.5">
          <span className="text-xs font-bold text-slate-700">Contraseña nueva (mínimo 8 caracteres)</span>
          <input type="password" required minLength={8} autoComplete="new-password" value={password}
            onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className={inputClass} />
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-bold text-slate-700">Repetí la contraseña nueva</span>
          <input type="password" required minLength={8} autoComplete="new-password" value={password2}
            onChange={(e) => setPassword2(e.target.value)} placeholder="••••••••" className={inputClass} />
        </label>
        <Aviso error={error} />
        <button type="submit" disabled={sending} className={botonClass}>
          <KeyRound className="w-4 h-4" />
          {sending ? 'Guardando…' : 'Guardar contraseña'}
        </button>
      </form>
    </div>
  );
};

// Verificación en dos pasos: alta con QR la primera vez, después el código en cada ingreso.
export const DosPasosScreen: React.FC<{ estado: Exclude<Estado2FA, { paso: 'listo' }>; onListo: () => void }> = ({ estado, onListo }) => {
  const [alta, setAlta] = useState<{ factorId: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (estado.paso !== 'alta') return;
    let vigente = true;
    alta2FA().then((r) => {
      if (!vigente) return;
      if (r.ok && r.data) setAlta(r.data);
      else setError(r.error || 'No se pudo iniciar la verificación en dos pasos.');
    });
    return () => {
      vigente = false;
    };
  }, [estado.paso]);

  const factorId = estado.paso === 'verificar' ? estado.factorId : alta?.factorId;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!factorId) return;
    setError(null);
    setSending(true);
    const r = await verificar2FA(factorId, code);
    setSending(false);
    if (!r.ok) {
      setError(r.error || 'Código incorrecto.');
      setCode('');
    } else onListo();
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <form onSubmit={handleSubmit} data-testid="dos-pasos-form" className="w-full max-w-sm bg-white rounded-2xl shadow-xl p-7 space-y-5">
        <Encabezado texto="Verificación en dos pasos" />
        {estado.paso === 'alta' ? (
          <div className="space-y-3 text-xs text-slate-600">
            <p>
              Para proteger tu cuenta, instalá una app de códigos (Google Authenticator, Microsoft Authenticator o Authy),
              tocá <b>Agregar → Escanear código QR</b> y apuntá a este código:
            </p>
            {alta ? (
              <>
                <img src={alta.qr} alt="Código QR para la app de códigos" data-testid="qr-2fa"
                  className="w-56 h-56 mx-auto bg-white p-2 border border-slate-200 rounded-xl" />
                <p>
                  ¿No podés escanear? Cargá esta clave a mano:{' '}
                  <code data-testid="clave-2fa" className="break-all font-mono text-slate-900 select-all">{alta.secret}</code>
                </p>
              </>
            ) : (
              !error && <p className="text-center text-slate-400">Preparando el código…</p>
            )}
          </div>
        ) : (
          <p className="text-xs text-slate-600">Abrí tu app de códigos e ingresá los 6 números que muestra para esta cuenta.</p>
        )}
        <label className="block space-y-1.5">
          <span className="text-xs font-bold text-slate-700">Código de 6 dígitos</span>
          <input inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9 ]{6,7}" maxLength={7} autoFocus
            value={code} onChange={(e) => setCode(e.target.value)} placeholder="123456"
            className={inputClass + ' tracking-[0.4em] text-center text-lg font-bold'} />
        </label>
        <Aviso error={error} />
        <button type="submit" disabled={sending || !factorId} className={botonClass}>
          <ShieldCheck className="w-4 h-4" />
          {sending ? 'Verificando…' : estado.paso === 'alta' ? 'Activar y entrar' : 'Verificar'}
        </button>
        <div className="flex justify-center">
          <button type="button" className={linkClass} onClick={() => signOut()}>Salir</button>
        </div>
      </form>
    </div>
  );
};
