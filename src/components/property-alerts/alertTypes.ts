/** Tipos y etiquetas de los avisos de nuevas propiedades a interesados (fase 7). */

export type MatchLevel = 'ALTO' | 'MEDIO' | 'BAJO';
export type AlertStatus =
  | 'SCHEDULED'
  | 'QUEUED'
  | 'SENT'
  | 'DELIVERED'
  | 'READ'
  | 'FAILED'
  | 'SKIPPED'
  | 'CANCELLED'
  | 'REPLIED'
  | 'DECLINED';

export interface AlertCandidate {
  clientId: string;
  name: string;
  phoneMasked: string | null;
  level: MatchLevel;
  score: number;
  explanation: string;
  preference: 'DEFAULT' | 'REQUESTED' | 'OPTED_OUT';
  excludedReason: string | null;
  restrictedUntil: string | null;
}

export interface AlertBatchSummary {
  id: string;
  trigger: 'AUTO_PUBLISH' | 'MANUAL';
  createdAt: string;
  total: number;
  sent: number;
  failed: number;
  skipped: number;
  scheduledFor: string | null;
  cancelledAt: string | null;
  finishedAt: string | null;
  aiGenerated: boolean;
  editedById: string | null;
  sentBy: { firstName: string; lastName: string } | null;
}

export interface AlertPreview {
  property: { id: string; code: string; address: string };
  message: {
    text: string;
    aiGenerated: boolean;
    imageUrl: string | null;
    buttons: string[];
    templateName: string;
    previewFor: string | null;
    preview: string;
  };
  groups: Record<MatchLevel, AlertCandidate[]>;
  excluded: AlertCandidate[];
  schedule: { immediate: boolean; firstAt: string };
  lastBatch: AlertBatchSummary | null;
}

export interface AlertBatchDetail extends AlertBatchSummary {
  messageText: string;
  imageUrl: string | null;
  buttons: string[];
  preview: string;
  alerts: {
    id: string;
    status: AlertStatus;
    matchLevel: MatchLevel;
    matchScore: number;
    skipReason: string | null;
    errorReason: string | null;
    scheduledAt: string | null;
    sentAt: string | null;
    repliedAt: string | null;
    client: { id: string; name: string; phoneMasked: string | null };
  }[];
}

export interface SendAlertResult {
  batchId: string;
  total: number;
  skipped: number;
  immediate: boolean;
  firstAt: string;
  scheduledLater: number;
}

export const MAX_ALERT_CHARS = 450;
export const LEVELS: MatchLevel[] = ['ALTO', 'MEDIO', 'BAJO'];

export const LEVEL_LABELS: Record<MatchLevel, string> = { ALTO: 'Interés alto', MEDIO: 'Interés medio', BAJO: 'Interés bajo' };
export const LEVEL_STYLES: Record<MatchLevel, string> = {
  ALTO: 'bg-emerald-100 text-emerald-800',
  MEDIO: 'bg-amber-100 text-amber-800',
  BAJO: 'bg-gray-100 text-gray-700',
};

export const EXCLUSION_LABELS: Record<string, string> = {
  opted_out: 'No desea recibir recomendaciones',
  blacklist: 'Está en la lista negra',
  sin_telefono: 'Sin teléfono válido',
  ya_avisado: 'Ya fue avisado de esta propiedad',
  propiedad_no_publica: 'La propiedad dejó de estar pública',
};

export const STATUS_LABELS: Record<AlertStatus, string> = {
  SCHEDULED: 'Programado',
  QUEUED: 'Enviando',
  SENT: 'Enviado',
  DELIVERED: 'Entregado',
  READ: 'Leído',
  FAILED: 'Falló',
  SKIPPED: 'Excluido',
  CANCELLED: 'Cancelado',
  REPLIED: 'Respondió',
  DECLINED: 'No le interesa',
};
export const STATUS_STYLES: Record<AlertStatus, string> = {
  SCHEDULED: 'bg-sky-100 text-sky-800',
  QUEUED: 'bg-sky-100 text-sky-800',
  SENT: 'bg-emerald-100 text-emerald-800',
  DELIVERED: 'bg-emerald-100 text-emerald-800',
  READ: 'bg-emerald-200 text-emerald-900',
  FAILED: 'bg-red-100 text-red-800',
  SKIPPED: 'bg-gray-100 text-gray-600',
  CANCELLED: 'bg-gray-100 text-gray-600',
  REPLIED: 'bg-violet-100 text-violet-800',
  DECLINED: 'bg-orange-100 text-orange-800',
};

const TZ = 'America/Guayaquil';
/** 08/11/2026 10:32 (hora de Ecuador). */
export const formatDateTime = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString('es-EC', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })
    : '';
/** "mañana 09:00", "sáb 14/11 09:00" u "hoy 15:20". */
export const formatWhen = (iso: string) => {
  const d = new Date(iso);
  const day = (x: Date) => x.toLocaleDateString('es-EC', { timeZone: TZ });
  const time = d.toLocaleTimeString('es-EC', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false });
  const now = new Date();
  if (day(d) === day(now)) return `hoy ${time}`;
  if (day(d) === day(new Date(now.getTime() + 86_400_000))) return `mañana ${time}`;
  const label = d.toLocaleDateString('es-EC', { timeZone: TZ, weekday: 'short', day: '2-digit', month: '2-digit' });
  return `${label} ${time}`;
};

export const renderPreview = (firstName: string | null, content: string) =>
  `Hola ${firstName?.trim() ? `${firstName.trim()} ` : ''}👋\n\n${content.trim()}\n\nResponde a este mensaje si quieres más información.`;

/** "Aviso enviado el 08/11/2026 10:32 a 23 clientes por Ana Pérez" (o programado / automático). */
export const batchLabel = (b: AlertBatchSummary) => {
  const who = b.trigger === 'AUTO_PUBLISH' ? 'envío automático' : b.sentBy ? `${b.sentBy.firstName} ${b.sentBy.lastName}`.trim() : 'un usuario';
  const n = (count: number) => `${count} cliente${count === 1 ? '' : 's'}`;
  if (b.cancelledAt) return `Aviso cancelado el ${formatDateTime(b.cancelledAt)} (${n(b.sent)} ya avisados) · por ${who}`;
  const pending = !b.finishedAt && b.scheduledFor && new Date(b.scheduledFor).getTime() > Date.now() + 60_000;
  if (pending) return `Aviso programado para el ${formatDateTime(b.scheduledFor)} a ${n(b.total)} · por ${who}`;
  return `Aviso enviado el ${formatDateTime(b.createdAt)} a ${n(b.finishedAt ? b.sent : b.total)} por ${who}`;
};
