export type AppointmentStatus = 'AGENDADA' | 'CONFIRMADA' | 'REALIZADA' | 'CANCELADA' | 'NO_ASISTIO';

export interface PersonRef {
  id: string;
  firstName: string;
  lastName: string;
}

export interface Appointment {
  id: string;
  startsAt: string;
  endsAt: string;
  status: AppointmentStatus;
  googleEventId: string | null;
  googleSyncPending: boolean;
  googleSyncError: string | null;
  createdBy: string;
  notes: string | null;
  reminderAt: string | null;
  reminderVia: 'ADMIN' | 'EMPRESA' | 'ASESOR' | null;
  reminderError: string | null;
  confirmedAt: string | null;
  rescheduleRequestedAt: string | null;
  assignedUserId: string | null;
  assignedNoticeAt: string | null;
  advisorReminderAt: string | null;
  advisorNoticeError: string | null;
  assignedUser: (PersonRef & { phone: string | null }) | null;
  property: {
    id: string;
    code: string;
    address: string;
    locationUrl: string | null;
    propertyType: string;
    city: { name: string } | null;
  } | null;
  client: (PersonRef & { phone: string }) | null;
  lead: {
    id: string;
    refCode: string;
    firstName: string | null;
    lastName: string | null;
    phone: string | null;
    stage: string;
    identity: { kind: string; externalId: string; displayName: string | null };
    client: { phone: string } | null;
    assignedUser: PersonRef | null;
  } | null;
}

/** Usuario que puede atender una cita (GET /users/advisors). */
export interface Advisor extends PersonRef {
  hasWhatsapp: boolean;
}

export const STATUS_LABEL: Record<AppointmentStatus, string> = {
  AGENDADA: 'Agendada',
  CONFIRMADA: 'Confirmada',
  REALIZADA: 'Realizada',
  CANCELADA: 'Cancelada',
  NO_ASISTIO: 'No asistió',
};

export const STATUS_BADGE: Record<AppointmentStatus, string> = {
  AGENDADA: 'bg-amber-100 text-amber-800',
  CONFIRMADA: 'bg-blue-100 text-blue-800',
  REALIZADA: 'bg-green-100 text-green-800',
  CANCELADA: 'bg-gray-100 text-gray-500 line-through',
  NO_ASISTIO: 'bg-red-100 text-red-700',
};

/** Colores del calendario (mismos tonos que las etiquetas). */
export const STATUS_EVENT_COLOR: Record<AppointmentStatus, { bg: string; border: string; text: string }> = {
  AGENDADA: { bg: '#fef3c7', border: '#f59e0b', text: '#92400e' },
  CONFIRMADA: { bg: '#dbeafe', border: '#3b82f6', text: '#1e40af' },
  REALIZADA: { bg: '#dcfce7', border: '#22c55e', text: '#166534' },
  CANCELADA: { bg: '#f3f4f6', border: '#9ca3af', text: '#6b7280' },
  NO_ASISTIO: { bg: '#fee2e2', border: '#ef4444', text: '#b91c1c' },
};

export const EC_TZ = 'America/Guayaquil';

/** Nombre de quien va a la visita. */
export const appointmentClientName = (a: Appointment): string =>
  a.client
    ? `${a.client.firstName} ${a.client.lastName}`.trim()
    : a.lead
      ? [a.lead.firstName, a.lead.lastName].filter(Boolean).join(' ') || a.lead.identity.displayName || a.lead.refCode
      : 'Sin cliente';

/** WhatsApp del cliente (chat de WhatsApp, su ficha de cliente o el que dio por Messenger/Instagram). */
export const appointmentClientPhone = (a: Appointment): string | null =>
  a.client?.phone ??
  (a.lead?.identity.kind === 'PHONE' ? a.lead.identity.externalId : null) ??
  a.lead?.client?.phone ??
  a.lead?.phone ??
  null;

export const personName = (p: PersonRef | null | undefined) => (p ? `${p.firstName} ${p.lastName}`.trim() : '');

/** "2026-12-01" y "09:00" en hora de Ecuador a partir de un instante. */
export const toEcParts = (d: Date): { date: string; time: string } => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: EC_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` };
};

/** Fecha y hora de Ecuador (UTC-5, sin horario de verano) → ISO. */
export const fromEcParts = (date: string, time: string): string => new Date(`${date}T${time}:00-05:00`).toISOString();

export const formatEc = (iso: string, opts: Intl.DateTimeFormatOptions = {}) =>
  new Date(iso).toLocaleString('es-EC', { timeZone: EC_TZ, weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', ...opts });
