import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Bot, CalendarCheck, CalendarPlus, ExternalLink, MessageSquare, Pencil, Trash2, UserPlus } from 'lucide-react';
import Swal from 'sweetalert2';
import api, { humanizeAxiosError } from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { toastError, toastSuccess } from '../../../utils/alerts';
import {
  CHANNEL_BADGE,
  CHANNEL_LABEL,
  STAGES,
  STAGE_COLOR,
  STAGE_LABEL,
  formatDateTime,
  type LeadChannel,
  type LeadStage,
} from '../../../utils/leadLabels';
import { confirmAndDeleteLead } from './deleteLead';
import LeadPropertyPicker from './LeadPropertyPicker';
import { propertyLabel } from './propertyOption';
import AppointmentModal from '../appointments/AppointmentModal';
import { STATUS_BADGE, STATUS_LABEL, formatEc, type Advisor, type AppointmentStatus } from '../appointments/appointmentTypes';

interface Conversation {
  id: string;
  channel: LeadChannel;
  lineCode: string | null;
  status: string;
  botPaused: boolean;
  assigneeName: string | null;
  lastMessageAt: string | null;
  chatwootUrl: string | null;
  _count: { messages: number };
}

interface MessageRow {
  id: string;
  conversationId: string;
  direction: 'IN' | 'OUT';
  senderType: 'CONTACT' | 'BOT' | 'AGENT' | 'SYSTEM';
  content: string | null;
  attachments: { type?: string; url?: string | null; transcription?: string | null }[] | null;
  sentAt: string;
}

interface LeadDetail {
  id: string;
  refCode: string;
  stage: LeadStage;
  source: LeadChannel;
  displayName: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  /** WhatsApp que dio por Messenger/Instagram (antes de existir el cliente). */
  phone: string | null;
  botPaused: boolean;
  lostReason: string | null;
  firstContactAt: string;
  firstResponseAt: string | null;
  profileText: string | null;
  contactPreferences: unknown;
  identity: { kind: string; externalId: string; displayName: string | null; username: string | null };
  otherIdentities: { id: string; kind: string; externalId: string; username: string | null }[];
  client: { id: string; firstName: string; lastName: string; phone: string; notes: string | null; interestDescription: string | null; alertsPreference: string } | null;
  property: { id: string; code: string; address: string; propertyType: string; referenceSector?: string | null; price: string; city: { name: string } | null } | null;
  assignedUser: { id: string; firstName: string; lastName: string } | null;
  socialPost: { id: string; platform: string; permalink: string | null } | null;
  events: { id: string; type: string; detail: Record<string, unknown> | null; actor: string | null; createdAt: string }[];
  conversations: Conversation[];
  appointments: { id: string; startsAt: string; status: AppointmentStatus; property: { code: string } | null }[];
  comments: { id: string; platform: string; text: string; status: string; matchedKeyword: string | null; commentedAt: string; error: string | null }[];
}

interface UserOption {
  id: string;
  firstName: string;
  lastName: string;
}

/** Canal del id del chat cuando no es un teléfono. */
const IDENTITY_KIND_LABEL: Record<string, string> = {
  MESSENGER_PSID: 'Messenger',
  INSTAGRAM_IGSID: 'Instagram',
  FACEBOOK_USER: 'Facebook',
  TIKTOK_USER: 'TikTok',
  WEB_VISITOR: 'Chat de la web',
};

const EVENT_LABEL: Record<string, string> = {
  lead_creado: 'Lead creado',
  comentario: 'Comentó en una publicación',
  dm_enviado: 'DM enviado',
  dm_fallido: 'DM fallido',
  respuesta_tiktok: 'Respuesta en TikTok',
  respuesta_tiktok_fallida: 'Respuesta en TikTok fallida',
  palabra_clave: 'Palabra clave detectada',
  publicacion_compartida: 'Compartió una publicación',
  publicacion_comentada: 'Propiedad tomada de su comentario',
  palabra_clave_ambigua: 'Palabra clave ambigua',
  enlace_ref: 'Unido por código de referencia',
  dato_capturado: 'Datos captados por el asistente',
  cliente_creado: 'Convertido en cliente',
  cita: 'Cita',
  traspaso: 'Aviso al asesor',
  etapa: 'Cambio de etapa',
  asignacion: 'Asignación',
  propiedad: 'Propiedad de interés',
  propiedad_interes: 'Propiedad de interés',
  bot_pausado: 'Bot pausado',
  bot_reactivado: 'Bot reactivado',
  aviso: 'Preferencia de avisos',
  recordatorio: 'Recordatorio de visita',
  seguimiento: 'Seguimiento enviado',
  seguimiento_fallido: 'Seguimiento fallido',
  seguimiento_asesor: 'Seguimiento: aviso al asesor',
  seguimiento_acordado: 'Seguimiento acordado con el cliente',
  llamada_prometida: 'Pidió una llamada: aviso al asesor',
  llamada_hecha: 'Llamada hecha',
  seguimiento_respuesta: 'Respuesta al seguimiento',
  alerta_sin_atender: 'Más de 2 h sin atender: aviso al asesor',
  seguimiento_asesor_manual: 'Seguimiento del asesor',
};

const SKIP_LABEL: Record<string, string> = {
  agendada_con_poca_anticipacion: 'agendada con poca anticipación',
  fuera_de_ventana: 'fuera de horario',
  restriccion_cliente: 'restricción del cliente',
  sin_telefono: 'sin teléfono',
  blacklist: 'lista negra',
};
/** Pausas que no hizo el equipo desde "Pausar asistente". */
const PAUSE_REASON: Record<string, string> = {
  asesor_chatwoot: 'Un asesor respondió desde Chatwoot',
  asesor_whatsapp: 'Un asesor respondió desde WhatsApp',
  etiqueta_humano: 'Etiqueta «humano» en Chatwoot',
  quiere_vender: 'Quiere vender su propiedad: espera a un asesor',
  oferta_concreta: 'Hizo una oferta: espera a un asesor',
};
const FOLLOWUP_ANSWER: Record<string, string> = {
  interesado: 'Sí, cuéntame más',
  no_me_interesa: 'Ya no me interesa',
  baja: 'No deseo recibir avisos',
};

const SENDER_LABEL: Record<MessageRow['senderType'], string> = { CONTACT: 'Cliente', BOT: 'Asistente IA', AGENT: 'Asesor', SYSTEM: 'Sistema' };

/** Escapa texto para meterlo en un atributo HTML (modal de SweetAlert). */
const escAttr = (v: string | null | undefined) =>
  String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const showError = (error: unknown) => {
  const { title, message } = humanizeAxiosError(error);
  toastError(message ? `${title}: ${message}` : title);
};

const describeEvent = (e: LeadDetail['events'][number]): string => {
  const d = e.detail ?? {};
  if (e.type === 'etapa') return `${STAGE_LABEL[d.de as LeadStage] ?? d.de} → ${STAGE_LABEL[d.a as LeadStage] ?? d.a}${d.motivo ? ` (${d.motivo})` : ''}`;
  if (e.type === 'traspaso') return `${String(d.motivo ?? '')}${d.sinRespuesta ? ' (pendiente de responder)' : ''}${d.resumen ? ` · ${String(d.resumen)}` : ''}`;
  if (e.type === 'bot_pausado') return PAUSE_REASON[String(d.motivo ?? '')] ?? '';
  if (e.type === 'bot_reactivado' && d.motivo === 'lead_cerrado') return 'Al cerrar el lead: si vuelve a escribir, será un lead nuevo';
  if (e.type === 'seguimiento_asesor_manual') {
    return `${d.etapa === 'NEGOCIACION' ? 'La negociación sigue en trámite' : 'El cliente lo está pensando'}${d.nota ? ` · ${String(d.nota)}` : ''}`;
  }
  if (e.type === 'comentario') return `"${String(d.comentario ?? '').slice(0, 80)}"`;
  if (e.type === 'dato_capturado') return `Campos: ${(d.campos as string[] | undefined)?.join(', ') ?? ''}`;
  if (e.type === 'cita' && d.eliminada) return `Eliminada${d.startsAt ? ` (era el ${formatDateTime(String(d.startsAt))})` : ''}`;
  if (e.type === 'cita' && d.startsAt) return formatDateTime(String(d.startsAt));
  if (e.type === 'cita' && d.estado) return `Estado: ${d.estado}${d.por === 'cliente' ? ' (por el cliente)' : ''}`;
  if (e.type === 'cita' && d.pide === 'reprogramar') return 'El cliente pide reprogramar';
  if (e.type === 'recordatorio') {
    const kind = d.tipo === '2h' ? '2 h antes' : '24 h antes';
    if (d.omitido) return `${kind}: no enviado (${SKIP_LABEL[String(d.omitido)] ?? String(d.omitido)})`;
    return d.ok ? `${kind}: enviado` : `${kind}: falló (${String(d.error ?? '')})`;
  }
  if (e.type === 'seguimiento') return `N.º ${String(d.numero ?? 1)}${d.texto ? ` · ${String(d.texto).slice(0, 90)}…` : ''}`;
  if (e.type === 'seguimiento_fallido') return String(d.error ?? '');
  if (e.type === 'seguimiento_acordado') return d.para ? formatEc(String(d.para)) : '';
  if (e.type === 'llamada_prometida') return [d.para ? formatEc(String(d.para)) : '', d.motivo].filter(Boolean).join(' · ');
  if (e.type === 'seguimiento_asesor') return d.acordado ? 'El asistente no pudo escribirle el día acordado' : `Sin actividad hace ${String(d.dias ?? '?')} días`;
  if (e.type === 'alerta_sin_atender') {
    return `${d.tipo === 'RETOMAR' ? 'Sin movimiento' : 'El cliente espera respuesta'}${d.desde ? ` desde ${formatDateTime(String(d.desde))}` : ''}`;
  }
  if (e.type === 'seguimiento_respuesta') return FOLLOWUP_ANSWER[String(d.respuesta)] ?? String(d.respuesta ?? '');
  if (e.type === 'enlace_ref') return String(d.ref ?? '');
  if (e.type === 'propiedad' || e.type === 'propiedad_interes') {
    if (d.codigo) return `${String(d.codigo)}${d.por ? ' (la eligió el asistente)' : ''}`;
    return d.a === null ? 'Quitada' : '';
  }
  return '';
};

export default function LeadDetailPage() {
  const { id } = useParams();
  // Vuelve a la pestaña de Leads desde la que se abrió.
  const backTo = (useLocation().state as { from?: string } | null)?.from ?? '/admin/leads';
  const { can } = useAuth();
  const canEdit = can('leads', 'edit');
  const canDelete = can('leads', 'delete');
  const canSeeAppointments = can('appointments', 'access');
  const canCreateAppointment = can('appointments', 'create');
  const navigate = useNavigate();
  const [lead, setLead] = useState<LeadDetail | null>(null);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [activeConv, setActiveConv] = useState<string | null>(null);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [pickingProperty, setPickingProperty] = useState(false);
  const [apptModal, setApptModal] = useState<{ kind: 'view'; id: string } | { kind: 'create' } | null>(null);
  const [advisors, setAdvisors] = useState<Advisor[] | null>(null);
  const closeAppt = useCallback(() => setApptModal(null), []);

  const fetchLead = useCallback(
    () => Promise.all([api.get(`/leads/${id}`), api.get(`/leads/${id}/messages`)]),
    [id],
  );

  const apply = useCallback(([{ data }, msgs]: Awaited<ReturnType<typeof fetchLead>>) => {
    setLead(data);
    setMessages(msgs.data);
    setActiveConv((c) => c ?? data.conversations[0]?.id ?? null);
  }, []);

  /** Recarga después de una acción (cambiar etapa, asignar, convertir…). */
  const load = useCallback(() => fetchLead().then(apply).catch(showError), [fetchLead, apply]);

  useEffect(() => {
    let cancelled = false;
    fetchLead()
      .then((res) => !cancelled && apply(res))
      .catch((error) => !cancelled && showError(error));
    api
      .get('/users', { _silent: true } as never)
      .then(({ data }) => !cancelled && setUsers(data))
      .catch(() => !cancelled && setUsers([]));
    return () => {
      cancelled = true;
    };
  }, [fetchLead, apply]);

  // Agentes para el modal de citas: se cargan la primera vez que se abre.
  useEffect(() => {
    if (!apptModal || advisors) return;
    api
      .get<Advisor[]>('/users/advisors', { _silent: true } as never)
      .then(({ data }) => setAdvisors(data))
      .catch(() => setAdvisors([]));
  }, [apptModal, advisors]);

  if (!lead) return <p className="text-sm text-gray-500">Cargando…</p>;

  // Pausado = el lead o cualquiera de sus conversaciones (un asesor respondió desde Chatwoot o su celular).
  const botPaused = lead.botPaused || lead.conversations.some((c) => c.botPaused);

  const patch = async (body: Record<string, unknown>, okMsg: string) => {
    try {
      await api.patch(`/leads/${lead.id}`, body);
      toastSuccess(okMsg);
      load();
    } catch (error) {
      showError(error);
    }
  };

  const changeStage = async (stage: LeadStage) => {
    if (stage === 'PERDIDO') {
      const { value, isConfirmed } = await Swal.fire({
        title: 'Marcar como perdido', input: 'text', inputLabel: 'Motivo', showCancelButton: true, confirmButtonText: 'Guardar', cancelButtonText: 'Cancelar',
      });
      if (!isConfirmed) return;
      return patch({ stage, lostReason: String(value || '').trim() || undefined }, 'Etapa actualizada');
    }
    return patch({ stage }, 'Etapa actualizada');
  };

  const convert = async () => {
    const phone = lead.identity.kind === 'PHONE' ? lead.identity.externalId : lead.client?.phone || lead.phone || '';
    const { value, isConfirmed } = await Swal.fire({
      title: 'Convertir en cliente',
      html: `
        <input id="cv-first" class="swal2-input" placeholder="Nombre" value="${escAttr(lead.firstName)}">
        <input id="cv-last" class="swal2-input" placeholder="Apellido" value="${escAttr(lead.lastName)}">
        <input id="cv-phone" class="swal2-input" placeholder="Teléfono" value="${escAttr(phone)}">
        <input id="cv-email" class="swal2-input" placeholder="Correo (opcional)" value="${escAttr(lead.email)}">`,
      showCancelButton: true,
      confirmButtonText: 'Crear cliente',
      cancelButtonText: 'Cancelar',
      preConfirm: () => {
        const get = (k: string) => (document.getElementById(k) as HTMLInputElement).value.trim();
        const data = { firstName: get('cv-first'), lastName: get('cv-last'), phone: get('cv-phone'), email: get('cv-email') || null };
        if (!data.firstName || !data.lastName || !data.phone) {
          Swal.showValidationMessage('Nombre, apellido y teléfono son obligatorios');
          return false;
        }
        return data;
      },
    });
    if (!isConfirmed || !value) return;
    try {
      const { data } = await api.post(`/leads/${lead.id}/convert`, value);
      toastSuccess(data.existing ? 'Vinculado al cliente existente' : 'Cliente creado');
      load();
    } catch (error) {
      showError(error);
    }
  };

  const remove = async () => {
    if (await confirmAndDeleteLead(lead)) navigate(backTo, { replace: true });
  };

  const convMessages = messages.filter((m) => !activeConv || m.conversationId === activeConv);
  // Contacto: siempre el WhatsApp (con código de país) si lo hay. Por Messenger/Instagram el id del chat no es un
  // teléfono: se muestra el número que el cliente dio (queda en su cliente) o "Sin WhatsApp".
  const viaChat = lead.identity.kind !== 'PHONE';
  const channelLabel = IDENTITY_KIND_LABEL[lead.identity.kind] ?? lead.identity.kind;
  const contact = !viaChat
    ? lead.identity.externalId
    : lead.client?.phone || lead.phone || (lead.identity.username ? `@${lead.identity.username}` : `Sin WhatsApp (${channelLabel})`);

  return (
    <div>
      <Link to={backTo} className="text-sm text-blue-600 hover:underline flex items-center gap-1 mb-3"><ArrowLeft size={16} /> Leads</Link>

      {/* Encabezado */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 mb-4 flex flex-wrap gap-4 items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">{lead.displayName}</h1>
          <p className="text-sm text-gray-500 flex flex-wrap items-center gap-2 mt-1">
            <span>{contact}</span>·<span>{lead.refCode}</span>·
            <span className={`text-xs px-2 py-0.5 rounded ${CHANNEL_BADGE[lead.source]}`}>{CHANNEL_LABEL[lead.source]}</span>
            · desde {formatDateTime(lead.firstContactAt)}
          </p>
        </div>
        <div className="flex flex-wrap gap-3 items-end">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Etapa</label>
            <select disabled={!canEdit} className={`text-sm px-2 py-1.5 rounded border ${STAGE_COLOR[lead.stage]}`} value={lead.stage} onChange={(e) => changeStage(e.target.value as LeadStage)}>
              {STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Asesor</label>
            <select disabled={!canEdit} className="text-sm px-2 py-1.5 rounded border border-gray-300" value={lead.assignedUser?.id ?? ''}
              onChange={(e) => patch({ assignedUserId: e.target.value || null }, 'Asesor actualizado')}>
              <option value="">Sin asignar</option>
              {users.map((u) => <option key={u.id} value={u.id}>{u.firstName} {u.lastName}</option>)}
            </select>
          </div>
          {canEdit && (
            <button type="button" onClick={() => patch({ botPaused: !botPaused }, botPaused ? 'Asistente reactivado' : 'Asistente pausado')}
              title={botPaused ? 'El asistente no responde en este lead (un asesor respondió o el equipo lo pausó: el motivo está en el historial). Pulsa para reactivarlo.' : 'Pausa al asistente en este lead'}
              className={`text-sm px-3 py-1.5 rounded border flex items-center gap-1 ${botPaused ? 'border-yellow-300 bg-yellow-50 text-yellow-800' : 'border-gray-300 text-gray-700'}`}>
              <Bot size={16} /> {botPaused ? 'Asistente pausado (reactivar)' : 'Pausar asistente'}
            </button>
          )}
          {lead.client ? (
            <Link to={`/admin/clientes/editar/${lead.client.id}`} className="text-sm px-3 py-1.5 rounded border border-green-300 bg-green-50 text-green-800 flex items-center gap-1">
              <UserPlus size={16} /> Ver cliente
            </Link>
          ) : (
            canEdit && (
              <button type="button" onClick={convert} className="text-sm px-3 py-1.5 rounded bg-blue-600 text-white hover:bg-blue-700 flex items-center gap-1">
                <UserPlus size={16} /> Convertir en cliente
              </button>
            )
          )}
          {canDelete && (
            <button type="button" onClick={remove} className="text-sm px-3 py-1.5 rounded border border-red-300 text-red-700 hover:bg-red-50 flex items-center gap-1">
              <Trash2 size={16} /> Eliminar lead
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        {/* Columna izquierda: datos */}
        <div className="space-y-4">
          <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 text-sm space-y-2">
            <h2 className="font-semibold text-gray-800">Datos</h2>
            <p><span className="text-gray-500">Nombre:</span> {[lead.firstName, lead.lastName].filter(Boolean).join(' ') || '—'}</p>
            <p><span className="text-gray-500">Correo:</span> {lead.email ?? '—'}</p>
            <p><span className="text-gray-500">Contacto:</span> {contact}</p>
            {viaChat && (
              <p className="text-gray-500 text-xs">
                {channelLabel}: {lead.identity.username ? `@${lead.identity.username}` : lead.identity.externalId}
              </p>
            )}
            {lead.otherIdentities.map((o) => <p key={o.id} className="text-gray-500">También: {o.kind} {o.username ? `@${o.username}` : o.externalId}</p>)}
            {lead.stage === 'PERDIDO' && lead.lostReason && <p><span className="text-gray-500">Motivo de pérdida:</span> {lead.lostReason}</p>}
            <p><span className="text-gray-500">Primera respuesta:</span> {lead.firstResponseAt ? formatDateTime(lead.firstResponseAt) : 'pendiente'}</p>
          </section>

          <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 text-sm space-y-2">
            <h2 className="font-semibold text-gray-800">Lo que busca</h2>
            <p className="text-gray-700 whitespace-pre-line">{lead.profileText ?? 'Sin intereses captados todavía.'}</p>
            {lead.client?.notes && (
              <>
                <h3 className="font-medium text-gray-700 pt-2">Notas del cliente</h3>
                <p className="text-gray-600 whitespace-pre-line text-xs">{lead.client.notes}</p>
              </>
            )}
            {lead.client?.alertsPreference === 'OPTED_OUT' && <p className="text-xs text-red-700">No desea recibir recomendaciones.</p>}
          </section>

          <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 text-sm space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold text-gray-800">Propiedad de interés</h2>
              {canEdit && lead.property && !pickingProperty && (
                <button type="button" onClick={() => setPickingProperty(true)} className="text-xs text-blue-600 hover:underline flex items-center gap-1">
                  <Pencil size={12} /> Cambiar
                </button>
              )}
            </div>
            {lead.property && !pickingProperty && (
              <Link to={`/admin/propiedades/ver/${lead.property.id}`} className="text-blue-700 hover:underline">
                {lead.property.code} – {lead.property.address}{lead.property.city ? `, ${lead.property.city.name}` : ''}
              </Link>
            )}
            {!lead.property && !pickingProperty && (
              <div className="flex items-center justify-between gap-2">
                <p className="text-gray-500">Todavía no definida.</p>
                {canEdit && (
                  <button type="button" onClick={() => setPickingProperty(true)} className="text-xs px-2 py-1 rounded border border-blue-300 text-blue-700 hover:bg-blue-50">
                    Asignar propiedad
                  </button>
                )}
              </div>
            )}
            {pickingProperty && (
              <LeadPropertyPicker
                onCancel={() => setPickingProperty(false)}
                onPick={async (p) => {
                  setPickingProperty(false);
                  await patch({ propertyId: p.id }, `Propiedad de interés: ${propertyLabel(p)}`);
                }}
              />
            )}
            {lead.socialPost?.permalink && (
              <a href={lead.socialPost.permalink} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-blue-600 hover:underline">
                <ExternalLink size={12} /> Publicación de origen ({lead.socialPost.platform})
              </a>
            )}
          </section>

          <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 text-sm space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold text-gray-800 flex items-center gap-1"><CalendarCheck size={16} /> Citas</h2>
              {canCreateAppointment && (
                <button type="button" onClick={() => setApptModal({ kind: 'create' })}
                  className="text-xs px-2 py-1 rounded bg-blue-600 text-white hover:bg-blue-700 flex items-center gap-1">
                  <CalendarPlus size={13} /> Agendar cita
                </button>
              )}
            </div>
            {lead.appointments.length === 0 ? <p className="text-gray-500">Sin citas.</p> : lead.appointments.map((a) => {
              const row = (
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>{formatDateTime(a.startsAt)}</span>
                  <span className="text-gray-500">· {a.property?.code ?? 'propiedad por confirmar'}</span>
                  <span className={`text-[11px] px-1.5 py-0.5 rounded ${STATUS_BADGE[a.status] ?? 'bg-gray-100 text-gray-700'}`}>
                    {STATUS_LABEL[a.status] ?? a.status}
                  </span>
                </span>
              );
              return canSeeAppointments ? (
                <button key={a.id} type="button" onClick={() => setApptModal({ kind: 'view', id: a.id })}
                  title="Ver y gestionar la cita" className="block w-full text-left rounded px-1 -mx-1 py-0.5 hover:bg-blue-50">
                  {row}
                </button>
              ) : (
                <p key={a.id}>{row}</p>
              );
            })}
          </section>
        </div>

        {/* Columna central: transcripción */}
        <section className="bg-white rounded-xl shadow-sm border border-gray-200 flex flex-col overflow-hidden h-[70vh] min-h-105 lg:h-[calc(100vh-9rem)] lg:sticky lg:top-4 lg:col-span-1">
          <div className="p-3 border-b flex flex-wrap gap-2 items-center">
            <MessageSquare size={16} className="text-gray-500" />
            {lead.conversations.length === 0 && <span className="text-sm text-gray-500">Sin conversaciones (solo comentario).</span>}
            {lead.conversations.map((c) => (
              <button key={c.id} type="button" onClick={() => setActiveConv(c.id)}
                className={`text-xs px-2 py-1 rounded border ${activeConv === c.id ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-600'}`}>
                {CHANNEL_LABEL[c.channel]} ({c._count.messages}){c.botPaused ? ' · asesor' : ''}
              </button>
            ))}
            {lead.conversations.find((c) => c.id === activeConv)?.chatwootUrl && (
              <a href={lead.conversations.find((c) => c.id === activeConv)!.chatwootUrl!} target="_blank" rel="noopener noreferrer"
                className="ml-auto text-xs text-blue-600 hover:underline flex items-center gap-1">
                <ExternalLink size={12} /> Abrir en Chatwoot
              </a>
            )}
          </div>
          <div className="p-3 space-y-2 overflow-y-auto flex-1 min-h-0 bg-gray-50">
            {convMessages.length === 0 && <p className="text-sm text-gray-500 text-center py-6">Sin mensajes.</p>}
            {convMessages.map((m) => (
              <div key={m.id} className={`flex ${m.direction === 'IN' ? 'justify-start' : 'justify-end'}`}>
                <div className={`max-w-[85%] wrap-break-word rounded-lg px-3 py-2 text-sm shadow-sm ${m.direction === 'IN' ? 'bg-white border border-gray-200' : m.senderType === 'BOT' ? 'bg-indigo-50 border border-indigo-100' : 'bg-green-50 border border-green-100'}`}>
                  <p className="text-[11px] text-gray-400 mb-0.5">{SENDER_LABEL[m.senderType]} · {formatDateTime(m.sentAt)}</p>
                  <p className="whitespace-pre-line text-gray-800">{m.content ?? ''}</p>
                  {m.attachments?.some((a) => a.transcription) && (
                    <p className="text-xs text-gray-500 italic mt-1">🎙 {m.attachments.find((a) => a.transcription)?.transcription}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Columna derecha: historial */}
        <div className="space-y-4">
          {lead.comments.length > 0 && (
            <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 text-sm space-y-2">
              <h2 className="font-semibold text-gray-800">Comentarios de origen</h2>
              {lead.comments.map((c) => (
                <div key={c.id} className="border-l-2 border-blue-200 pl-2">
                  <p>"{c.text}"</p>
                  <p className="text-xs text-gray-500">{c.platform} · {formatDateTime(c.commentedAt)} · {c.status}{c.matchedKeyword ? ` · "${c.matchedKeyword}"` : ''}</p>
                  {c.error && <p className="text-xs text-red-600">{c.error}</p>}
                </div>
              ))}
            </section>
          )}
          <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 text-sm flex flex-col max-h-[70vh] lg:max-h-[calc(100vh-9rem)]">
            <h2 className="font-semibold text-gray-800 mb-2 shrink-0">Historial</h2>
            <ol className="space-y-2 overflow-y-auto min-h-0 flex-1 pr-1">
              {lead.events.map((e) => (
                <li key={e.id} className="border-l-2 border-gray-200 pl-2 wrap-break-word">
                  <p className="text-gray-800">{EVENT_LABEL[e.type] ?? e.type} <span className="text-gray-500">{describeEvent(e)}</span></p>
                  <p className="text-xs text-gray-400">{formatDateTime(e.createdAt)} · {e.actor?.startsWith('usuario:') ? 'usuario' : e.actor}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>

      {apptModal && advisors && (
        <AppointmentModal
          mode={apptModal}
          preset={
            apptModal.kind === 'create'
              ? {
                  target: {
                    kind: 'lead',
                    id: lead.id,
                    label: `Lead ${lead.refCode} – ${lead.displayName}`,
                    propertyId: lead.property?.id ?? null,
                    assignedUserId: lead.assignedUser?.id ?? null,
                  },
                  property: lead.property ? { id: lead.property.id, label: propertyLabel(lead.property) } : null,
                }
              : undefined
          }
          advisors={advisors}
          canEdit={apptModal.kind === 'create' ? canCreateAppointment : can('appointments', 'edit')}
          canDelete={can('appointments', 'delete')}
          onClose={closeAppt}
          onSaved={() => {
            setApptModal(null);
            load();
          }}
        />
      )}
    </div>
  );
}
