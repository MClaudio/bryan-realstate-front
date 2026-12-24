import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import listPlugin from '@fullcalendar/list';
import interactionPlugin, { type DateClickArg } from '@fullcalendar/interaction';
import esLocale from '@fullcalendar/core/locales/es';
import type { DatesSetArg, EventClickArg, EventContentArg, EventInput } from '@fullcalendar/core';
import { CalendarCheck, Home, Plus, User, UserX } from 'lucide-react';
import './appointmentsCalendar.css';
import api, { humanizeAxiosError } from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { toastError } from '../../../utils/alerts';
import MyWorkSection from '../my-work/MyWorkSection';
import AppointmentModal from './AppointmentModal';
import {
  type Advisor,
  type Appointment,
  type AppointmentStatus,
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

const hhmm = (iso: string) => new Date(iso).toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit', hour12: false });

/** Texto completo de la cita para el tooltip (se ve aunque la tarjeta sea pequeña). */
const appointmentTooltip = (a: Appointment) =>
  [
    `${hhmm(a.startsAt)} – ${hhmm(a.endsAt)} · ${STATUS_LABEL[a.status]}`,
    `Cliente: ${appointmentClientName(a)}`,
    a.property ? `Propiedad: ${a.property.code}${a.property.city ? ` · ${a.property.city.name}` : ''}` : 'Propiedad: sin definir',
    a.property?.address ? `Dirección: ${a.property.address}` : null,
    `Agente: ${a.assignedUser ? personName(a.assignedUser) : 'sin asignar'}`,
    a.notes ? `Notas: ${a.notes}` : null,
  ]
    .filter(Boolean)
    .join('\n');

/** Contenido de la tarjeta de cita: hora y estado, cliente, propiedad y agente. */
function AppointmentEventContent({ arg }: { arg: EventContentArg }) {
  const a = arg.event.extendedProps.appointment as Appointment;
  const color = STATUS_EVENT_COLOR[a.status];
  const client = appointmentClientName(a);
  const agent = a.assignedUser ? personName(a.assignedUser) : null;
  const viewType = arg.view.type;

  if (viewType.startsWith('list')) {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm" title={appointmentTooltip(a)}>
        <span className="appt-client font-semibold text-gray-900">{client}</span>
        <span className="flex items-center gap-1 text-gray-600">
          <Home size={13} /> {a.property?.code ?? 'Sin propiedad'}
          {a.property?.city ? ` · ${a.property.city.name}` : ''}
        </span>
        <span className={`flex items-center gap-1 ${agent ? 'text-gray-600' : 'text-amber-700'}`}>
          {agent ? <User size={13} /> : <UserX size={13} />} {agent ?? 'Sin asignar'}
        </span>
        <span className="px-2 py-0.5 rounded-full text-xs font-medium" style={{ background: color.bg, color: color.text }}>
          {STATUS_LABEL[a.status]}
        </span>
      </div>
    );
  }

  if (viewType === 'dayGridMonth') {
    return (
      <div className="flex items-center gap-1 px-1 py-0.5 text-xs overflow-hidden whitespace-nowrap" title={appointmentTooltip(a)}>
        <span className="font-semibold shrink-0">{arg.timeText}</span>
        <span className="appt-client truncate">{client}</span>
      </div>
    );
  }

  // Día / Semana
  return (
    <div className="h-full overflow-hidden px-1.5 py-1 leading-tight text-[11px]" title={appointmentTooltip(a)}>
      <div className="flex items-center justify-between gap-1">
        <span className="font-semibold tabular-nums">{arg.timeText}</span>
        <span className="truncate text-[10px] font-medium uppercase tracking-wide opacity-80">{STATUS_LABEL[a.status]}</span>
      </div>
      <div className="appt-client mt-0.5 truncate text-xs font-semibold">{client}</div>
      <div className="mt-0.5 flex items-center gap-1 truncate opacity-90">
        <Home size={11} className="shrink-0" />
        <span className="truncate">{a.property?.code ?? 'Sin propiedad'}</span>
      </div>
      <div className={`flex items-center gap-1 truncate ${agent ? 'opacity-90' : 'font-semibold text-amber-700'}`}>
        {agent ? <User size={11} className="shrink-0" /> : <UserX size={11} className="shrink-0" />}
        <span className="truncate">{agent ?? 'Sin asignar'}</span>
      </div>
    </div>
  );
}

/**
 * Citas de visita en calendario (Lista, Día, Semana, Mes). Las agenda el asistente o el equipo; al hacer clic se
 * abre la vista previa, donde se asigna el agente que la atiende, se cambia el estado o se reprograma.
 * Las horas se muestran en la hora del navegador (el equipo trabaja en Ecuador).
 */
export default function AppointmentsPage() {
  const { can, user } = useAuth();
  const canEdit = can('appointments', 'edit');
  const [searchParams, setSearchParams] = useSearchParams();
  const [range, setRange] = useState<{ from: string; to: string } | null>(null);
  const [items, setItems] = useState<Appointment[]>([]);
  const [advisors, setAdvisors] = useState<Advisor[]>([]);
  // El agente vendedor abre Citas filtrado por sus propias citas (puede cambiar el filtro).
  const [agentFilter, setAgentFilter] = useState(() => (user?.type === 'SALES_AGENT' ? user.id : ''));
  const [hideCancelled, setHideCancelled] = useState(true);
  const [modal, setModal] = useState<ModalState>(null);
  // Al guardar desde el calendario, la lista de citas sin marcar se vuelve a pedir.
  const [savedCount, setSavedCount] = useState(0);
  // En celular la semana no se lee (7 columnas angostas): se abre en Lista. Se decide al entrar; luego el usuario
  // puede cambiar de vista con los botones.
  const [initialView] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches ? 'listWeek' : 'timeGridWeek',
  );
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
          return {
            id: a.id,
            start: a.startsAt,
            end: a.endsAt,
            title: `${appointmentClientName(a)} — ${a.property?.code ?? 'Visita'}`,
            backgroundColor: color.bg,
            borderColor: color.border,
            textColor: color.text,
            classNames: a.status === 'CANCELADA' ? ['appt-cancelled'] : [],
            extendedProps: { appointment: a },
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

      <MyWorkSection key={savedCount} onlyAppointments={{ agentFilter }} onChanged={load} />

      {unassigned > 0 && (
        <p className="mb-3 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          {unassigned === 1 ? 'Hay 1 visita sin agente asignado' : `Hay ${unassigned} visitas sin agente asignado`} en este rango.
          Ábrela para asignarla.
        </p>
      )}

      <div className="bg-white rounded-xl border border-gray-200 p-3 sm:p-4 shadow-sm appointments-calendar">
        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600">
          {(Object.keys(STATUS_LABEL) as AppointmentStatus[])
            .filter((s) => !hideCancelled || s !== 'CANCELADA')
            .map((s) => (
              <span key={s} className="flex items-center gap-1.5">
                <span
                  className="inline-block h-3 w-3 rounded-sm border-l-[3px]"
                  style={{ background: STATUS_EVENT_COLOR[s].bg, borderColor: STATUS_EVENT_COLOR[s].border }}
                />
                {STATUS_LABEL[s]}
              </span>
            ))}
        </div>
        <FullCalendar
          plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
          locale={esLocale}
          initialView={initialView}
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
          slotLabelFormat={{ hour: '2-digit', minute: '2-digit', hour12: false }}
          dayHeaderFormat={{ weekday: 'short', day: 'numeric', month: 'numeric', omitCommas: true }}
          views={{
            dayGridMonth: { eventDisplay: 'block', dayHeaderFormat: { weekday: 'short' } },
            listWeek: { dayHeaderFormat: { weekday: 'long', day: 'numeric', month: 'long' } },
          }}
          eventMinHeight={60}
          slotEventOverlap={false}
          eventContent={(arg) => <AppointmentEventContent arg={arg} />}
        />
      </div>

      {openModal && (
        <AppointmentModal
          mode={openModal}
          advisors={advisors}
          canEdit={canEdit}
          canDelete={can('appointments', 'delete')}
          onClose={closeModal}
          onSaved={() => {
            closeModal();
            load();
            setSavedCount((n) => n + 1);
          }}
        />
      )}
    </div>
  );
}
