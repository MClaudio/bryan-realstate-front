export type LeadStage =
  | 'NUEVO'
  | 'CONTACTADO'
  | 'INTERESADO'
  | 'CITA_AGENDADA'
  | 'VISITA_REALIZADA'
  | 'NEGOCIACION'
  | 'GANADO'
  | 'PERDIDO';

export type LeadChannel =
  | 'WHATSAPP_CLOUD'
  | 'WHATSAPP_ASESOR'
  | 'WHATSAPP_ADMIN'
  | 'MESSENGER'
  | 'INSTAGRAM'
  | 'FACEBOOK_COMMENT'
  | 'INSTAGRAM_COMMENT'
  | 'TIKTOK_COMMENT'
  | 'TIKTOK_DM'
  | 'ALERTA'
  | 'MANUAL'
  | 'WEB_CHAT';

export const STAGES: LeadStage[] = [
  'NUEVO',
  'CONTACTADO',
  'INTERESADO',
  'CITA_AGENDADA',
  'VISITA_REALIZADA',
  'NEGOCIACION',
  'GANADO',
  'PERDIDO',
];

export const STAGE_LABEL: Record<LeadStage, string> = {
  NUEVO: 'Nuevo',
  CONTACTADO: 'Contactado',
  INTERESADO: 'Interesado',
  CITA_AGENDADA: 'Cita agendada',
  VISITA_REALIZADA: 'Visita realizada',
  NEGOCIACION: 'Negociación',
  GANADO: 'Ganado',
  PERDIDO: 'Perdido',
};

export const STAGE_COLOR: Record<LeadStage, string> = {
  NUEVO: 'bg-sky-100 text-sky-800 border-sky-200',
  CONTACTADO: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  INTERESADO: 'bg-violet-100 text-violet-800 border-violet-200',
  CITA_AGENDADA: 'bg-amber-100 text-amber-800 border-amber-200',
  VISITA_REALIZADA: 'bg-orange-100 text-orange-800 border-orange-200',
  NEGOCIACION: 'bg-teal-100 text-teal-800 border-teal-200',
  GANADO: 'bg-green-100 text-green-800 border-green-200',
  PERDIDO: 'bg-gray-100 text-gray-600 border-gray-200',
};

export const CHANNEL_LABEL: Record<LeadChannel, string> = {
  WHATSAPP_CLOUD: 'WhatsApp Empresa',
  WHATSAPP_ASESOR: 'WhatsApp Asesor',
  WHATSAPP_ADMIN: 'WhatsApp Admin',
  MESSENGER: 'Messenger',
  INSTAGRAM: 'Instagram DM',
  FACEBOOK_COMMENT: 'Comentario Facebook',
  INSTAGRAM_COMMENT: 'Comentario Instagram',
  TIKTOK_COMMENT: 'Comentario TikTok',
  TIKTOK_DM: 'TikTok DM',
  ALERTA: 'Aviso de propiedad',
  MANUAL: 'Manual',
  WEB_CHAT: 'Chat de la web',
};

export const CHANNEL_BADGE: Record<LeadChannel, string> = {
  WHATSAPP_CLOUD: 'bg-green-100 text-green-800',
  WHATSAPP_ASESOR: 'bg-emerald-100 text-emerald-800',
  WHATSAPP_ADMIN: 'bg-emerald-50 text-emerald-700',
  MESSENGER: 'bg-blue-100 text-blue-800',
  INSTAGRAM: 'bg-pink-100 text-pink-800',
  FACEBOOK_COMMENT: 'bg-blue-50 text-blue-700',
  INSTAGRAM_COMMENT: 'bg-pink-50 text-pink-700',
  TIKTOK_COMMENT: 'bg-gray-900 text-white',
  TIKTOK_DM: 'bg-gray-700 text-white',
  ALERTA: 'bg-yellow-100 text-yellow-800',
  MANUAL: 'bg-gray-100 text-gray-700',
  WEB_CHAT: 'bg-indigo-100 text-indigo-800',
};

/** "hace 5 min", "hace 3 h", "hace 2 d" */
export const timeAgo = (iso: string | null | undefined): string => {
  if (!iso) return '—';
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'ahora';
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  return `hace ${Math.floor(h / 24)} d`;
};

export const formatDateTime = (iso: string | null | undefined): string =>
  iso
    ? new Date(iso).toLocaleString('es-EC', { timeZone: 'America/Guayaquil', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '—';
