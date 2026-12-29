import { Link } from 'react-router-dom';
import { Clock, ExternalLink } from 'lucide-react';
import {
  CHANNEL_BADGE,
  CHANNEL_LABEL,
  STAGE_COLOR,
  STAGE_LABEL,
  formatDateTime,
  timeAgo,
  type LeadChannel,
  type LeadStage,
} from '../../../utils/leadLabels';

/** Más de 2 h quieto: el cliente espera respuesta, o ya se le respondió y no volvió a escribir. */
export interface LeadAttention {
  kind: 'RESPONDER' | 'RETOMAR';
  since: string;
}

export interface HumanQueueItem {
  id: string;
  refCode: string;
  stage: LeadStage;
  displayName: string;
  property: { id: string; code: string } | null;
  assignedUser: { id: string; firstName: string; lastName: string } | null;
  channel: LeadChannel;
  botPaused: boolean;
  waitingSince: string | null;
  attention?: LeadAttention | null;
  clientMessage: string | null;
  lastClientAt: string | null;
  handoff: { reason: string | null; summary?: string | null; question: string | null } | null;
  chatwootUrl: string | null;
}

export interface HumanQueue {
  pendingCount: number;
  answeredCount: number;
  attentionCount?: number;
  pending: HumanQueueItem[];
  answered: HumanQueueItem[];
}

export const HUMAN_QUEUE_PATH = '/admin/leads?vista=asesor';
const LATE_MS = 2 * 3600_000;

const isLate = (iso: string | null) => !!iso && Date.now() - new Date(iso).getTime() > LATE_MS;
const waitLabel = (iso: string) => {
  const ago = timeAgo(iso);
  return ago === 'ahora' ? 'Acaba de escribir' : `Espera desde ${ago}`;
};

interface Props {
  data: HumanQueue | null;
  error: string | null;
  hasFilters: boolean;
  onRetry: () => void;
}

/** Chats que lleva un asesor: primero los que esperan respuesta de una persona. */
export default function HumanQueueSection({ data, error, hasFilters, onRetry }: Props) {
  const errorBox = error && (
    <div role="alert" className="mb-3 flex flex-wrap items-center gap-3 p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm">
      <span>{data ? 'No se pudo actualizar la lista; puede estar desactualizada.' : 'No se pudieron cargar los chats.'} {error}</span>
      <button type="button" onClick={onRetry} className="underline font-medium">Reintentar</button>
    </div>
  );
  if (!data) return errorBox || <p className="text-sm text-gray-500">Cargando…</p>;

  // Las dos listas a la vista: con una escondida tras un botón, un chat ya contestado parecía no estar.
  const groups = [
    { key: 'pending', label: 'Pendientes de contestar', count: data.pendingCount, items: data.pending, empty: 'No hay chats pendientes de contestar.' },
    { key: 'answered', label: 'Contestados', count: data.answeredCount, items: data.answered, empty: 'No hay chats contestados por el equipo.' },
  ];

  return (
    <div className="space-y-6">
      {errorBox}
      {groups.map((g) => (
        <section key={g.key} aria-labelledby={`queue-${g.key}`}>
          <h2 id={`queue-${g.key}`} className="mb-2 text-sm font-semibold text-gray-700">{g.label} ({g.count})</h2>
          {g.items.length === 0 ? (
            <p className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 text-center text-sm text-gray-500">
              {hasFilters ? 'No hay chats con estos filtros.' : g.empty}
            </p>
          ) : (
            <ul className="space-y-2">
              {g.items.map((item) => <QueueRow key={item.id} item={item} />)}
            </ul>
          )}
          {g.items.length < g.count && (
            <p className="text-xs text-gray-500 mt-2">Se muestran los {g.items.length} más recientes. Usa los filtros para encontrar otro.</p>
          )}
        </section>
      ))}
    </div>
  );
}

function QueueRow({ item }: { item: HumanQueueItem }) {
  const late = isLate(item.waitingSince);
  const idle = item.attention?.kind === 'RETOMAR' ? item.attention : null;
  // El asistente pudo seguir conversando: la pregunta que dejó al asesor puede no ser el último mensaje.
  const question = item.handoff?.question && item.handoff.question !== item.clientMessage ? item.handoff.question : null;
  return (
    <li className={`bg-white rounded-xl shadow-sm border p-4 text-sm flex flex-col md:flex-row md:items-center gap-3 ${late ? 'border-red-300!' : idle ? 'border-orange-300!' : 'border-gray-200'}`}>
      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link to={`/admin/leads/${item.id}`} state={{ from: HUMAN_QUEUE_PATH }} className="font-medium text-blue-700 hover:underline break-words">{item.displayName}</Link>
          <span className={`text-xs px-2 py-0.5 rounded ${CHANNEL_BADGE[item.channel]}`}>{CHANNEL_LABEL[item.channel]}</span>
          <span className={`text-xs px-2 py-0.5 rounded border ${STAGE_COLOR[item.stage]}`}>{STAGE_LABEL[item.stage]}</span>
          {item.property && <span className="text-xs px-2 py-0.5 rounded bg-gray-100 text-gray-700">{item.property.code}</span>}
        </div>
        {item.handoff?.summary && <p className="text-gray-800 break-words"><span className="font-medium">Resumen:</span> {item.handoff.summary}</p>}
        {question && <p className="text-gray-800 break-words"><span className="font-medium">Por responder:</span> «{question}»</p>}
        <p className="text-gray-700 break-words line-clamp-2">
          {item.clientMessage ? `${question ? 'Último mensaje: ' : ''}«${item.clientMessage}»` : 'Sin mensajes recientes del cliente.'}
        </p>
        <p className="text-xs text-gray-500">
          {item.handoff?.reason && <>Motivo: {item.handoff.reason} · </>}
          {item.assignedUser ? `Asesor: ${item.assignedUser.firstName} ${item.assignedUser.lastName}` : 'Sin asesor'}
          {' · '}{item.refCode}
          {!item.botPaused && ' · El asistente sigue activo hasta que respondas'}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2 md:justify-end shrink-0">
        {item.waitingSince ? (
          <span title={`Desde ${formatDateTime(item.waitingSince)}`} className={`flex items-center gap-1 text-xs px-2 py-1 rounded ${late ? 'bg-red-100 text-red-700' : 'bg-yellow-50 text-yellow-800'}`}>
            <Clock size={13} aria-hidden /> {waitLabel(item.waitingSince)}
          </span>
        ) : idle ? (
          <span title={`Último mensaje: ${formatDateTime(idle.since)}`} className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-orange-100 text-orange-800">
            <Clock size={13} aria-hidden /> Sin movimiento {timeAgo(idle.since)}: retómalo
          </span>
        ) : (
          item.lastClientAt && <span className="text-xs text-gray-500">Escribió {timeAgo(item.lastClientAt)}</span>
        )}
        <Link to={`/admin/leads/${item.id}`} state={{ from: HUMAN_QUEUE_PATH }} aria-label={`Abrir el lead de ${item.displayName}`}
          className="px-3 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50">
          Abrir
        </Link>
        {item.chatwootUrl && (
          <a href={item.chatwootUrl} target="_blank" rel="noopener noreferrer" aria-label={`Contestar a ${item.displayName} en Chatwoot`}
            className="px-3 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 flex items-center gap-1">
            <ExternalLink size={14} aria-hidden /> Chatwoot
          </a>
        )}
      </div>
    </li>
  );
}
