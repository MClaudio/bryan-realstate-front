import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BellRing, CalendarCheck, ChevronLeft, ChevronRight } from 'lucide-react';
import api, { humanizeAxiosError } from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { alertConfirm, alertError, toastError, toastSuccess } from '../../../utils/alerts';

type Status = 'AGENDADA' | 'CONFIRMADA' | 'REALIZADA' | 'CANCELADA' | 'NO_ASISTIO';

interface Appointment {
  id: string;
  startsAt: string;
  endsAt: string;
  status: Status;
  googleEventId: string | null;
  createdBy: string;
  notes: string | null;
  reminder24hAt: string | null;
  reminder2hAt: string | null;
  reminderError: string | null;
  confirmedAt: string | null;
  rescheduleRequestedAt: string | null;
  property: { id: string; code: string; address: string; city: { name: string } | null } | null;
  client: { id: string; firstName: string; lastName: string; phone: string } | null;
  lead: {
    id: string;
    refCode: string;
    firstName: string | null;
    lastName: string | null;
    identity: { kind: string; externalId: string; displayName: string | null };
    assignedUser: { id: string; firstName: string; lastName: string } | null;
  } | null;
}

const STATUS_LABEL: Record<Status, string> = {
  AGENDADA: 'Agendada',
  CONFIRMADA: 'Confirmada',
  REALIZADA: 'Realizada',
  CANCELADA: 'Cancelada',
  NO_ASISTIO: 'No asistió',
};
const STATUS_COLOR: Record<Status, string> = {
  AGENDADA: 'bg-amber-100 text-amber-800',
  CONFIRMADA: 'bg-blue-100 text-blue-800',
  REALIZADA: 'bg-green-100 text-green-800',
  CANCELADA: 'bg-gray-100 text-gray-500 line-through',
  NO_ASISTIO: 'bg-red-100 text-red-700',
};

const EC_OFFSET = 5 * 3600_000;
/** Lunes 00:00 (hora de Ecuador) de la semana de la fecha dada, en UTC. */
const weekStart = (d: Date) => {
  const local = new Date(d.getTime() - EC_OFFSET);
  const dow = local.getUTCDay() || 7;
  local.setUTCDate(local.getUTCDate() - (dow - 1));
  local.setUTCHours(0, 0, 0, 0);
  return new Date(local.getTime() + EC_OFFSET);
};
const ymdEc = (iso: string) => new Date(new Date(iso).getTime() - EC_OFFSET).toISOString().slice(0, 10);

const showError = (error: unknown) => {
  const { title, message } = humanizeAxiosError(error);
  toastError(message ? `${title}: ${message}` : title);
};

/** Citas de visita agendadas por el asistente o por el equipo (vista semanal). */
export default function AppointmentsPage() {
  const { can } = useAuth();
  const canEdit = can('appointments', 'edit');
  const [start, setStart] = useState(() => weekStart(new Date()));
  const [items, setItems] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [hideCancelled, setHideCancelled] = useState(true);

  const end = useMemo(() => new Date(start.getTime() + 7 * 86400_000 - 1), [start]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/appointments', { params: { from: start.toISOString(), to: end.toISOString() } });
      setItems(data);
    } catch (error) {
      showError(error);
    } finally {
      setLoading(false);
    }
  }, [start, end]);

  useEffect(() => {
    load();
  }, [load]);

  const setStatus = async (a: Appointment, status: Status) => {
    if (status === 'CANCELADA') {
      const { isConfirmed } = await alertConfirm('¿Cancelar la cita?', 'También se borra el evento de Google Calendar.');
      if (!isConfirmed) return;
    }
    try {
      const { data } = await api.patch(`/appointments/${a.id}`, { status });
      if (data.calendarWarning) alertError('Atención', data.calendarWarning);
      else toastSuccess(`Cita: ${STATUS_LABEL[status]}`);
      load();
    } catch (error) {
      showError(error);
    }
  };

  const days = Array.from({ length: 7 }, (_, i) => new Date(start.getTime() + i * 86400_000));
  const visible = items.filter((a) => !hideCancelled || a.status !== 'CANCELADA');

  const name = (a: Appointment) =>
    a.client ? `${a.client.firstName} ${a.client.lastName}`.trim()
      : a.lead ? [a.lead.firstName, a.lead.lastName].filter(Boolean).join(' ') || a.lead.identity.displayName || a.lead.identity.externalId
      : '—';

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2"><CalendarCheck size={24} /> Citas</h1>
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Semana anterior" onClick={() => setStart(new Date(start.getTime() - 7 * 86400_000))} className="p-2 border border-gray-300 rounded-lg hover:bg-gray-50"><ChevronLeft size={16} /></button>
          <button type="button" onClick={() => setStart(weekStart(new Date()))} className="px-3 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50">Esta semana</button>
          <button type="button" aria-label="Semana siguiente" onClick={() => setStart(new Date(start.getTime() + 7 * 86400_000))} className="p-2 border border-gray-300 rounded-lg hover:bg-gray-50"><ChevronRight size={16} /></button>
          <label className="flex items-center gap-2 text-sm text-gray-700 ml-2">
            <input type="checkbox" checked={hideCancelled} onChange={(e) => setHideCancelled(e.target.checked)} /> Ocultar canceladas
          </label>
        </div>
      </div>

      {loading && <p className="text-sm text-gray-500 mb-2">Cargando…</p>}
      <div className="grid grid-cols-1 md:grid-cols-7 gap-2">
        {days.map((d) => {
          const ymd = new Date(d.getTime() - EC_OFFSET).toISOString().slice(0, 10);
          const list = visible.filter((a) => ymdEc(a.startsAt) === ymd);
          const isToday = ymd === new Date(Date.now() - EC_OFFSET).toISOString().slice(0, 10);
          return (
            <div key={ymd} className={`bg-white rounded-xl border ${isToday ? 'border-blue-400' : 'border-gray-200'} min-h-[160px]`}>
              <div className={`px-3 py-2 border-b text-sm font-medium ${isToday ? 'text-blue-700' : 'text-gray-700'}`}>
                {new Date(`${ymd}T12:00:00Z`).toLocaleDateString('es-EC', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })}
              </div>
              <div className="p-2 space-y-2">
                {list.length === 0 && <p className="text-xs text-gray-400">—</p>}
                {list.map((a) => (
                  <div key={a.id} className="border border-gray-200 rounded-lg p-2 text-xs space-y-1">
                    <p className="font-semibold text-gray-800">
                      {new Date(a.startsAt).toLocaleTimeString('es-EC', { timeZone: 'America/Guayaquil', hour: '2-digit', minute: '2-digit' })}
                      {' · '}{a.property?.code ?? '—'}
                    </p>
                    <p className="text-gray-700">{name(a)}</p>
                    {a.lead && <Link to={`/admin/leads/${a.lead.id}`} className="text-blue-600 hover:underline">{a.lead.refCode}</Link>}
                    {a.lead?.assignedUser && <p className="text-gray-500">Asesor: {a.lead.assignedUser.firstName}</p>}
                    <span className={`inline-block px-1.5 py-0.5 rounded ${STATUS_COLOR[a.status]}`}>{STATUS_LABEL[a.status]}</span>
                    {a.confirmedAt && <p className="text-blue-700">✓ Confirmada por el cliente</p>}
                    {a.rescheduleRequestedAt && a.status !== 'CANCELADA' && (
                      <p className="text-amber-700 font-medium">Pide reprogramar</p>
                    )}
                    {(a.reminder24hAt || a.reminder2hAt) && (
                      <p className="text-gray-500" title="Recordatorios por WhatsApp">
                        <BellRing size={11} className="inline mr-1" />
                        {[a.reminder24hAt && '24 h', a.reminder2hAt && '2 h'].filter(Boolean).join(' · ')}
                      </p>
                    )}
                    {a.reminderError && <p className="text-red-600" title={a.reminderError}>Recordatorio no enviado</p>}
                    {canEdit && a.status !== 'CANCELADA' && (
                      <select className="w-full mt-1 p-1 border border-gray-300 rounded text-xs" value="" onChange={(e) => e.target.value && setStatus(a, e.target.value as Status)}>
                        <option value="">Cambiar estado…</option>
                        {(['CONFIRMADA', 'REALIZADA', 'NO_ASISTIO', 'CANCELADA'] as Status[]).filter((s) => s !== a.status).map((s) => (
                          <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                        ))}
                      </select>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
