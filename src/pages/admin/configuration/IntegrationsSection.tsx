import { useCallback, useEffect, useState } from 'react';
import { PlugZap, RefreshCw, RotateCcw } from 'lucide-react';
import { Link } from 'react-router-dom';
import api, { humanizeAxiosError } from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { toastError, toastSuccess } from '../../../utils/alerts';
import { formatDateTime, timeAgo } from '../../../utils/leadLabels';
import OpenAiBalanceCard from './OpenAiBalanceCard';

interface SourceStatus {
  source: 'META' | 'INSTAGRAM' | 'WHATSAPP' | 'TIKTOK' | 'GOOGLE' | 'CHATWOOT' | 'EVOLUTION' | 'N8N';
  lastEventAt: string | null;
  lastError: string | null;
  credentialExpiresAt: string | null;
  reportedAt: string | null;
  meta: Record<string, unknown> | null;
  events24h: number;
  failed24h: number;
}

interface FailedEvent {
  id: string;
  source: string;
  type: string;
  status: 'FAILED' | 'DEAD';
  attempts: number;
  error: string | null;
  receivedAt: string;
}

const LABEL: Record<SourceStatus['source'], string> = {
  META: 'Facebook (página y comentarios)',
  INSTAGRAM: 'Instagram (comentarios)',
  WHATSAPP: 'WhatsApp Cloud API (línea EMPRESA)',
  TIKTOK: 'TikTok (comentarios)',
  GOOGLE: 'Google (contactos y calendario)',
  CHATWOOT: 'Chatwoot (WhatsApp Empresa, Messenger, Instagram)',
  EVOLUTION: 'Evolution (WhatsApp Admin y Asesor)',
  N8N: 'n8n',
};

/** Configuración → Integraciones: estado de cada fuente y eventos fallidos (sin tokens ni claves). */
export default function IntegrationsSection() {
  const { can } = useAuth();
  const canEdit = can('configuration', 'edit');
  const [sources, setSources] = useState<SourceStatus[]>([]);
  const [failed, setFailed] = useState<FailedEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/integrations/status');
      setSources(data.sources);
      setFailed(data.failed);
    } catch (error) {
      const { title, message } = humanizeAxiosError(error);
      toastError(message ? `${title}: ${message}` : title);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const retry = async (e: FailedEvent) => {
    try {
      await api.post(`/integrations/events/${e.id}/retry`);
      toastSuccess('Evento reenviado a la cola');
      setFailed((list) => list.filter((x) => x.id !== e.id));
    } catch (error) {
      const { title, message } = humanizeAxiosError(error);
      toastError(message ? `${title}: ${message}` : title);
    }
  };

  const expiresSoon = (iso: string | null) => !!iso && new Date(iso).getTime() - Date.now() < 24 * 3600_000;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2"><PlugZap size={20} /> Integraciones</h3>
        <button type="button" onClick={load} className="border border-gray-300 px-3 py-1.5 rounded-lg text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-1">
          <RefreshCw size={14} /> Actualizar
        </button>
      </div>
      <p className="text-xs text-gray-500 -mt-4">
        Aquí se ve el estado de cada fuente. Las claves y tokens de Google, Meta, TikTok y WhatsApp se gestionan en{' '}
        <Link to="/admin/configuracion?tab=connections" className="text-blue-600 hover:underline">Configuración → Conexiones</Link>; los de Chatwoot y Evolution siguen en n8n.
      </p>

      <OpenAiBalanceCard />

      {loading && <p className="text-sm text-gray-500">Cargando…</p>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {sources.map((s) => {
          const stale = !s.lastEventAt || Date.now() - new Date(s.lastEventAt).getTime() > 48 * 3600_000;
          const tone = s.failed24h > 0 || s.lastError || expiresSoon(s.credentialExpiresAt) ? 'border-red-300' : stale ? 'border-yellow-300' : 'border-green-300';
          return (
            <div key={s.source} className={`border-2 ${tone} rounded-lg p-3 text-sm`}>
              <p className="font-semibold text-gray-800">{LABEL[s.source]}</p>
              <p className="text-gray-600">Último evento: {s.lastEventAt ? `${timeAgo(s.lastEventAt)} (${formatDateTime(s.lastEventAt)})` : 'ninguno todavía'}</p>
              <p className="text-gray-600">Últimas 24 h: {s.events24h} eventos{s.failed24h ? <span className="text-red-600"> · {s.failed24h} fallidos</span> : ''}</p>
              {s.credentialExpiresAt && (
                <p className={expiresSoon(s.credentialExpiresAt) ? 'text-red-600' : 'text-gray-600'}>
                  Credencial vence: {formatDateTime(s.credentialExpiresAt)}
                  {expiresSoon(s.credentialExpiresAt) ? (['CHATWOOT', 'EVOLUTION', 'N8N'].includes(s.source) ? ' — reconectar en n8n' : ' — revisar en Conexiones') : ''}
                </p>
              )}
              {s.lastError && <p className="text-red-600">Error reportado: {s.lastError}</p>}
              {s.meta && Object.keys(s.meta).length > 0 && (
                <p className="text-xs text-gray-500">{Object.entries(s.meta).map(([k, v]) => `${k}: ${String(v)}`).join(' · ')}</p>
              )}
            </div>
          );
        })}
      </div>

      <div>
        <h4 className="font-semibold text-gray-800 mb-2">Eventos fallidos</h4>
        {failed.length === 0 ? (
          <p className="text-sm text-gray-500">No hay eventos fallidos.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b"><th className="py-2 pr-3">Fecha</th><th className="pr-3">Origen</th><th className="pr-3">Tipo</th><th className="pr-3">Intentos</th><th className="pr-3">Error</th><th /></tr>
              </thead>
              <tbody>
                {failed.map((e) => (
                  <tr key={e.id} className="border-b last:border-0 align-top">
                    <td className="py-2 pr-3 whitespace-nowrap">{formatDateTime(e.receivedAt)}</td>
                    <td className="pr-3">{e.source}</td>
                    <td className="pr-3">{e.type}</td>
                    <td className="pr-3">{e.attempts}</td>
                    <td className="pr-3 text-red-600 max-w-md break-words">{e.error}</td>
                    <td>
                      {canEdit && (
                        <button type="button" onClick={() => retry(e)} className="text-blue-600 hover:underline flex items-center gap-1 text-xs">
                          <RotateCcw size={12} /> Reintentar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
