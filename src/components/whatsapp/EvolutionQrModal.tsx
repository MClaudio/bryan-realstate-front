import { useCallback, useEffect, useRef, useState } from 'react';
import { QrCode, RefreshCw, X } from 'lucide-react';
import api, { humanizeAxiosError } from '../../services/api';
import { toastError, toastSuccess } from '../../utils/alerts';

export type EvolutionState = 'open' | 'connecting' | 'close' | 'not_found' | 'unknown';

interface ConnectResult {
  state: EvolutionState;
  qr: string | null;
  pairingCode: string | null;
}

interface Props {
  lineId: string;
  lineName: string;
  onClose: () => void;
  onConnected: () => void;
}

const POLL_MS = 3_000;
/** WhatsApp invalida el QR a los ~40 s: se pide uno nuevo antes. */
const QR_REFRESH_MS = 30_000;

/** Genera el QR de Evolution para vincular una línea y espera a que el teléfono lo escanee. */
export default function EvolutionQrModal({ lineId, lineName, onClose, onConnected }: Props) {
  const [qr, setQr] = useState<string | null>(null);
  const [pairingCode, setPairingCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const doneRef = useRef(false);
  // En refs para que un padre con callbacks inline no reinicie el polling (ni pida otro QR) en cada render.
  const onCloseRef = useRef(onClose);
  const onConnectedRef = useRef(onConnected);
  onCloseRef.current = onClose;
  onConnectedRef.current = onConnected;

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    toastSuccess(`${lineName}: WhatsApp conectado`);
    onConnectedRef.current();
    onCloseRef.current();
  }, [lineName]);

  const requestQr = useCallback(async () => {
    if (doneRef.current) return;
    setLoading(true);
    try {
      const { data } = await api.post<ConnectResult>(`/whatsapp-lines/${lineId}/connect`, undefined, {
        _silent: true,
      } as never);
      if (data.state === 'open') return finish();
      setQr(data.qr);
      setPairingCode(data.pairingCode);
      setError(data.qr ? null : 'Evolution no devolvió un QR. Prueba a generar otro.');
    } catch (err) {
      const { title, message } = humanizeAxiosError(err);
      const text = message ? `${title}: ${message}` : title;
      setError(text);
      toastError(text);
    } finally {
      setLoading(false);
    }
  }, [lineId, finish]);

  useEffect(() => {
    void requestQr();
    const poll = window.setInterval(async () => {
      try {
        const { data } = await api.get<{ state: EvolutionState }>(`/whatsapp-lines/${lineId}/connection`, {
          _silent: true,
        } as never);
        if (data.state === 'open') finish();
      } catch {
        // El siguiente intento vuelve a consultar.
      }
    }, POLL_MS);
    const refresh = window.setInterval(() => void requestQr(), QR_REFRESH_MS);
    return () => {
      window.clearInterval(poll);
      window.clearInterval(refresh);
    };
  }, [lineId, requestQr, finish]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCloseRef.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/40"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Conectar ${lineName}`}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-sm flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 p-5 border-b border-gray-100">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-full bg-green-50 shrink-0">
              <QrCode size={20} className="text-green-600" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-gray-900 truncate">Conectar {lineName}</h2>
              <p className="text-xs text-gray-500">Escanea el código con el WhatsApp de esta línea</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100"
            aria-label="Cerrar"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 flex flex-col items-center gap-4">
          <div className="w-64 h-64 flex items-center justify-center rounded-xl border border-gray-200 bg-gray-50">
            {qr ? (
              <img src={qr} alt="Código QR de WhatsApp" className={`w-full h-full p-2 ${loading ? 'opacity-40' : ''}`} />
            ) : loading ? (
              <span className="text-sm text-gray-500">Generando QR…</span>
            ) : (
              <span className="text-sm text-red-600 text-center px-4">{error ?? 'Sin QR'}</span>
            )}
          </div>

          {pairingCode && (
            <p className="text-xs text-gray-600 text-center">
              O vincula con el número usando el código <span className="font-mono font-semibold">{pairingCode}</span>
            </p>
          )}

          <ol className="text-sm text-gray-600 list-decimal pl-5 space-y-1 self-stretch">
            <li>Abre WhatsApp en el teléfono de la línea.</li>
            <li>
              Ve a <b>Dispositivos vinculados</b> → <b>Vincular un dispositivo</b>.
            </li>
            <li>Escanea el código. Esta ventana se cierra sola al conectar.</li>
          </ol>

          <button
            type="button"
            onClick={() => void requestQr()}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-300 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            Generar otro QR
          </button>
        </div>
      </div>
    </div>
  );
}
