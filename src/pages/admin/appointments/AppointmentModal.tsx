import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BellRing, CalendarClock, CloudOff, ExternalLink, MapPin, Search, Trash2, User, X } from 'lucide-react';
import api, { humanizeAxiosError, safeHttpUrl } from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import type { LeadStage } from '../../../utils/leadLabels';
import { alertConfirm, alertError, toastError, toastSuccess } from '../../../utils/alerts';
import {
  type Advisor,
  type Appointment,
  type AppointmentStatus,
  STATUS_BADGE,
  STATUS_LABEL,
  appointmentClientName,
  appointmentClientPhone,
  formatEc,
  fromEcParts,
  personName,
  toEcParts,
} from './appointmentTypes';
import { withClashConfirm } from './clashConfirm';
import OutcomeModal from '../my-work/OutcomeModal';

interface SearchResult {
  leads: { id: string; refCode: string; firstName: string | null; lastName: string | null; stage: string; propertyId: string | null; assignedUserId: string | null }[];
  clients: { id: string; firstName: string; lastName: string; phone: string }[];
  properties: { id: string; code: string; address: string; propertyType: string; city: { name: string } | null }[];
}

export type Target = { kind: 'lead' | 'client'; id: string; label: string; propertyId?: string | null; assignedUserId?: string | null };

interface Props {
  /** Ver o editar una cita existente, o crear una nueva. */
  mode: { kind: 'view'; id: string } | { kind: 'create'; start?: Date };
  /** Al crear desde un lead: ya viene elegido el lead, su propiedad de interés y su asesor. */
  preset?: { target: Target; property?: { id: string; label: string } | null };
  advisors: Advisor[];
  canEdit: boolean;
  /** Permiso Citas → eliminar: muestra el botón para borrar la cita. */
  canDelete: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const input = 'w-full p-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-50';
const label = 'block text-xs font-medium text-gray-600 mb-1';

const showError = (error: unknown) => {
  const { title, message } = humanizeAxiosError(error);
  toastError(message ? `${title}: ${message}` : title);
};

/** Modal de cita: vista previa, agente asignado, estado, notas y reprogramación; o formulario de nueva cita. */
export default function AppointmentModal({ mode, preset, advisors, canEdit, canDelete, onClose, onSaved }: Props) {
  const creating = mode.kind === 'create';
  const [appt, setAppt] = useState<Appointment | null>(null);
  const [loading, setLoading] = useState(!creating);
  const [saving, setSaving] = useState(false);
  const [askOutcome, setAskOutcome] = useState(false);

  // Campos editables
  const initial = useMemo(() => {
    if (mode.kind === 'create') {
      const base = mode.start ?? new Date(Math.ceil(Date.now() / 3600_000) * 3600_000);
      return { ...toEcParts(base), durationMin: 40 };
    }
    return { date: '', time: '', durationMin: 40 };
  }, [mode]);
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time);
  const [durationMin, setDurationMin] = useState(initial.durationMin);
  // El agente vendedor no elige el agente: sus citas nuevas son suyas y en las existentes no lo cambia.
  const { user } = useAuth();
  const lockAgent = user?.type === 'SALES_AGENT';
  const [assignedUserId, setAssignedUserId] = useState(
    creating ? (lockAgent && user ? user.id : (preset?.target.assignedUserId ?? '')) : '',
  );
  const [status, setStatus] = useState<AppointmentStatus>('AGENDADA');
  const [notes, setNotes] = useState('');

  // Solo al crear
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult | null>(null);
  const [target, setTarget] = useState<Target | null>(creating ? (preset?.target ?? null) : null);
  const [property, setProperty] = useState<{ id: string; label: string } | null>(creating ? (preset?.property ?? null) : null);

  useEffect(() => {
    if (mode.kind !== 'view') return;
    let cancelled = false;
    setLoading(true);
    api
      .get<Appointment>(`/appointments/${mode.id}`)
      .then(({ data }) => {
        if (cancelled) return;
        setAppt(data);
        const parts = toEcParts(new Date(data.startsAt));
        setDate(parts.date);
        setTime(parts.time);
        setDurationMin(Math.round((new Date(data.endsAt).getTime() - new Date(data.startsAt).getTime()) / 60_000));
        setAssignedUserId(data.assignedUserId ?? '');
        setStatus(data.status);
        setNotes(data.notes ?? '');
      })
      .catch((error) => {
        showError(error);
        onClose();
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [mode, onClose]);

  // Buscador (leads, clientes, propiedades)
  useEffect(() => {
    if (!creating || query.trim().length < 2) {
      setResults(null);
      return;
    }
    const t = setTimeout(() => {
      api
        .get<SearchResult>('/appointments/search', { params: { q: query.trim() } })
        .then(({ data }) => setResults(data))
        .catch(() => setResults(null));
    }, 300);
    return () => clearTimeout(t);
  }, [query, creating]);

  const selectedAdvisor = advisors.find((a) => a.id === assignedUserId) ?? null;

  const save = async () => {
    if (!date || !time) {
      alertError('Falta la fecha', 'Indica el día y la hora de la visita.');
      return;
    }
    setSaving(true);
    try {
      const startsAt = fromEcParts(date, time);
      if (creating) {
        const result = await withClashConfirm((force) =>
          api.post('/appointments', {
            startsAt,
            durationMin,
            leadId: target?.kind === 'lead' ? target.id : null,
            clientId: target?.kind === 'client' ? target.id : null,
            propertyId: property?.id ?? null,
            assignedUserId: assignedUserId || null,
            notes: notes.trim() || null,
            force,
          }),
        );
        if (!result) return;
        if (result.data?.warning) alertError('Atención', result.data.warning);
        else toastSuccess('Cita creada');
      } else if (appt) {
        if (status === 'CANCELADA' && appt.status !== 'CANCELADA') {
          const { isConfirmed } = await alertConfirm('¿Cancelar la cita?', 'También se borra el evento de Google Calendar.');
          if (!isConfirmed) return;
        }
        const moved = startsAt !== new Date(appt.startsAt).toISOString() ||
          durationMin !== Math.round((new Date(appt.endsAt).getTime() - new Date(appt.startsAt).getTime()) / 60_000);
        const body: Record<string, unknown> = {
          ...(moved ? { startsAt, durationMin } : {}),
          ...((assignedUserId || null) !== appt.assignedUserId ? { assignedUserId: assignedUserId || null } : {}),
          ...(status !== appt.status ? { status } : {}),
          ...((notes.trim() || null) !== (appt.notes ?? null) ? { notes: notes.trim() || null } : {}),
        };
        if (!Object.keys(body).length) {
          onClose();
          return;
        }
        const result = await withClashConfirm((force) => api.patch(`/appointments/${appt.id}`, { ...body, ...(force ? { force } : {}) }));
        if (!result) return;
        if (result.data?.calendarWarning) alertError('Atención', result.data.calendarWarning);
        else if (result.data?.warning) alertError('Atención', result.data.warning);
        else toastSuccess('Cita actualizada');
      }
      onSaved();
    } catch (error) {
      showError(error);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!appt) return;
    const { isConfirmed } = await alertConfirm(
      '¿Eliminar la cita?',
      `Se borra de la plataforma${appt.googleEventId && appt.status !== 'CANCELADA' ? ' y de Google Calendar' : ''}. No se puede deshacer. Si solo no se hará, mejor cámbiala a "Cancelada".`,
    );
    if (!isConfirmed) return;
    setSaving(true);
    try {
      const { data } = await api.delete<{ ok: boolean; calendarWarning: string | null }>(`/appointments/${appt.id}`);
      if (data?.calendarWarning) alertError('Atención', data.calendarWarning);
      else toastSuccess('Cita eliminada');
      onSaved();
    } catch (error) {
      showError(error);
    } finally {
      setSaving(false);
    }
  };

  // Ya pasó y nadie la ha marcado: se puede responder "¿Cómo fue?" sin tocar el formulario.
  const [openedAt] = useState(() => Date.now());
  const unmarked =
    !!appt && canEdit && (appt.status === 'AGENDADA' || appt.status === 'CONFIRMADA') && new Date(appt.endsAt).getTime() <= openedAt;

  if (askOutcome && appt) {
    return (
      <OutcomeModal
        target={{
          kind: 'CITA',
          name: appointmentClientName(appt),
          leadId: appt.lead?.id ?? null,
          stage: (appt.lead?.stage as LeadStage | undefined) ?? null,
          appointment: appt,
          property: appt.property,
          process: null,
        }}
        onClose={() => setAskOutcome(false)}
        onSaved={onSaved}
      />
    );
  }

  const editable = canEdit && (creating || (appt && appt.status !== 'CANCELADA'));

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-3 border-b">
          <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
            <CalendarClock size={20} /> {creating ? 'Nueva cita' : 'Cita de visita'}
          </h2>
          <button type="button" aria-label="Cerrar" onClick={onClose} className="p-1 rounded hover:bg-gray-100">
            <X size={18} />
          </button>
        </div>

        {loading ? (
          <p className="p-5 text-sm text-gray-500">Cargando…</p>
        ) : (
          <div className="p-5 space-y-5">
            {unmarked && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-900">
                Esta cita ya pasó y sigue sin marcar.
                <button type="button" onClick={() => setAskOutcome(true)} className="px-3 py-2 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700">
                  ¿Cómo fue?
                </button>
              </div>
            )}
            {/* Vista previa */}
            {appt && (
              <section className="space-y-2 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`px-2 py-0.5 rounded text-xs ${STATUS_BADGE[appt.status]}`}>{STATUS_LABEL[appt.status]}</span>
                  <span className="font-medium text-gray-800 capitalize">{formatEc(appt.startsAt)}</span>
                  <span className="text-gray-500">· {Math.round((new Date(appt.endsAt).getTime() - new Date(appt.startsAt).getTime()) / 60_000)} min</span>
                  <span className="text-xs text-gray-500">· {appt.createdBy === 'bot' ? 'Agendada por el asistente' : 'Agendada por el equipo'}</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="border rounded-lg p-3">
                    <p className="text-xs text-gray-500 mb-1">Propiedad</p>
                    {appt.property ? (
                      <>
                        <p className="font-medium">{appt.property.code} · {appt.property.city?.name ?? ''}</p>
                        <p className="text-gray-600">{appt.property.address}</p>
                        {appt.property.locationUrl && (
                          <a href={safeHttpUrl(appt.property.locationUrl)} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline inline-flex items-center gap-1">
                            <MapPin size={13} /> Ver en Maps
                          </a>
                        )}
                      </>
                    ) : (
                      <p className="text-gray-500">Por confirmar</p>
                    )}
                  </div>
                  <div className="border rounded-lg p-3">
                    <p className="text-xs text-gray-500 mb-1">Cliente</p>
                    <p className="font-medium">{appointmentClientName(appt)}</p>
                    {appointmentClientPhone(appt) && <p className="text-gray-600">{appointmentClientPhone(appt)}</p>}
                    {appt.lead && (
                      <Link to={`/admin/leads/${appt.lead.id}`} className="text-blue-600 hover:underline inline-flex items-center gap-1">
                        <ExternalLink size={13} /> Lead {appt.lead.refCode}
                      </Link>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-600">
                  {appt.confirmedAt && <span className="text-blue-700">✓ Confirmada por el cliente</span>}
                  {appt.rescheduleRequestedAt && appt.status !== 'CANCELADA' && <span className="text-amber-700 font-medium">El cliente pide reprogramar</span>}
                  {appt.reminderAt && (
                    <span title="Recordatorio al cliente por WhatsApp">
                      <BellRing size={11} className="inline mr-1" />
                      Cliente: recordatorio enviado {new Date(appt.reminderAt).toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' })}
                      {appt.reminderVia ? ` por ${{ ASESOR: 'WhatsApp de ventas', EMPRESA: 'WhatsApp API', ADMIN: 'Polo' }[appt.reminderVia]}` : ''}
                    </span>
                  )}
                  {appt.reminderError && <span className="text-red-600" title={appt.reminderError}>Recordatorio al cliente no enviado</span>}
                  {appt.assignedUserId && (
                    <span title="Avisos al agente por WhatsApp (línea ADMIN)">
                      <User size={11} className="inline mr-1" />
                      Agente: {appt.assignedNoticeAt ? 'aviso enviado' : 'aviso pendiente'}
                      {appt.advisorReminderAt ? ' · recordatorio 40 min enviado' : ''}
                    </span>
                  )}
                  {appt.advisorNoticeError && <span className="text-red-600" title={appt.advisorNoticeError}>Aviso al agente: {appt.advisorNoticeError}</span>}
                  {appt.googleSyncPending ? (
                    <span className="text-amber-700" title={appt.googleSyncError ?? ''}>
                      <CloudOff size={11} className="inline mr-1" /> Google Calendar pendiente{appt.googleSyncError ? ` (${appt.googleSyncError})` : ''}
                    </span>
                  ) : appt.googleEventId ? (
                    <span className="text-green-700">✓ En Google Calendar</span>
                  ) : null}
                </div>
              </section>
            )}

            {/* Para quién (solo al crear) */}
            {creating && (
              <section className="space-y-2">
                <label className={label} htmlFor="appt-search">Cliente o lead, y propiedad</label>
                <div className="relative">
                  <Search size={15} className="absolute left-2.5 top-2.5 text-gray-400" />
                  <input id="appt-search" className={`${input} pl-8`} placeholder="Busca por nombre, teléfono, código del lead o de la propiedad…" value={query} onChange={(e) => setQuery(e.target.value)} />
                </div>
                {results && (
                  <div className="border rounded-lg divide-y max-h-48 overflow-y-auto text-sm">
                    {results.leads.map((l) => (
                      <button key={`l-${l.id}`} type="button" className="w-full text-left px-3 py-1.5 hover:bg-blue-50"
                        onClick={() => {
                          setTarget({ kind: 'lead', id: l.id, label: `Lead ${l.refCode} – ${[l.firstName, l.lastName].filter(Boolean).join(' ') || 'sin nombre'}`, propertyId: l.propertyId, assignedUserId: l.assignedUserId });
                          if (!lockAgent && !assignedUserId && l.assignedUserId) setAssignedUserId(l.assignedUserId);
                          setQuery('');
                        }}>
                        <span className="text-xs text-gray-500 mr-2">Lead</span>{l.refCode} · {[l.firstName, l.lastName].filter(Boolean).join(' ') || 'sin nombre'}
                      </button>
                    ))}
                    {results.clients.map((c) => (
                      <button key={`c-${c.id}`} type="button" className="w-full text-left px-3 py-1.5 hover:bg-blue-50"
                        onClick={() => { setTarget({ kind: 'client', id: c.id, label: `${c.firstName} ${c.lastName}`.trim() }); setQuery(''); }}>
                        <span className="text-xs text-gray-500 mr-2">Cliente</span>{c.firstName} {c.lastName} · {c.phone}
                      </button>
                    ))}
                    {results.properties.map((p) => (
                      <button key={`p-${p.id}`} type="button" className="w-full text-left px-3 py-1.5 hover:bg-blue-50"
                        onClick={() => { setProperty({ id: p.id, label: `${p.code} · ${p.city?.name ?? ''} · ${p.address}` }); setQuery(''); }}>
                        <span className="text-xs text-gray-500 mr-2">Propiedad</span>{p.code} · {p.city?.name ?? ''} · {p.address}
                      </button>
                    ))}
                    {!results.leads.length && !results.clients.length && !results.properties.length && (
                      <p className="px-3 py-2 text-gray-500">Sin resultados.</p>
                    )}
                  </div>
                )}
                <div className="flex flex-wrap gap-2 text-xs">
                  {target && (
                    <span className="bg-blue-50 text-blue-800 px-2 py-1 rounded inline-flex items-center gap-1">
                      {target.label}
                      <button type="button" aria-label="Quitar" onClick={() => setTarget(null)}><X size={12} /></button>
                    </span>
                  )}
                  {property && (
                    <span className="bg-green-50 text-green-800 px-2 py-1 rounded inline-flex items-center gap-1">
                      {property.label}
                      <button type="button" aria-label="Quitar" onClick={() => setProperty(null)}><X size={12} /></button>
                    </span>
                  )}
                  {target?.kind === 'lead' && target.propertyId && !property && (
                    <span className="text-gray-500 py-1">Sin propiedad elegida: se usa la propiedad de interés del lead.</span>
                  )}
                </div>
              </section>
            )}

            {/* Edición */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className={label} htmlFor="appt-date">Día</label>
                <input id="appt-date" type="date" className={input} value={date} disabled={!editable} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div>
                <label className={label} htmlFor="appt-time">Hora (Ecuador)</label>
                <input id="appt-time" type="time" step={900} className={input} value={time} disabled={!editable} onChange={(e) => setTime(e.target.value)} />
              </div>
              <div>
                <label className={label} htmlFor="appt-duration">Duración (min)</label>
                <input id="appt-duration" type="number" min={10} max={600} step={5} className={input} value={durationMin} disabled={!editable} onChange={(e) => setDurationMin(Number(e.target.value) || 40)} />
              </div>
              <div className="md:col-span-2">
                <label className={label} htmlFor="appt-agent">Agente que atiende</label>
                <select id="appt-agent" className={input} value={assignedUserId} disabled={!editable || lockAgent} onChange={(e) => setAssignedUserId(e.target.value)}>
                  <option value="">Sin asignar</option>
                  {advisors.map((a) => (
                    <option key={a.id} value={a.id}>
                      {personName(a)}{a.hasWhatsapp ? '' : ' (sin WhatsApp)'}
                    </option>
                  ))}
                </select>
                {lockAgent && <p className="text-[11px] text-gray-500 mt-0.5">Como agente vendedor no puedes cambiar el agente que atiende.</p>}
                {selectedAdvisor && !selectedAdvisor.hasWhatsapp && (
                  <p className="text-[11px] text-amber-700 mt-0.5">No tiene WhatsApp en su perfil: recibirá el aviso solo en la plataforma.</p>
                )}
                {selectedAdvisor?.hasWhatsapp && (!appt || appt.assignedUserId !== selectedAdvisor.id) && (
                  <p className="text-[11px] text-gray-500 mt-0.5">Le llegará el aviso por WhatsApp (línea ADMIN) y un recordatorio 40 min antes.</p>
                )}
              </div>
              {!creating && (
                <div>
                  <label className={label} htmlFor="appt-status">Estado</label>
                  <select id="appt-status" className={input} value={status} disabled={!canEdit || appt?.status === 'CANCELADA'} onChange={(e) => setStatus(e.target.value as AppointmentStatus)}>
                    {(Object.keys(STATUS_LABEL) as AppointmentStatus[]).map((s) => (
                      <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="md:col-span-3">
                <label className={label} htmlFor="appt-notes">Notas</label>
                <textarea id="appt-notes" rows={3} maxLength={1000} className={input} value={notes} disabled={!canEdit} onChange={(e) => setNotes(e.target.value)} />
              </div>
            </section>

            <div className="flex items-center justify-end gap-2 pt-1">
              {!creating && appt && canDelete && (
                <button
                  type="button"
                  onClick={remove}
                  disabled={saving}
                  className="mr-auto px-4 py-2 rounded-lg border border-red-300 text-red-600 text-sm hover:bg-red-50 disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Trash2 size={15} /> Eliminar
                </button>
              )}
              <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-gray-300 text-sm hover:bg-gray-50">
                {canEdit ? 'Cancelar' : 'Cerrar'}
              </button>
              {canEdit && (
                <button type="button" onClick={save} disabled={saving} className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm hover:bg-blue-700 disabled:opacity-50">
                  {saving ? 'Guardando…' : creating ? 'Crear cita' : 'Guardar'}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
