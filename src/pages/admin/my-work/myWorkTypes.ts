import type { LeadStage } from '../../../utils/leadLabels';
import type { PersonRef } from '../appointments/appointmentTypes';

/** Avisos de "Te toca a ti" (reglas en backend/src/leads/my-work.rules.ts). */
export type TaskKind = 'LLAMAR' | 'RESPONDER' | 'CITA' | 'DECISION' | 'NEGOCIACION' | 'SIN_CITA';

export interface WorkItem {
  key: string;
  since: string;
  leadId: string | null;
  refCode: string | null;
  stage: LeadStage | null;
  name: string;
  property: { id: string; code: string; address?: string } | null;
  advisor: PersonRef | null;
  appointment: { id: string; startsAt: string; endsAt: string; assignedUserId: string | null } | null;
  /** Hora en que se le dijo al cliente que le llaman (solo en LLAMAR). */
  callAt: string | null;
  message: string | null;
  chatwootUrl: string | null;
  process: { progress: number; missing: string | null } | null;
}
export type WorkTask = WorkItem & { kind: TaskKind };

export interface MyWork {
  /** own: lo asignado al usuario. team: ADMIN, todo el equipo. */
  scope: 'own' | 'team';
  tasks: WorkTask[];
  today: WorkItem[];
  stageCounts: Partial<Record<LeadStage, number>>;
  negotiations: WorkItem[];
}

/** Lo que necesita el cuadro "¿Cómo fue?" / "¿Qué tal va?". */
export type OutcomeTarget = Pick<WorkItem, 'leadId' | 'stage' | 'name' | 'appointment' | 'property' | 'process'> & {
  kind: 'CITA' | 'DECISION' | 'NEGOCIACION';
};

export const processPath = (propertyId: string) => `/admin/procesos/${propertyId}`;
