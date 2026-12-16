import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, HelpCircle, Loader2, MessageCircle, QrCode, XCircle } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import EvolutionQrModal, { type EvolutionState } from '../whatsapp/EvolutionQrModal';

interface LineConnection {
  id: string;
  code: 'ADMIN' | 'EMPRESA' | 'ASESOR';
  displayName: string;
  instance: string;
  state: EvolutionState;
}

interface ConnectionsResponse {
  configured: boolean;
  lines: LineConnection[];
}

const REFRESH_MS = 60 * 1000;

const STATE_LABEL: Record<EvolutionState, string> = {
  open: 'Conectado',
  connecting: 'Conectando…',
  close: 'Desconectado',
  not_found: 'Instancia no existe en Evolution',
  unknown: 'Sin respuesta de Evolution',
};

const DOT: Record<EvolutionState, string> = {
  open: 'bg-green-500',
  connecting: 'bg-amber-400',
  close: 'bg-red-500',
  not_found: 'bg-red-500',
  unknown: 'bg-gray-400',
};

const isDown = (s: EvolutionState) => s === 'close' || s === 'not_found';

const PILL = {
  ok: 'text-[#065f46] bg-[#ecfdf5] border-[#a7f3d0]',
  warn: 'text-[#92400e] bg-[#fffbeb] border-[#fcd34d]',
  down: 'text-[#991b1b] bg-[#fef2f2] border-[#fca5a5]',
  unknown: 'text-gray-700 bg-gray-50 border-gray-200',
};

/** Estado de las líneas de WhatsApp de Evolution en la top bar, con acceso directo al QR. */
export const WhatsappStatusBadge = () => {
  const { can } = useAuth();
  const location = useLocation();
  const canSee = can('configuration', 'access');
  const canConnect = can('configuration', 'edit');
  const [data, setData] = useState<ConnectionsResponse | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [qrLine, setQrLine] = useState<LineConnection | null>(null);
  /** Se incrementa tras vincular una línea para recargar el estado al momento. */
  const [refreshTick, setRefreshTick] = useState(0);
  const menuRef = useRef<HTMLDivElement>(null);

  // Se consulta al montar, cada minuto, al volver a la pestaña, al cambiar de ruta y tras conectar.
  useEffect(() => {
    if (!canSee) return;
    let cancelled = false;
    const load = async () => {
      try {
        const res = await api.get<ConnectionsResponse>('/whatsapp-lines/connections', { _silent: true } as never);
        if (!cancelled) setData(res.data);
      } catch {
        // Sin permiso o backend caído: no mostramos el aviso.
        if (!cancelled) setData(null);
      }
    };
    void load();
    const id = window.setInterval(load, REFRESH_MS);
    const onFocus = () => void load();
    window.addEventListener('focus', onFocus);
    return () => {
      cancelled = true;
      window.clearInterval(id);
      window.removeEventListener('focus', onFocus);
    };
  }, [canSee, location.pathname, refreshTick]);

  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [menuOpen]);

  if (!canSee || !data?.configured || !data.lines.length) return null;

  const down = data.lines.filter((l) => isDown(l.state));
  let label: string;
  let classes: string;
  let Icon: typeof CheckCircle2;
  if (down.length) {
    label = `WhatsApp desconectado (${down.map((l) => l.displayName).join(', ')})`;
    classes = PILL.down;
    Icon = XCircle;
  } else if (data.lines.some((l) => l.state === 'connecting')) {
    label = 'WhatsApp conectando…';
    classes = PILL.warn;
    Icon = AlertTriangle;
  } else if (data.lines.some((l) => l.state === 'unknown')) {
    label = 'WhatsApp: sin respuesta de Evolution';
    classes = PILL.unknown;
    Icon = HelpCircle;
  } else {
    label = 'WhatsApp conectado';
    classes = PILL.ok;
    Icon = CheckCircle2;
  }

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setMenuOpen((open) => !open)}
        title={label}
        aria-label={label}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium whitespace-nowrap ${classes}`}
      >
        <Icon className="w-3.5 h-3.5" />
        <span className="hidden md:inline max-w-[16rem] truncate">{label}</span>
      </button>

      {menuOpen && (
        <div className="fixed inset-x-3 top-16 mx-auto max-w-[18rem] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-72 z-50 rounded-xl border border-gray-200 bg-white shadow-xl p-3 space-y-2">
          <p className="text-xs text-gray-500 flex items-center gap-1.5">
            <MessageCircle className="w-3.5 h-3.5" /> Líneas de WhatsApp (Evolution)
          </p>
          <ul className="divide-y divide-gray-100">
            {data.lines.map((line) => (
              <li key={line.id} className="py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-800 truncate">{line.displayName}</p>
                  <p className="text-xs text-gray-500 flex items-center gap-1.5">
                    <span className={`inline-block w-2 h-2 rounded-full ${DOT[line.state]}`} />
                    {STATE_LABEL[line.state]}
                    {line.state === 'connecting' && <Loader2 className="w-3 h-3 animate-spin" />}
                  </p>
                </div>
                {canConnect && line.state !== 'open' && line.state !== 'not_found' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setQrLine(line);
                    }}
                    className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-white bg-green-600 hover:bg-green-700"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    Conectar (QR)
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {qrLine && (
        <EvolutionQrModal
          lineId={qrLine.id}
          lineName={qrLine.displayName}
          onClose={() => setQrLine(null)}
          onConnected={() => setRefreshTick((t) => t + 1)}
        />
      )}
    </div>
  );
};
