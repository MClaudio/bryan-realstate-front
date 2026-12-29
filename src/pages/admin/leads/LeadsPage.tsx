import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Download, LayoutGrid, List, Magnet, RefreshCw, Trash2 } from 'lucide-react';
import Swal from 'sweetalert2';
import api, { humanizeAxiosError } from '../../../services/api';
import { Can } from '../../../components/common/Can';
import { useAuth } from '../../../context/AuthContext';
import { toastError, toastSuccess } from '../../../utils/alerts';
import {
  CHANNEL_BADGE,
  CHANNEL_LABEL,
  STAGES,
  STAGE_COLOR,
  STAGE_LABEL,
  formatDateTime,
  timeAgo,
  type LeadChannel,
  type LeadStage,
} from '../../../utils/leadLabels';
import { confirmAndDeleteLead } from './deleteLead';
import HumanQueueSection, { type HumanQueue, type LeadAttention } from './HumanQueueSection';

export interface LeadListItem {
  id: string;
  refCode: string;
  stage: LeadStage;
  source: LeadChannel;
  displayName: string;
  firstContactAt: string;
  lastMessageAt: string | null;
  firstResponseAt: string | null;
  botPaused: boolean;
  /** Asesor que lleva el chat (el asignado en Chatwoot o el del lead). */
  advisorName?: string | null;
  unattended: boolean;
  attention?: LeadAttention | null;
  identity: { kind: string; externalId: string; displayName: string | null; username: string | null };
  property: { id: string; code: string } | null;
  assignedUser: { id: string; firstName: string; lastName: string } | null;
  lastMessage: { content: string | null; direction: 'IN' | 'OUT'; sentAt: string } | null;
}

interface UserOption {
  id: string;
  firstName: string;
  lastName: string;
}

const QUEUE_REFRESH_MS = 60_000;

const CLOSED_STAGES: LeadStage[] = ['GANADO', 'PERDIDO'];
const OPEN_STAGES = STAGES.filter((s) => !CLOSED_STAGES.includes(s));

const advisorLabel = (lead: LeadListItem) => {
  const name = lead.advisorName ?? lead.assignedUser?.firstName;
  return name ? `asesor: ${name}` : 'asesor';
};

/** Rojo: el cliente espera respuesta. Naranja: ya se le respondió y hay que retomarlo. */
const isIdle = (lead: LeadListItem) => lead.attention?.kind === 'RETOMAR';

function AttentionBadge({ lead }: { lead: LeadListItem }) {
  if (!lead.unattended) return null;
  const ago = lead.attention ? ` · ${timeAgo(lead.attention.since)}` : '';
  return (
    <span className={`text-[11px] px-1.5 py-0.5 rounded ${isIdle(lead) ? 'bg-orange-100 text-orange-800' : 'bg-red-100 text-red-700'}`}>
      {isIdle(lead) ? 'retomar' : 'sin responder'}{ago}
    </span>
  );
}

const showError = (error: unknown) => {
  const { title, message } = humanizeAxiosError(error);
  toastError(message ? `${title}: ${message}` : title);
};

/** Módulo Leads: embudo (kanban o tabla) y los chats que lleva un asesor. */
export default function LeadsPage() {
  const { can, user } = useAuth();
  const canEdit = can('leads', 'edit');
  const canDelete = can('leads', 'delete');
  // En móvil la vista por defecto es la lista; cada tamaño de pantalla recuerda su propia elección.
  const [isMobile] = useState(() => window.matchMedia('(max-width: 767px)').matches);
  const viewKey = isMobile ? 'leads.view.mobile' : 'leads.view';
  const [view, setView] = useState<'board' | 'table'>(() => (localStorage.getItem(viewKey) as 'board' | 'table') || (isMobile ? 'table' : 'board'));
  const [items, setItems] = useState<LeadListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [q, setQ] = useState('');
  const [source, setSource] = useState<LeadChannel | ''>('');
  const [unattended, setUnattended] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  // La pestaña va en la URL para poder volver a ella desde el detalle de un lead.
  const [search, setSearch] = useSearchParams();
  // ?asesor=<id>: así llega desde "Mis leads" del Dashboard.
  const [assigned, setAssigned] = useState(() => search.get('asesor') ?? '');
  const tab = search.get('vista') === 'asesor' ? 'asesor' : 'embudo';
  const [queue, setQueue] = useState<HumanQueue | null>(null);
  const [queueError, setQueueError] = useState<string | null>(null);
  const queueRequest = useRef(0);

  const params = useMemo(
    () => ({
      ...(q.trim() ? { q: q.trim() } : {}),
      ...(source ? { source } : {}),
      ...(assigned ? { assignedUserId: assigned } : {}),
      ...(unattended ? { unattended: 'true' } : {}),
      pageSize: 300,
    }),
    [q, source, assigned, unattended],
  );

  const queueParams = useMemo(
    () => ({
      ...(q.trim() ? { q: q.trim() } : {}),
      ...(source ? { source } : {}),
      ...(assigned ? { assignedUserId: assigned } : {}),
    }),
    [q, source, assigned],
  );

  const loadQueue = useCallback(async () => {
    const request = ++queueRequest.current;
    try {
      const { data } = await api.get<HumanQueue>('/leads/human-queue', { params: queueParams, _silent: true } as never);
      if (request !== queueRequest.current) return; // llegó tarde: ya hay otra búsqueda en curso
      setQueue(data);
      setQueueError(null);
    } catch (error) {
      if (request === queueRequest.current) setQueueError(humanizeAxiosError(error).message || 'Revisa tu conexión.');
    }
  }, [queueParams]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/leads', { params });
      setItems(data.items);
      setTotal(data.total);
    } catch (error) {
      showError(error);
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  // El contador de pendientes se mantiene al día en las dos pestañas, solo con la pantalla visible.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') loadQueue();
    };
    const first = setTimeout(loadQueue, 250);
    const every = setInterval(refresh, QUEUE_REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('app:notification', refresh);
    return () => {
      clearTimeout(first);
      clearInterval(every);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('app:notification', refresh);
    };
  }, [loadQueue]);

  useEffect(() => {
    api.get('/users', { _silent: true } as never).then(({ data }) => setUsers(data)).catch(() => setUsers([]));
    // Tiempo real: refresca al llegar una notificación de lead.
    const onNotification = () => load();
    window.addEventListener('app:notification', onNotification);
    return () => window.removeEventListener('app:notification', onNotification);
  }, [load]);

  useEffect(() => localStorage.setItem(viewKey, view), [viewKey, view]);

  const moveTo = async (lead: LeadListItem, stage: LeadStage) => {
    if (lead.stage === stage) return;
    let lostReason: string | undefined;
    if (stage === 'PERDIDO') {
      const { value, isConfirmed } = await Swal.fire({
        title: 'Marcar como perdido',
        input: 'text',
        inputLabel: 'Motivo',
        inputPlaceholder: 'Ej: compró en otro lado, sin presupuesto…',
        showCancelButton: true,
        confirmButtonText: 'Guardar',
        cancelButtonText: 'Cancelar',
      });
      if (!isConfirmed) return;
      lostReason = String(value || '').trim() || undefined;
    }
    const before = items;
    setItems((list) => list.map((l) => (l.id === lead.id ? { ...l, stage } : l)));
    try {
      await api.patch(`/leads/${lead.id}`, { stage, ...(lostReason ? { lostReason } : {}) });
      toastSuccess(`${lead.displayName} → ${STAGE_LABEL[stage]}`);
    } catch (error) {
      setItems(before);
      showError(error);
    }
  };

  const remove = async (lead: LeadListItem) => {
    if (!(await confirmAndDeleteLead(lead))) return;
    setItems((list) => list.filter((l) => l.id !== lead.id));
    setTotal((t) => Math.max(0, t - 1));
  };

  const exportCsv = async () => {
    try {
      const { data } = await api.get('/leads/export.csv', { params: { ...params, pageSize: undefined }, responseType: 'blob' });
      const url = URL.createObjectURL(data as Blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `leads-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      showError(error);
    }
  };

  const unattendedCount = items.filter((i) => i.unattended).length;
  const idleCount = items.filter((i) => i.unattended && isIdle(i)).length;
  const unansweredCount = unattendedCount - idleCount;
  const attentionSummary = [
    unansweredCount > 0 && `${unansweredCount} sin responder`,
    idleCount > 0 && `${idleCount} por retomar (ya se les respondió y no volvieron a escribir)`,
  ].filter(Boolean).join(' y ');
  const queueTotal = queue ? queue.pendingCount + queue.answeredCount : 0;
  const queueAlerts = queue ? (queue.attentionCount ?? queue.pendingCount) : 0;

  const onDrop = (e: DragEvent<HTMLDivElement>, stage: LeadStage) => {
    e.preventDefault();
    const lead = items.find((i) => i.id === dragId);
    setDragId(null);
    if (lead && canEdit) moveTo(lead, stage);
  };

  const renderStage = (stage: LeadStage, size: string) => {
    const list = items.filter((i) => i.stage === stage);
    return (
      <div key={stage} className={`bg-gray-50 rounded-xl border border-gray-200 flex flex-col ${size}`}
        onDragOver={(e) => canEdit && e.preventDefault()} onDrop={(e) => onDrop(e, stage)}>
        <div className={`px-3 py-2 rounded-t-xl border-b text-sm font-semibold flex justify-between ${STAGE_COLOR[stage]}`}>
          <span>{STAGE_LABEL[stage]}</span><span>{list.length}</span>
        </div>
        <div className="p-2 space-y-2 overflow-y-auto">
          {list.map((lead) => (
            <Link key={lead.id} to={`/admin/leads/${lead.id}`} draggable={canEdit}
              onDragStart={() => setDragId(lead.id)}
              className={`block bg-white rounded-lg border p-3 text-sm hover:shadow-md transition ${lead.unattended ? (isIdle(lead) ? 'border-orange-300' : 'border-red-300') : 'border-gray-200'} ${dragId === lead.id ? 'opacity-50' : ''}`}>
              <div className="flex justify-between gap-2">
                <span className="font-medium text-gray-800 truncate">{lead.displayName}</span>
                <span className="text-xs text-gray-400 shrink-0">{timeAgo(lead.lastMessageAt ?? lead.firstContactAt)}</span>
              </div>
              <div className="flex flex-wrap gap-1 mt-1">
                <span className={`text-[11px] px-1.5 py-0.5 rounded ${CHANNEL_BADGE[lead.source]}`}>{CHANNEL_LABEL[lead.source]}</span>
                {lead.property && <span className="text-[11px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-700">{lead.property.code}</span>}
                <AttentionBadge lead={lead} />
                {lead.botPaused && <span className="text-[11px] px-1.5 py-0.5 rounded bg-yellow-50 text-yellow-700">{advisorLabel(lead)}</span>}
              </div>
              {lead.lastMessage?.content && (
                <p className="text-xs text-gray-500 mt-2 line-clamp-2">
                  {lead.lastMessage.direction === 'OUT' ? '↪ ' : ''}{lead.lastMessage.content}
                </p>
              )}
              <p className="text-[11px] text-gray-400 mt-2">
                {lead.refCode} · {lead.assignedUser ? `${lead.assignedUser.firstName}` : 'sin asesor'}
              </p>
            </Link>
          ))}
          {list.length === 0 && <p className="text-xs text-gray-400 text-center py-4">Sin leads</p>}
        </div>
      </div>
    );
  };

  const selectTab = (next: 'embudo' | 'asesor') => setSearch(next === 'asesor' ? { vista: 'asesor' } : {}, { replace: true });
  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const next = tab === 'asesor' ? 'embudo' : 'asesor';
    selectTab(next);
    document.getElementById(`leads-tab-${next}`)?.focus();
  };
  const tabProps = (key: 'embudo' | 'asesor') => ({
    type: 'button' as const,
    role: 'tab',
    id: `leads-tab-${key}`,
    'aria-selected': tab === key,
    'aria-controls': 'leads-panel',
    tabIndex: tab === key ? 0 : -1,
    onClick: () => selectTab(key),
    className: `px-4 py-2 -mb-px border-b-2 text-sm font-medium flex items-center gap-2 ${tab === key ? 'border-blue-600! text-blue-700' : 'border-transparent! text-gray-600 hover:text-gray-800'}`,
  });

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2"><Magnet size={24} /> Leads</h1>
          <p className="text-sm text-gray-500">{total} leads · comentarios, WhatsApp, Messenger, Instagram y TikTok</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => { load(); loadQueue(); }} className="border border-gray-300 px-3 py-2 rounded-lg text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-1">
            <RefreshCw size={16} /> Actualizar
          </button>
          {tab === 'embudo' && <Can module="leads" action="download">
            <button type="button" onClick={exportCsv} className="border border-gray-300 px-3 py-2 rounded-lg text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-1">
              <Download size={16} /> Exportar CSV
            </button>
          </Can>}
          {tab === 'embudo' && <div className="flex border border-gray-300 rounded-lg overflow-hidden">
            <button type="button" aria-label="Vista kanban" onClick={() => setView('board')} className={`px-3 py-2 ${view === 'board' ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-50'}`}><LayoutGrid size={16} /></button>
            <button type="button" aria-label="Vista tabla" onClick={() => setView('table')} className={`px-3 py-2 ${view === 'table' ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-50'}`}><List size={16} /></button>
          </div>}
        </div>
      </div>

      <div role="tablist" aria-label="Vistas de leads" onKeyDown={onTabKey} className="flex border-b border-gray-200 mb-4">
        <button {...tabProps('embudo')}>Embudo</button>
        <button {...tabProps('asesor')}>
          Con asesor
          {queue && (
            <span className="min-w-5 px-1.5 py-0.5 rounded-full bg-gray-200 text-gray-700 text-xs text-center">
              {queueTotal}<span className="sr-only"> chats con un asesor</span>
            </span>
          )}
          {queueAlerts > 0 && (
            <span title="Llevan más de 2 horas sin atender" className="px-1.5 py-0.5 rounded-full bg-red-600 text-white text-xs flex items-center gap-1">
              <AlertTriangle size={12} aria-hidden /> {queueAlerts}<span className="sr-only"> llevan más de 2 horas sin atender</span>
            </span>
          )}
        </button>
      </div>

      <div role="tabpanel" id="leads-panel" aria-labelledby={`leads-tab-${tab}`}>
      {tab === 'embudo' && unattendedCount > 0 && !unattended && (
        <button type="button" onClick={() => setUnattended(true)} className="w-full mb-4 flex items-center gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm text-left">
          <AlertTriangle size={18} /> 
          <span>Más de 2 horas sin atender: {attentionSummary}. <span className="underline">Ver solo esos</span></span>
        </button>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-3 mb-4 flex flex-wrap gap-3 items-center">
        <input className="p-2 border border-gray-300 rounded-md text-sm w-64" placeholder="Buscar nombre, teléfono, ref o código" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="p-2 border border-gray-300 rounded-md text-sm" value={source} onChange={(e) => setSource(e.target.value as LeadChannel | '')}>
          <option value="">Todos los canales</option>
          {(Object.keys(CHANNEL_LABEL) as LeadChannel[]).map((c) => <option key={c} value={c}>{CHANNEL_LABEL[c]}</option>)}
        </select>
        <select className="p-2 border border-gray-300 rounded-md text-sm" value={assigned} onChange={(e) => setAssigned(e.target.value)}>
          <option value="">Todos los asesores</option>
          <option value="none">Sin asignar</option>
          {/* Sin permiso para ver Usuarios la lista llega vacía: el filtro aplicado se debe ver igual. */}
          {assigned && assigned !== 'none' && !users.some((u) => u.id === assigned) && (
            <option value={assigned}>{assigned === user?.id ? 'Mis leads' : 'Asesor elegido'}</option>
          )}
          {users.map((u) => <option key={u.id} value={u.id}>{u.firstName} {u.lastName}</option>)}
        </select>
        {tab === 'embudo' && (
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={unattended} onChange={(e) => setUnattended(e.target.checked)} /> Sin atender (+2 h)
          </label>
        )}
      </div>

      {tab === 'asesor' ? (
        <HumanQueueSection data={queue} error={queueError} hasFilters={Object.keys(queueParams).length > 0} onRetry={loadQueue} />
      ) : loading && items.length === 0 ? (
        <p className="text-sm text-gray-500">Cargando…</p>
      ) : view === 'board' ? (
        <div className="flex gap-3 overflow-x-auto pb-4">
          {OPEN_STAGES.map((stage) => renderStage(stage, 'w-72 shrink-0 max-h-[70vh]'))}
          {/* Cierre del lead en una sola columna: ganado arriba y perdido debajo. En pantallas grandes queda fija a
              la derecha para poder soltar la tarjeta sin desplazar el tablero. */}
          <div className="w-72 shrink-0 flex flex-col gap-3 lg:sticky lg:right-0 lg:pl-3 lg:w-75 bg-gray-50">
            {CLOSED_STAGES.map((stage) => renderStage(stage, 'flex-1 min-h-44 max-h-[calc(35vh-0.375rem)]'))}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b bg-gray-50">
                <th className="py-3 px-4">Lead</th>
                <th className="py-3 px-4">Canal</th>
                <th className="py-3 px-4">Etapa</th>
                <th className="py-3 px-4">Propiedad</th>
                <th className="py-3 px-4">Asesor</th>
                <th className="py-3 px-4">Primer contacto</th>
                <th className="py-3 px-4">Último mensaje</th>
                {canDelete && <th className="py-3 px-4 w-12"><span className="sr-only">Acciones</span></th>}
              </tr>
            </thead>
            <tbody>
              {items.map((lead) => (
                <tr key={lead.id} className={`border-b last:border-0 ${lead.unattended ? (isIdle(lead) ? 'bg-orange-50/50' : 'bg-red-50/50') : ''}`}>
                  <td className="py-2 px-4">
                    <Link to={`/admin/leads/${lead.id}`} className="font-medium text-blue-700 hover:underline">{lead.displayName}</Link>
                    <p className="text-xs text-gray-400">{lead.refCode}</p>
                    <AttentionBadge lead={lead} />
                  </td>
                  <td className="py-2 px-4"><span className={`text-xs px-2 py-0.5 rounded ${CHANNEL_BADGE[lead.source]}`}>{CHANNEL_LABEL[lead.source]}</span></td>
                  <td className="py-2 px-4">
                    {canEdit ? (
                      <select className={`text-xs px-2 py-1 rounded border ${STAGE_COLOR[lead.stage]}`} value={lead.stage} onChange={(e) => moveTo(lead, e.target.value as LeadStage)}>
                        {STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}
                      </select>
                    ) : (
                      <span className={`text-xs px-2 py-0.5 rounded border ${STAGE_COLOR[lead.stage]}`}>{STAGE_LABEL[lead.stage]}</span>
                    )}
                  </td>
                  <td className="py-2 px-4">{lead.property?.code ?? '—'}</td>
                  <td className="py-2 px-4">{lead.assignedUser ? `${lead.assignedUser.firstName} ${lead.assignedUser.lastName}` : <span className="text-gray-400">Sin asignar</span>}</td>
                  <td className="py-2 px-4 whitespace-nowrap">{formatDateTime(lead.firstContactAt)}</td>
                  <td className="py-2 px-4 text-gray-500 max-w-xs truncate">{lead.lastMessage?.content ?? '—'}</td>
                  {canDelete && (
                    <td className="py-2 px-4 text-right">
                      <button type="button" onClick={() => remove(lead)} title="Eliminar lead" aria-label={`Eliminar lead ${lead.displayName}`}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50">
                        <Trash2 size={16} />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {items.length === 0 && (
                <tr><td colSpan={canDelete ? 8 : 7} className="py-6 text-center text-gray-500">No hay leads con estos filtros.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      </div>
    </div>
  );
}
