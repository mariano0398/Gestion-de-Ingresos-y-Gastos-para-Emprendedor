import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Session } from '@supabase/supabase-js';
import App from './App.tsx';
import { DosPasosScreen, LoginScreen, NuevaClaveScreen } from './components/LoginScreen.tsx';
import { estado2FA, Estado2FA, getSession, isSupabaseConfigured, onPasswordRecovery, onSessionChange } from './lib/supabase';
import { asistente } from './asistente';
import './index.css';

// Con Supabase configurado, nadie ve datos sin iniciar sesión.
// Sin Supabase, la app funciona en modo local (demo en el navegador).
function AuthGate() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  // Se abrió la app desde el enlace de recuperación: primero se elige la contraseña nueva.
  const [recuperando, setRecuperando] = useState(
    () => typeof window !== 'undefined' && /type=recovery/.test(window.location.hash + window.location.search),
  );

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

  // 2FA obligatoria: con sesión pero sin el segundo paso no se ve nada (la base también lo exige).
  const [dosPasos, setDosPasos] = useState<Estado2FA | null>(null);
  const tokenSesion = session?.access_token ?? null;
  useEffect(() => {
    if (!tokenSesion) {
      setDosPasos(null);
      return;
    }
    let vigente = true;
    estado2FA().then((r) => {
      if (vigente) setDosPasos(r.ok && r.data ? r.data : { paso: 'alta' });
    });
    return () => {
      vigente = false;
    };
  }, [tokenSesion]);

  // IYG-HAL-01: lo que aprende Golondrina se guarda aparte para cada cuenta.
  const userId = session?.user.id ?? null;
  useEffect(() => {
    if (isSupabaseConfigured) asistente.usuario(userId);
  }, [userId]);

  if (!isSupabaseConfigured) return <App />;
  if (loading) {
    return <div className="min-h-screen bg-slate-900 flex items-center justify-center text-sm text-slate-400">Cargando…</div>;
  }
  if (session && !dosPasos) {
    return <div className="min-h-screen bg-slate-900 flex items-center justify-center text-sm text-slate-400">Cargando…</div>;
  }
  if (session && dosPasos && dosPasos.paso !== 'listo') {
    return <DosPasosScreen key={dosPasos.paso} estado={dosPasos} onListo={() => setDosPasos({ paso: 'listo' })} />;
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
  return session ? <App key={session.user.id} /> : <LoginScreen />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthGate />
  </StrictMode>,
);
