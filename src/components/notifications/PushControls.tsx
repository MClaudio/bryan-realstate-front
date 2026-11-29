import { useCallback, useEffect, useState } from 'react';
import { BellRing, BellOff, X } from 'lucide-react';
import { disablePush, enablePush, pushStatus, type PushStatus } from '../../services/push';
import { toastError, toastSuccess } from '../../utils/alerts';

const DISMISS_KEY = 'push-banner-dismissed-at';
const DISMISS_DAYS = 7;

const DENIED_HELP =
  'El navegador tiene bloqueadas las notificaciones de este sitio. Habilítalas desde el candado de la barra de direcciones → Notificaciones → Permitir, y recarga la página.';

const usePushStatus = () => {
  const [status, setStatus] = useState<PushStatus | null>(null);
  const refresh = useCallback(() => {
    pushStatus().then(setStatus).catch(() => setStatus('unsupported'));
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);
  return { status, setStatus, refresh };
};

const activate = async (setStatus: (s: PushStatus) => void) => {
  const result = await enablePush().catch(() => 'unsupported' as PushStatus);
  setStatus(result);
  if (result === 'enabled') toastSuccess('Notificaciones activadas en este dispositivo');
  else if (result === 'denied') toastError(DENIED_HELP);
  else if (result === 'unavailable') toastError('Las notificaciones del navegador no están configuradas en el servidor.');
  else if (result === 'unsupported') toastError('Este navegador no permite notificaciones. En iPhone, instala la plataforma en la pantalla de inicio.');
};

/** Aviso discreto arriba del contenido: pide activar las notificaciones del navegador (con un clic). */
export function PushBanner() {
  const { status, setStatus } = usePushStatus();
  const [dismissed, setDismissed] = useState(() => {
    const at = Number(localStorage.getItem(DISMISS_KEY) || 0);
    return at > 0 && Date.now() - at < DISMISS_DAYS * 86400_000;
  });
  if (dismissed || (status !== 'default' && status !== 'disabled')) return null;

  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-sm text-blue-900">
      <BellRing size={18} className="shrink-0" />
      <span className="flex-1 min-w-[200px]">
        Activa las notificaciones para enterarte de tus citas y leads, aunque la plataforma esté cerrada.
      </span>
      <button type="button" onClick={() => activate(setStatus)} className="rounded-lg bg-blue-600 px-3 py-1.5 text-white hover:bg-blue-700">
        Activar
      </button>
      <button
        type="button"
        aria-label="Ahora no"
        title="Ahora no"
        onClick={() => {
          localStorage.setItem(DISMISS_KEY, String(Date.now()));
          setDismissed(true);
        }}
        className="rounded p-1 hover:bg-blue-100"
      >
        <X size={16} />
      </button>
    </div>
  );
}

/** Interruptor del panel de notificaciones: activar o desactivar este dispositivo. */
export function PushToggle() {
  const { status, setStatus, refresh } = usePushStatus();
  const [busy, setBusy] = useState(false);
  if (!status || status === 'unsupported' || status === 'unavailable') return null;

  const enabled = status === 'enabled';
  const toggle = async () => {
    setBusy(true);
    try {
      if (enabled) {
        await disablePush();
        refresh();
        toastSuccess('Notificaciones desactivadas en este dispositivo');
      } else {
        await activate(setStatus);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-start justify-between gap-3 text-sm">
      <div>
        <p className="font-medium text-gray-800 flex items-center gap-1.5">
          {enabled ? <BellRing size={15} className="text-green-600" /> : <BellOff size={15} className="text-gray-400" />}
          Notificaciones del navegador
        </p>
        <p className="text-xs text-gray-500">
          {status === 'denied' ? DENIED_HELP : 'Citas y leads asignados, y cambios de etapa, aunque la plataforma esté cerrada.'}
        </p>
      </div>
      {status !== 'denied' && (
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label="Notificaciones del navegador"
          disabled={busy}
          onClick={toggle}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50 ${enabled ? 'bg-green-500' : 'bg-gray-300'}`}
        >
          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${enabled ? 'translate-x-5' : 'translate-x-0.5'}`} />
        </button>
      )}
    </div>
  );
}
