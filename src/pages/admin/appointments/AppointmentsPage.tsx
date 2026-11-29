import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import listPlugin from '@fullcalendar/list';
import interactionPlugin, { type DateClickArg } from '@fullcalendar/interaction';
import esLocale from '@fullcalendar/core/locales/es';
import type { DatesSetArg, EventClickArg, EventInput } from '@fullcalendar/core';
import { CalendarCheck, Plus } from 'lucide-react';
import api, { humanizeAxiosError } from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { toastError } from '../../../utils/alerts';
import AppointmentModal from './AppointmentModal';
import {
  type Advisor,
  type Appointment,
  STATUS_EVENT_COLOR,
  STATUS_LABEL,
  appointmentClientName,
  personName,
} from './appointmentTypes';

const showError = (error: unknown) => {
  const { title, message } = humanizeAxiosError(error);
  toastError(message ? `${title}: ${message}` : title);
};

type ModalState = { kind: 'view'; id: string } | { kind: 'create'; start?: Date } | null;

/**
 * Citas de visita en calendario (Lista, Día, Semana, Mes). Las agenda el asistente o el equipo; al hacer clic se
 * abre la vista previa, donde se asigna el agente que la atiende, se cambia el estado o se reprograma.
 * Las horas se muestran en la hora del navegador (el equipo trabaja en Ecuador).
 */
export default function AppointmentsPage() {
  const { can } = useAuth();
  const canEdit = can('appointments', 'edit');
  const [searchParams, setSearchParams] = useSearchParams();
  const [range, setRange] = useState<{ from: string; to: string } | null>(null);
  const [items, setItems] = useState<Appointment[]>([]);
  const [advisors, setAdvisors] = useState<Advisor[]>([]);
  const [agentFilter, setAgentFilter] = useState('');
  const [hideCancelled, setHideCancelled] = useState(true);
  const [modal, setModal] = useState<ModalState>(null);
  const loadSeq = useRef(0);

  useEffect(() => {
    api
      .get<Advisor[]>('/users/advisors', { _silent: true } as never)
      .then(({ data }) => setAdvisors(data))
      .catch(() => setAdvisors([]));
  }, []);

  // Desde una notificación: /admin/citas?cita=<id> abre esa cita.
  const citaParam = searchParams.get('cita');
  const openModal = useMemo<ModalState>(() => modal ?? (citaParam ? { kind: 'view', id: citaParam } : null), [modal, citaParam]);

  const load = useCallback(async () => {
    if (!range) return;
    const seq = ++loadSeq.current;
    try {
      const { data } = await api.get<Appointment[]>('/appointments', {
        params: { ...range, ...(agentFilter ? { assignedUserId: agentFilter } : {}) },
      });
      if (seq === loadSeq.current) setItems(data);
    } catch (error) {
      showError(error);
    }
  }, [range, agentFilter]);

  useEffect(() => {
    const t = setTimeout(load, 150);
    return () => clearTimeout(t);
  }, [load]);

  const events = useMemo<EventInput[]>(
    () =>
      items
        .filter((a) => !hideCancelled || a.status !== 'CANCELADA')
        .map((a) => {
          const color = STATUS_EVENT_COLOR[a.status];
          const agent = a.assignedUser ? ` · ${a.assignedUser.firstName}` : ' · sin asignar';
          return {
            id: a.id,
            start: a.startsAt,
            end: a.endsAt,
            title: `${a.property?.code ?? 'Visita'} — ${appointmentClientName(a)}${agent}`,
            backgroundColor: color.bg,
            borderColor: color.border,
            textColor: color.text,
            classNames: a.status === 'CANCELADA' ? ['line-through', 'opacity-70'] : [],
            extendedProps: { status: STATUS_LABEL[a.status] },
          };
        }),
    [items, hideCancelled],
  );

  const onDatesSet = (arg: DatesSetArg) => {
    const next = { from: arg.start.toISOString(), to: arg.end.toISOString() };
    setRange((prev) => (prev && prev.from === next.from && prev.to === next.to ? prev : next));
  };

  const closeModal = useCallback(() => {
    setModal(null);
    if (searchParams.has('cita')) {
      searchParams.delete('cita');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const unassigned = items.filter((a) => !a.assignedUserId && (a.status === 'AGENDADA' || a.status === 'CONFIRMADA')).length;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
          <CalendarCheck size={24} /> Citas
        </h1>
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filtrar por agente"
            className="p-2 border border-gray-300 rounded-lg text-sm"
            value={agentFilter}
            onChange={(e) => setAgentFilter(e.target.value)}
          >
            <option value="">Todos los agentes</option>
            <option value="none">Sin asignar</option>
            {advisors.map((a) => (
              <option key={a.id} value={a.id}>{personName(a)}</option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={hideCancelled} onChange={(e) => setHideCancelled(e.target.checked)} /> Ocultar canceladas
          </label>
          {canEdit && (
            <button
              type="button"
              onClick={() => setModal({ kind: 'create' })}
              className="px-3 py-2 rounded-lg bg-blue-600 text-white text-sm hover:bg-blue-700 flex items-center gap-1"
            >
              <Plus size={16} /> Nueva cita
            </button>
          )}
        </div>
      </div>

      {unassigned > 0 && (
        <p className="mb-3 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          {unassigned === 1 ? 'Hay 1 visita sin agente asignado' : `Hay ${unassigned} visitas sin agente asignado`} en este rango.
          Ábrela para asignarla.
        </p>
      )}

      <div className="bg-white rounded-xl border border-gray-200 p-3 appointments-calendar">
        <FullCalendar
          plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
          locale={esLocale}
          initialView="timeGridWeek"
          headerToolbar={{ left: 'prev,next today', center: 'title', right: 'listWeek,timeGridDay,timeGridWeek,dayGridMonth' }}
          buttonText={{ today: 'Hoy', list: 'Lista', day: 'Día', week: 'Semana', month: 'Mes' }}
          height="auto"
          nowIndicator
          slotMinTime="07:00:00"
          slotMaxTime="21:00:00"
          allDaySlot={false}
          dayMaxEvents={4}
          noEventsText="No hay citas en este rango."
          events={events}
          datesSet={onDatesSet}
          eventClick={(arg: EventClickArg) => setModal({ kind: 'view', id: arg.event.id })}
          dateClick={canEdit ? (arg: DateClickArg) => setModal({ kind: 'create', start: arg.date }) : undefined}
          eventTimeFormat={{ hour: '2-digit', minute: '2-digit', hour12: false }}
        />
      </div>

      {openModal && (
        <AppointmentModal
          mode={openModal}
          advisors={advisors}
          canEdit={canEdit}
          onClose={closeModal}
          onSaved={() => {
            closeModal();
            load();
          }}
        />
      )}
    </div>
  );
}
