export type SocialPlatform = 'FACEBOOK' | 'INSTAGRAM' | 'TIKTOK' | 'WHATSAPP';
export type PostSourceType = 'POST' | 'VIDEO' | 'WA_STATUS' | 'WA_CTWA_AD' | 'WA_KEYWORD';

export interface SocialPost {
  id: string;
  platform: SocialPlatform;
  sourceType: PostSourceType;
  waChannel: 'ADMIN' | 'EMPRESA' | 'ASESOR' | null;
  externalPostId: string | null;
  permalink: string | null;
  propertyId: string | null;
  keywords: string[];
  matchAnyComment: boolean;
  dmTemplate: string | null;
  publicReplyVariants: string[];
  autoReplyEnabled: boolean;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  property?: { id: string; code: string; address: string; propertyType: string; city?: { name: string } | null } | null;
  stats?: { comments: number; matched: number; dmSent: number; dmFailed: number; leads: number };
}

export interface RecentPost {
  externalPostId: string;
  permalink: string | null;
  text: string | null;
  thumbnail: string | null;
  createdAt: string | null;
  registeredFor: string | null;
}

export const PLATFORM_LABEL: Record<SocialPlatform, string> = {
  FACEBOOK: 'Facebook',
  INSTAGRAM: 'Instagram',
  TIKTOK: 'TikTok',
  WHATSAPP: 'WhatsApp',
};

export const PLATFORM_BADGE: Record<SocialPlatform, string> = {
  FACEBOOK: 'bg-blue-100 text-blue-700',
  INSTAGRAM: 'bg-pink-100 text-pink-700',
  TIKTOK: 'bg-gray-900 text-white',
  WHATSAPP: 'bg-green-100 text-green-700',
};

export const SOURCE_LABEL: Record<PostSourceType, string> = {
  POST: 'Publicación',
  VIDEO: 'Video',
  WA_STATUS: 'Estado de WhatsApp',
  WA_CTWA_AD: 'Anuncio Click-to-WhatsApp',
  WA_KEYWORD: 'Difusión por palabra clave',
};

/** Variables permitidas en el DM (solo texto: sin fotos, Maps ni enlaces, salvo {link_whatsapp}). */
export const DM_VARIABLES: { key: string; label: string }[] = [
  { key: 'nombre', label: 'Nombre' },
  { key: 'codigo', label: 'Código' },
  { key: 'tipo', label: 'Tipo' },
  { key: 'canton', label: 'Cantón' },
  { key: 'area', label: 'Área' },
  { key: 'precio', label: 'Precio' },
  { key: 'servicios', label: 'Servicios' },
  { key: 'link_whatsapp', label: 'Link de WhatsApp' },
];

export const DEFAULT_DM_HINT =
  '¡Hola, {nombre}! Gracias por escribir en la publicación. Te cuento: {tipo} en {canton}, {area}, a {precio}. {servicios}Si quieres más detalles o coordinar una visita, escríbeme por aquí o a nuestro WhatsApp: {link_whatsapp}';

/** Misma regla que el backend: sin enlaces fuera de las variables. */
export const dmTemplateError = (template: string): string | null => {
  if (!template.trim()) return null;
  const withoutVars = template.replace(/\{[a-z_]+\}/g, '');
  if (/(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|ec|net|org|app|ly|gl|me)\b)/i.test(withoutVars)) {
    return 'El mensaje no puede tener enlaces, fotos ni ubicación. Para WhatsApp usa {link_whatsapp}.';
  }
  const unknown = [...template.matchAll(/\{([a-z_]+)\}/g)].map((m) => m[1]).filter((v) => !DM_VARIABLES.some((d) => d.key === v));
  return unknown.length ? `Variables no permitidas: ${[...new Set(unknown)].map((v) => `{${v}}`).join(', ')}` : null;
};

/** Normaliza como el backend: minúsculas, sin tildes ni signos. */
export const normalizeKeyword = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** TikTok: solo respuesta pública, sin enlaces, con {ref_code} (mismas reglas que el backend). */
export const TIKTOK_VARIABLES: { key: string; label: string }[] = [
  { key: 'usuario', label: '@usuario' },
  { key: 'ref_code', label: 'Código del lead' },
];

export const tiktokReplyError = (line: string): string | null => {
  const t = line.trim();
  if (!t) return null;
  const withoutVars = t.replace(/\{[a-z_]+\}/g, '');
  if (/(https?:\/\/|www\.|wa\.me|\b[a-z0-9-]+\.(com|ec|net|org|app|ly|gl|me)\b)/i.test(withoutVars)) {
    return 'Sin enlaces: TikTok oculta esos comentarios. Escribe "el link del perfil".';
  }
  if (!t.includes('{ref_code}')) return 'Cada respuesta debe incluir {ref_code}.';
  const unknown = [...t.matchAll(/\{([a-z_]+)\}/g)].map((m) => m[1]).filter((v) => !TIKTOK_VARIABLES.some((x) => x.key === v));
  if (unknown.length) return `Variables no permitidas: ${unknown.map((v) => `{${v}}`).join(', ')}`;
  const estimated = t.replace(/\{usuario\}/g, '@' + 'u'.repeat(23)).replace(/\{ref_code\}/g, 'TK-XXXXX').length;
  if (estimated > 150) return 'Muy larga para TikTok (máx. 150 caracteres con el @usuario y el código).';
  return null;
};
