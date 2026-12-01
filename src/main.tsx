import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Session } from '@supabase/supabase-js';
import App from './App.tsx';
import { LoginScreen, NuevaClaveScreen } from './components/LoginScreen.tsx';
import { getSession, isSupabaseConfigured, onPasswordRecovery, onSessionChange } from './lib/supabase';
import { asistente } from './asistente';
import './index.css';

// Con Supabase configurado, nadie ve datos sin iniciar sesión.
// Sin Supabase, la app funciona en modo local (demo en el navegador).
// Se lee la dirección UNA vez al arrancar, antes de que Supabase la limpie.
const fragmento = typeof window !== 'undefined' ? window.location.hash : '';
// IYG-REG-11: solo un enlace real (con su token) abre «Elegí tu contraseña nueva»; escribir
// #type=recovery en la dirección no alcanza.
const enlaceDeRecuperacion = /type=recovery/.test(fragmento) && /access_token=/.test(fragmento);
// IYG-REG-10: un enlace vencido o ya usado vuelve con #error=...: se avisa en el ingreso.
const enlaceVencido = /error_code=|error=access_denied/.test(fragmento)
  ? 'El enlace venció o ya se usó. Pedí uno nuevo con «¿Olvidaste tu contraseña?».'
  : null;
if (enlaceVencido) window.history.replaceState(null, '', window.location.pathname + window.location.search);

function AuthGate() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  // Se abrió la app desde el enlace de recuperación: primero se elige la contraseña nueva.
  const [recuperando, setRecuperando] = useState(() => enlaceDeRecuperacion);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    getSession().then((s) => {
      setSession(s);
      setLoading(false);
    });
    const offSesion = onSessionChange(setSession);
    const offRecuperacion = onPasswordRecovery(() => setRecuperando(true));
    return () => {
      offSesion();
      offRecuperacion();
    };
  }, []);

  // IYG-HAL-01: lo que aprende Golondrina se guarda aparte para cada cuenta.
  const userId = session?.user.id ?? null;
  useEffect(() => {
    if (isSupabaseConfigured) asistente.usuario(userId);
  }, [userId]);

  if (!isSupabaseConfigured) return <App />;
  if (loading) {
    return <div className="min-h-screen bg-slate-900 flex items-center justify-center text-sm text-slate-400">Cargando…</div>;
  }
  // key: al cambiar de usuario se vuelve a montar la app y se recargan sus datos
  if (recuperando && session) {
    return (
      <NuevaClaveScreen
        onListo={() => {
          setRecuperando(false);
          window.history.replaceState(null, '', window.location.pathname);
        }}
      />
    );
  }
  return session ? <App key={session.user.id} /> : <LoginScreen aviso={enlaceVencido} />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthGate />
  </StrictMode>,
);
