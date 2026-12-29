import { timeAgo } from '../../../utils/leadLabels';
import { formatEc } from '../appointments/appointmentTypes';
import type { WorkTask } from './myWorkTypes';

const button = 'inline-flex items-center justify-center px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap';
export const primaryButton = `${button} bg-blue-600 text-white hover:bg-blue-700`;
export const secondaryButton = `${button} border border-gray-300 text-gray-700 hover:bg-gray-50`;

/** Qué le falta al asesor, en una línea. */
export const taskText = (t: WorkTask): string => {
  switch (t.kind) {
    case 'LLAMAR': {
      const at = t.callAt ?? t.since;
      return `Quedamos en llamarle ${formatEc(at, { month: 'short' })}${new Date(at) < new Date() ? ' (atrasada)' : ''}${t.message ? `: «${t.message}»` : ''}`;
    }
    case 'RESPONDER':
      return `Espera respuesta desde ${timeAgo(t.since)}${t.message ? `: «${t.message}»` : ''}`;
    case 'CITA':
      return `¿Cómo fue la cita? ${formatEc(t.appointment!.startsAt, { month: 'short' })}`;
    case 'DECISION':
      return '¿Qué decidió después de la visita?';
    case 'NEGOCIACION':
      if (!t.process) return '¿Qué tal la negociación? Falta elegir la propiedad';
      return t.process.missing
        ? `¿Qué tal la negociación? ${t.process.progress} % · falta ${t.process.missing}`
        : 'Proceso completo: ¿ya se cerró?';
    case 'SIN_CITA':
      return t.stage === 'CITA_AGENDADA'
        ? 'Se quedó sin cita: propón otro día'
        : `Interesado, pero sin cita · último mensaje ${timeAgo(t.since)}`;
  }
};
