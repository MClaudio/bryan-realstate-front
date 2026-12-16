import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, LogOut, RefreshCw, XCircle } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { alertConfirm } from '../../utils/alerts';

type GoogleConnectionState = 'disconnected' | 'needs_reauth' | 'missing_scopes' | 'connected';

interface GoogleStatus {
  state: GoogleConnectionState;
  accountEmail: string | null;
  missingScopes: string[];
  lastError: string | null;
}

const SCOPE_LABELS: Record<string, string> = {
  'https://www.googleapis.com/auth/contacts': 'Contactos',
  'https://www.googleapis.com/auth/calendar.events': 'Calendario',
};

const scopeLabel = (scope: string) => SCOPE_LABELS[scope] ?? scope;

export const GOOGLE_RETURN_KEY = 'google_return_to';

const REFRESH_MS = 5 * 60 * 1000;

const STATE_STYLES: Record<
  GoogleConnectionState,
  { label: string; classes: string; Icon: typeof CheckCircle2 }
> = {
  connected: {
    label: 'Google conectado',
    classes: 'text-[#065f46] bg-[#ecfdf5] border-[#a7f3d0]',
    Icon: CheckCircle2,
  },
  disconnected: {
    label: 'Google no conectado',
    classes: 'text-[#92400e] bg-[#fffbeb] border-[#fcd34d]',
    Icon: AlertTriangle,
  },
  missing_scopes: {
    label: 'Reconecta Google (faltan permisos)',
    classes: 'text-[#92400e] bg-[#fffbeb] border-[#fcd34d]',
    Icon: AlertTriangle,
  },
  needs_reauth: {
    label: 'Google requiere volver a iniciar sesión',
    classes: 'text-[#991b1b] bg-[#fef2f2] border-[#fca5a5]',
    Icon: XCircle,
  },
};

/**
 * Estado de la sesión de Google (agenda y contactos) en la top bar.
 * Avisa si no está conectada o necesita reconexión, y permite reconectar
 * o cerrar sesión para cambiar de cuenta.
 */
export const GoogleStatusBadge = () => {
  const { can } = useAuth();
  const location = useLocation();
  const canUseGoogle = can('clients', 'create');
  const [status, setStatus] = useState<GoogleStatus | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const load = async () => {
    try {
      const res = await api.get<GoogleStatus>('/sync/google-status');
      setStatus(res.data);
    } catch {
      // Sin permiso o backend caído: no mostramos el aviso.
      setStatus(null);
    }
  };

  // Se vuelve a consultar al cambiar de ruta, al volver a la pestaña y al regresar
  // del callback de Google (?google_connected=1), para no quedarse con un estado viejo.
  useEffect(() => {
    if (!canUseGoogle) return;
    load();
    const id = window.setInterval(load, REFRESH_MS);
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', onFocus);
    };
  }, [canUseGoogle]);

  useEffect(() => {
    if (canUseGoogle) void load();
  }, [location.pathname, location.search, canUseGoogle]);

  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [menuOpen]);

  if (!canUseGoogle || !status) return null;

  const { label, classes, Icon } = STATE_STYLES[status.state];
  const title =
    status.state === 'connected'
      ? `Cuenta: ${status.accountEmail ?? 'desconocida'}`
      : status.lastError ?? label;

  const reconnect = async () => {
    setBusy(true);
    try {
      const res = await api.get<{ authUrl: string }>('/sync/google-auth-url');
      // Al volver de Google, el callback regresa a esta misma pantalla.
      sessionStorage.setItem(GOOGLE_RETURN_KEY, `${location.pathname}${location.search}`);
      window.location.assign(res.data.authUrl);
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async () => {
    const { isConfirmed } = await alertConfirm(
      'Cerrar sesión de Google',
      'Los contactos y citas ya vinculados se conservan. Después podrás conectar otra cuenta.',
    );
    if (!isConfirmed) return;
    setBusy(true);
    try {
      await api.post('/sync/google-disconnect');
      setMenuOpen(false);
      await load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setMenuOpen((open) => !open)}
        title={title}
        aria-label={label}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium whitespace-nowrap ${classes}`}
      >
        <Icon className="w-3.5 h-3.5" />
        <span className="hidden md:inline">{label}</span>
      </button>

      {menuOpen && (
        <div className="fixed inset-x-3 top-16 mx-auto max-w-[18rem] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-64 z-50 rounded-xl border border-gray-200 bg-white shadow-xl p-3 space-y-2">
          <p className="text-xs text-gray-500">Cuenta de Google</p>
          <p className="text-sm font-medium text-gray-800 break-words">
            {status.accountEmail ?? (status.state === 'disconnected' ? 'Sin cuenta conectada' : 'Desconocida')}
          </p>
          {status.state === 'missing_scopes' && (
            <p className="text-xs text-[#92400e] break-words">
              Faltan permisos: {status.missingScopes.map(scopeLabel).join(', ')}
            </p>
          )}
          <div className="flex flex-col gap-1 pt-1">
            <button
              type="button"
              onClick={reconnect}
              disabled={busy}
              className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              <RefreshCw className="w-4 h-4" />
              {status.state === 'disconnected' ? 'Conectar Google' : 'Reconectar / cambiar cuenta'}
            </button>
            {status.state !== 'disconnected' && (
              <button
                type="button"
                onClick={disconnect}
                disabled={busy}
                className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-sm text-red-600 hover:bg-red-50 disabled:opacity-50"
              >
                <LogOut className="w-4 h-4" />
                Cerrar sesión de Google
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
