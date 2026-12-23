import { useEffect, useState } from 'react';
import { AlarmClock, BellRing, BookOpen, Bot, CalendarClock, CalendarPlus, MessageCircleQuestion, Plus, Save, ShieldAlert, Trash2, X } from 'lucide-react';
import api, { humanizeAxiosError } from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { alertConfirm, toastError, toastSuccess } from '../../../utils/alerts';
import { DEFAULT_DM_HINT, dmTemplateError, tiktokReplyError } from '../../../components/social/socialTypes';
import AgentAuditTable, { type AuditRow } from './AgentAuditTable';

type DayRanges = Record<string, [string, string][]>;

interface AgentSettings {
  id: string;
  botEnabled: boolean;
  aiModel: string;
  companyWaNumber: string | null;
  adminNotifyPhone: string | null;
  visitHours: DayRanges | null;
  visitDurationMin: number;
  visitMarginMin: number;
  minNoticeHours: number;
  nonWorkingDays: string[];
  personaName: string;
  personaStyle: string | null;
  useTuDefault: boolean;
  maxEmojisPerMessage: number;
  guideMessages: Record<string, string> | null;
  styleExamples: string[];
  privacyNoticeUrl: string | null;
  chatwootBaseUrl: string | null;
  chatwootAccountId: number | null;
  defaultDmTemplate: string | null;
  publicReplyVariants: string[];
  tiktokReplyVariants: string[];
  alertsAuto: boolean;
  alertsSendHours: DayRanges | null;
  alertsTemplateName: string | null;
  remindersEnabled: boolean;
  reminderMinutesBefore: number;
  reminderWhatsappLine: 'EMPRESA' | 'ASESOR' | null;
  reminderOtherChannelsLine: 'EMPRESA' | 'ASESOR' | null;
  reminderTemplateName: string | null;
  followupsEnabled: boolean;
  followupAfterDays: number;
  followupMax: number;
  followupTemplateName: string | null;
  followupWhatsappLine: 'EMPRESA' | 'ASESOR' | null;
  followupOtherChannelsLine: 'EMPRESA' | 'ASESOR' | null;
}

interface Faq {
  id: string;
  topic: string;
  question: string;
  answer: string;
  isActive: boolean;
}


const DAYS = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const TOPICS: Record<string, string> = {
  oficina: 'Oficina y horarios',
  ubicacion: 'Ubicación',
  zonas: 'Zonas donde trabajamos',
  pagos: 'Formas de pago',
  proceso_compra: 'Proceso de compra',
  visitas: 'Visitas',
  otros: 'Otros',
};

/** Mensajes de ejemplo: uno por párrafo, separados por una línea en blanco. */
const splitExamples = (text: string) => text.split(/\n\s*\n/).map((m) => m.replace(/\s+/g, ' ').trim()).filter(Boolean);
const EXAMPLE_PROBLEMS: [RegExp, string][] = [
  [/[^\s@]+@[^\s@]+\.[a-z]{2,}/i, 'un correo'],
  [/(https?:\/\/|www\.|wa\.me|\b[a-z0-9-]+\.(com|ec|net|org|app|ly|gl|me)\b)/i, 'un enlace'],
  [/(\+?\d[\d\s().-]{7,}\d)/, 'un número de teléfono'],
  [/\b(COD-\d+|(FB|IG|TK|WA)-[A-Z0-9]{4,})\b/i, 'un código interno'],
];
const exampleError = (messages: string[]): string | null => {
  if (messages.length > 30) return 'Máximo 30 mensajes de ejemplo.';
  for (const m of messages) {
    if (m.length > 400) return `Cada mensaje puede tener hasta 400 caracteres ("${m.slice(0, 40)}…").`;
    const found = EXAMPLE_PROBLEMS.find(([re]) => re.test(m));
    if (found) return `Quita ${found[1]} de este mensaje: "${m.slice(0, 50)}${m.length > 50 ? '…' : ''}"`;
  }
  return null;
};
const DEFAULT_HOURS: DayRanges = {
  '1': [['09:00', '17:00']], '2': [['09:00', '17:00']], '3': [['09:00', '17:00']],
  '4': [['09:00', '17:00']], '5': [['09:00', '17:00']], '6': [['09:00', '13:00']],
};
/** Horario de envío de avisos por defecto (igual al del backend). */
const DEFAULT_SEND_HOURS: DayRanges = {
  '1': [['09:00', '19:00']], '2': [['09:00', '19:00']], '3': [['09:00', '19:00']],
  '4': [['09:00', '19:00']], '5': [['09:00', '19:00']], '6': [['09:00', '14:00']],
};

/** Un rango horario por día (lunes a domingo). */
function WeekHoursEditor({ hours, disabled, onChange }: { hours: DayRanges; disabled: boolean; onChange: (next: DayRanges) => void }) {
  const setDay = (day: number, range: [string, string] | null) => {
    const next = { ...hours };
    if (range) next[String(day)] = [range];
    else delete next[String(day)];
    onChange(next);
  };
  return (
    <div className="space-y-2">
      {[1, 2, 3, 4, 5, 6, 7].map((d) => {
        const range = hours[String(d)]?.[0] ?? null;
        return (
          <div key={d} className="flex flex-wrap items-center gap-3 text-sm">
            <label className="flex items-center gap-2 w-32">
              <input type="checkbox" checked={!!range} disabled={disabled} onChange={(e) => setDay(d, e.target.checked ? ['09:00', '17:00'] : null)} />
              {DAYS[d]}
            </label>
            {range && (
              <>
                <input type="time" className="p-1 border border-gray-300 rounded" value={range[0]} disabled={disabled} onChange={(e) => setDay(d, [e.target.value, range[1]])} />
                <span>a</span>
                <input type="time" className="p-1 border border-gray-300 rounded" value={range[1]} disabled={disabled} onChange={(e) => setDay(d, [range[0], e.target.value])} />
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

const input =
  'w-full p-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100';

/** Hoy en Ecuador (UTC-5), formato YYYY-MM-DD. */
const todayEc = new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10);

/** "2026-12-25" → "vie, 25 dic 2026" (sin desfase de zona horaria). */
const formatDay = (ymd: string) =>
  new Date(`${ymd}T12:00:00Z`).toLocaleDateString('es-EC', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  });

const showError = (error: unknown) => {
  const { title, message } = humanizeAxiosError(error);
  toastError(message ? `${title}: ${message}` : title);
};

export type AgentView = 'agent' | 'schedule' | 'alerts' | 'outreach' | 'faq' | 'audit';

const SAVE_LABEL: Partial<Record<AgentView, string>> = {
  agent: 'Guardar configuración del agente',
  schedule: 'Guardar agenda',
  alerts: 'Guardar avisos',
  outreach: 'Guardar recordatorios y seguimiento',
};

/**
 * Configuración → tabs del agente IA. Una sola instancia con estado compartido: la tab activa solo
 * decide qué bloque se ve (lo editado en una tab no se pierde al cambiar a otra).
 */
export default function AgentSettingsSection({ view }: { view: AgentView }) {
  const { can } = useAuth();
  const canEdit = can('configuration', 'edit');
  const [settings, setSettings] = useState<AgentSettings | null>(null);
  const [faq, setFaq] = useState<Faq[]>([]);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [examplesText, setExamplesText] = useState('');
  const [draft, setDraft] = useState({ topic: 'oficina', question: '', answer: '' });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [{ data }, auditRes] = await Promise.all([
          api.get('/agent-settings'),
          api.get('/agent-settings/audit').catch(() => ({ data: [] })),
        ]);
        if (cancelled) return;
        setSettings({
          ...data.settings,
          nonWorkingDays: (data.settings.nonWorkingDays ?? []).map((d: string) => d.slice(0, 10)),
        });
        setExamplesText((data.settings.styleExamples ?? []).join('\n\n'));
        setFaq(data.faq ?? []);
        setAudit(auditRes.data ?? []);
      } catch {
        /* sin acceso o sin backend de captación: la sección no se muestra */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!settings) {
    return <p className={view ? 'text-sm text-gray-500' : 'hidden'}>Cargando configuración del agente…</p>;
  }

  const hours = settings.visitHours ?? DEFAULT_HOURS;
  const sendHours = settings.alertsSendHours ?? DEFAULT_SEND_HOURS;
  const patch = (changes: Partial<AgentSettings>) => setSettings((s) => (s ? { ...s, ...changes } : s));

  const examples = splitExamples(examplesText);
  const examplesProblem = exampleError(examples);

  const save = async () => {
    if (examplesProblem) {
      showError(new Error(examplesProblem));
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.patch('/agent-settings', {
        botEnabled: settings.botEnabled,
        aiModel: settings.aiModel,
        companyWaNumber: settings.companyWaNumber || null,
        adminNotifyPhone: settings.adminNotifyPhone || null,
        visitHours: hours,
        visitDurationMin: Number(settings.visitDurationMin),
        visitMarginMin: Number(settings.visitMarginMin),
        minNoticeHours: Number(settings.minNoticeHours),
        nonWorkingDays: settings.nonWorkingDays,
        personaName: settings.personaName,
        personaStyle: settings.personaStyle || null,
        useTuDefault: settings.useTuDefault,
        maxEmojisPerMessage: Number(settings.maxEmojisPerMessage),
        guideMessages: { no_data: settings.guideMessages?.no_data?.trim() ?? '' },
        styleExamples: examples,
        privacyNoticeUrl: settings.privacyNoticeUrl || null,
        chatwootBaseUrl: settings.chatwootBaseUrl?.trim() || null,
        chatwootAccountId: settings.chatwootAccountId ? Number(settings.chatwootAccountId) : null,
        defaultDmTemplate: settings.defaultDmTemplate?.trim() || null,
        publicReplyVariants: (settings.publicReplyVariants ?? []).map((v) => v.trim()).filter(Boolean),
        tiktokReplyVariants: (settings.tiktokReplyVariants ?? []).map((v) => v.trim()).filter(Boolean),
        alertsAuto: settings.alertsAuto,
        alertsSendHours: sendHours,
        alertsTemplateName: settings.alertsTemplateName?.trim() || null,
        remindersEnabled: settings.remindersEnabled,
        reminderMinutesBefore: Number(settings.reminderMinutesBefore) || 60,
        reminderWhatsappLine: settings.reminderWhatsappLine || null,
        reminderOtherChannelsLine: settings.reminderOtherChannelsLine || null,
        reminderTemplateName: settings.reminderTemplateName?.trim() || null,
        followupsEnabled: settings.followupsEnabled,
        followupAfterDays: Number(settings.followupAfterDays),
        followupMax: Number(settings.followupMax),
        followupTemplateName: settings.followupTemplateName?.trim() || null,
        followupWhatsappLine: settings.followupWhatsappLine || null,
        followupOtherChannelsLine: settings.followupOtherChannelsLine || null,
      });
      setSettings({ ...data, nonWorkingDays: (data.nonWorkingDays ?? []).map((d: string) => d.slice(0, 10)) });
      setExamplesText((data.styleExamples ?? []).join('\n\n'));
      toastSuccess('Configuración del agente guardada');
    } catch (error) {
      showError(error);
    } finally {
      setSaving(false);
    }
  };

  const addFaq = async () => {
    if (!draft.question.trim() || !draft.answer.trim()) return;
    try {
      const { data } = await api.post('/agent-settings/faq', draft);
      setFaq((f) => [...f, data]);
      setDraft({ ...draft, question: '', answer: '' });
      toastSuccess('Información agregada');
    } catch (error) {
      showError(error);
    }
  };

  const toggleFaq = async (item: Faq) => {
    try {
      const { data } = await api.patch(`/agent-settings/faq/${item.id}`, { isActive: !item.isActive });
      setFaq((f) => f.map((x) => (x.id === item.id ? data : x)));
    } catch (error) {
      showError(error);
    }
  };

  const removeFaq = async (item: Faq) => {
    const { isConfirmed } = await alertConfirm('¿Eliminar esta información?', 'El agente dejará de usarla.');
    if (!isConfirmed) return;
    try {
      await api.delete(`/agent-settings/faq/${item.id}`);
      setFaq((f) => f.filter((x) => x.id !== item.id));
    } catch (error) {
      showError(error);
    }
  };

  return (
    <div>
      {/* ── Tab: Agente IA (general, personalidad, ejemplos y mensaje de respaldo) ── */}
      <div className={view === 'agent' ? 'space-y-8' : 'hidden'}>
      <div>
        <h3 className="text-lg font-semibold text-gray-800 mb-1 pb-2 border-b flex items-center gap-2">
          <Bot size={20} /> Agente IA de clientes
        </h3>
        <p className="text-xs text-gray-500">
          El agente solo dice lo que está en la ficha de cada propiedad y en la pestaña "Información para el agente". Lo demás lo pasa a un asesor.
        </p>
      </div>

      {/* General y personalidad */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <label className="flex items-center gap-2 text-sm text-gray-700 md:col-span-2">
          <input type="checkbox" checked={settings.botEnabled} disabled={!canEdit} onChange={(e) => patch({ botEnabled: e.target.checked })} />
          Agente activo (si se desactiva, solo se capturan los mensajes)
        </label>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Nombre con el que se presenta</label>
          <input className={input} value={settings.personaName} disabled={!canEdit} onChange={(e) => patch({ personaName: e.target.value })} />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Modelo de OpenAI</label>
          <input className={input} value={settings.aiModel} disabled={!canEdit} onChange={(e) => patch({ aiModel: e.target.value })} />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Trato por defecto</label>
          <select className={input} value={settings.useTuDefault ? 'tu' : 'usted'} disabled={!canEdit} onChange={(e) => patch({ useTuDefault: e.target.value === 'tu' })}>
            <option value="tu">Tú (cordial)</option>
            <option value="usted">Usted</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Emojis por mensaje (máximo)</label>
          <select className={input} value={settings.maxEmojisPerMessage} disabled={!canEdit} onChange={(e) => patch({ maxEmojisPerMessage: Number(e.target.value) })}>
            <option value={0}>Ninguno</option>
            <option value={1}>1</option>
            <option value={2}>2</option>
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-gray-600 mb-1">Estilo adicional (opcional)</label>
          <textarea className={input} rows={2} maxLength={600} value={settings.personaStyle ?? ''} disabled={!canEdit}
            placeholder="Ej: cercano y entusiasta; menciona la tranquilidad de la zona cuando aplique."
            onChange={(e) => patch({ personaStyle: e.target.value })} />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">WhatsApp Ventas</label>
          <input className={input} value={settings.companyWaNumber ?? ''} placeholder="+593999999999" disabled={!canEdit} onChange={(e) => patch({ companyWaNumber: e.target.value })} />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">WhatsApp del administrador (avisos)</label>
          <input className={input} value={settings.adminNotifyPhone ?? ''} placeholder="+593999999999" disabled={!canEdit} onChange={(e) => patch({ adminNotifyPhone: e.target.value })} />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">URL de Chatwoot (para "Abrir en Chatwoot")</label>
          <input className={input} value={settings.chatwootBaseUrl ?? ''} placeholder="https://app.chatwoot.com" disabled={!canEdit} onChange={(e) => patch({ chatwootBaseUrl: e.target.value })} />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Número de cuenta de Chatwoot</label>
          <input className={input} type="number" min={1} value={settings.chatwootAccountId ?? ''} placeholder="Ej: 12345" disabled={!canEdit}
            onChange={(e) => patch({ chatwootAccountId: e.target.value ? Number(e.target.value) : null })} />
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-gray-600 mb-1">URL del aviso de privacidad</label>
          <input className={input} value={settings.privacyNoticeUrl ?? ''} placeholder="https://…" disabled={!canEdit} onChange={(e) => patch({ privacyNoticeUrl: e.target.value })} />
        </div>
      </div>

      {/* Respuestas por defecto a comentarios (cuando la publicación no tiene las suyas) */}
      <div>
        <h4 className="font-semibold text-gray-800 mb-1">Respuestas por defecto a comentarios</h4>
        <p className="text-xs text-gray-500 mb-3">
          Se usan cuando la publicación no tiene sus propios mensajes. Todo es solo texto: sin fotos, ubicación ni enlaces.
        </p>
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Mensaje privado (Facebook e Instagram) — variables: {'{nombre} {tipo} {sector} {canton} {area} {precio} {servicios} {link_whatsapp}'}
            </label>
            <textarea className={input} rows={3} maxLength={1000} disabled={!canEdit} value={settings.defaultDmTemplate ?? ''}
              placeholder={DEFAULT_DM_HINT}
              onChange={(e) => patch({ defaultDmTemplate: e.target.value })} />
            {dmTemplateError(settings.defaultDmTemplate ?? '') && (
              <p className="text-xs text-red-600 mt-1">{dmTemplateError(settings.defaultDmTemplate ?? '')}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Respuestas públicas (Facebook e Instagram), una por línea</label>
            <textarea className={input} rows={3} disabled={!canEdit} value={(settings.publicReplyVariants ?? []).join('\n')}
              onChange={(e) => patch({ publicReplyVariants: e.target.value.split('\n') })} />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Respuestas públicas en TikTok, una por línea — deben incluir {'{ref_code}'} y no pueden tener enlaces ({'{usuario}'} opcional)
            </label>
            <textarea className={input} rows={3} disabled={!canEdit} value={(settings.tiktokReplyVariants ?? []).join('\n')}
              onChange={(e) => patch({ tiktokReplyVariants: e.target.value.split('\n') })} />
            {(settings.tiktokReplyVariants ?? []).map(tiktokReplyError).find(Boolean) && (
              <p className="text-xs text-red-600 mt-1">{(settings.tiktokReplyVariants ?? []).map(tiktokReplyError).find(Boolean)}</p>
            )}
          </div>
        </div>
      </div>

      {/* Mensajes de ejemplo (estilo) */}
      <div>
        <h4 className="font-semibold text-gray-800 mb-1">Mensajes de ejemplo del equipo</h4>
        <p className="text-xs text-gray-500 mb-2">
          Mensajes reales que el equipo envía a los clientes. El agente imita su tono y su forma de escribir, pero nunca
          toma datos de aquí ni se presenta con otro nombre. Escribe <strong>un mensaje por párrafo, separados por una
          línea en blanco</strong>. Sin teléfonos, correos, enlaces ni códigos; cambia nombres y cifras por algo genérico.
        </p>
        <textarea className={input} rows={8} disabled={!canEdit} value={examplesText}
          placeholder={''}
          onChange={(e) => setExamplesText(e.target.value)} />
        <p className={`text-xs mt-1 ${examplesProblem ? 'text-red-600' : 'text-gray-500'}`}>
          {examplesProblem ?? `${examples.length} de 30 mensajes`}
        </p>
      </div>

      {/* Mensaje de respaldo (el único mensaje guía que se usa) */}
      <div>
        <h4 className="font-semibold text-gray-800 mb-1">Mensaje cuando no se puede responder con seguridad</h4>
        <p className="text-xs text-gray-500 mb-2">
          Se envía en lugar de la respuesta de la IA cuando la revisión la bloquea o la IA no responde. Debe decir que un
          asesor le escribe. Vacío = el mensaje de siempre.
        </p>
        <textarea className={input} rows={2} maxLength={400} disabled={!canEdit}
          value={settings.guideMessages?.no_data ?? ''}
          placeholder="Déjame confirmarlo con un asesor para no darte un dato incorrecto 🙌 En un momento te escribe."
          onChange={(e) => patch({ guideMessages: { no_data: e.target.value } })} />
      </div>
      </div>

      {/* ── Tab: Agenda de visitas ── */}
      <div className={view === 'schedule' ? 'block' : 'hidden'}>
        <h3 className="text-lg font-semibold text-gray-800 mb-1 pb-2 border-b flex items-center gap-2">
          <CalendarClock size={20} /> Agenda de visitas
        </h3>
        <p className="text-xs text-gray-500 mb-3">
          Se aplica en Google Calendar junto con los bloqueos que el asesor crea por Polo ([BLOQUEO_CITAS]).
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Duración de la visita (min)</label>
            <input className={input} type="number" min={15} max={240} value={settings.visitDurationMin} disabled={!canEdit} onChange={(e) => patch({ visitDurationMin: Number(e.target.value) })} />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Margen de traslado (min)</label>
            <input className={input} type="number" min={0} max={240} value={settings.visitMarginMin} disabled={!canEdit} onChange={(e) => patch({ visitMarginMin: Number(e.target.value) })} />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Anticipación mínima (horas)</label>
            <input className={input} type="number" min={0} max={72} value={settings.minNoticeHours} disabled={!canEdit} onChange={(e) => patch({ minNoticeHours: Number(e.target.value) })} />
          </div>
        </div>
        <WeekHoursEditor hours={hours} disabled={!canEdit} onChange={(next) => patch({ visitHours: next })} />
        <div className="mt-4">
          <label htmlFor="non-working-day" className="block text-xs font-medium text-gray-600 mb-1">
            Días no laborables (feriados)
          </label>
          <p className="text-xs text-gray-500 mb-2">
            Elige cada fecha en el calendario; el agente no ofrecerá visitas esos días.
          </p>
          {canEdit && (
            <div className="flex items-center gap-2 mb-3">
              <CalendarPlus size={18} className="text-gray-400" />
              <input
                id="non-working-day"
                type="date"
                min={todayEc}
                className="p-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 cursor-pointer"
                value=""
                onClick={(e) => {
                  // Abre el calendario al hacer clic en cualquier parte del campo (Chrome/Edge).
                  const el = e.currentTarget as HTMLInputElement & { showPicker?: () => void };
                  try {
                    el.showPicker?.();
                  } catch {
                    /* navegadores sin showPicker: el calendario se abre con el ícono */
                  }
                }}
                onChange={(e) => {
                  const day = e.target.value;
                  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || settings.nonWorkingDays.includes(day)) return;
                  patch({ nonWorkingDays: [...settings.nonWorkingDays, day].sort() });
                }}
              />
            </div>
          )}
          {settings.nonWorkingDays.length === 0 ? (
            <p className="text-sm text-gray-500">Sin feriados registrados.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {settings.nonWorkingDays.map((day) => {
                const isPast = day < todayEc;
                return (
                  <span
                    key={day}
                    className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm border ${
                      isPast ? 'bg-gray-50 text-gray-400 border-gray-200' : 'bg-blue-50 text-blue-700 border-blue-200'
                    }`}
                    title={isPast ? 'Fecha pasada' : undefined}
                  >
                    {formatDay(day)}
                    {canEdit && (
                      <button
                        type="button"
                        className="ml-1 rounded-full hover:bg-blue-100 p-0.5"
                        aria-label={`Quitar ${formatDay(day)}`}
                        onClick={() => patch({ nonWorkingDays: settings.nonWorkingDays.filter((d) => d !== day) })}
                      >
                        <X size={14} />
                      </button>
                    )}
                  </span>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── Tab: Avisos de nuevas propiedades ── */}
      <div className={view === 'alerts' ? 'block' : 'hidden'}>
        <h3 className="text-lg font-semibold text-gray-800 mb-1 pb-2 border-b flex items-center gap-2">
          <BellRing size={20} /> Avisos de nuevas propiedades
        </h3>
        <p className="text-xs text-gray-500 mb-4">
          Se envían solo por el WhatsApp de la empresa (Cloud API) con la plantilla aprobada por Meta. Nunca a quienes pidieron no
          recibir recomendaciones.
        </p>
        <label className="flex items-start gap-3 p-3 border rounded-lg bg-gray-50 mb-4">
          <input type="checkbox" className="mt-1" checked={settings.alertsAuto} disabled={!canEdit} onChange={(e) => patch({ alertsAuto: e.target.checked })} />
          <span>
            <span className="block text-sm font-medium text-gray-800">Aviso automático de nuevas propiedades</span>
            <span className="block text-xs text-gray-600">
              Si está activo, al publicar una propiedad (Público ✓) se avisará automáticamente a los clientes con interés alto, excepto a
              quienes pidieron no recibir recomendaciones. Si está apagado no se envía nada solo: queda el botón "Enviar aviso a
              interesados" en la propiedad.
            </span>
          </span>
        </label>
        <h4 className="text-sm font-medium text-gray-700 mb-1">Horario de envío</h4>
        <p className="text-xs text-gray-500 mb-2">
          Fuera de este horario (y en los días no laborables de la Agenda) los avisos se programan para la siguiente hora permitida.
          También se respetan las restricciones de contacto de cada cliente (por ejemplo, "solo fines de semana").
        </p>
        <WeekHoursEditor hours={sendHours} disabled={!canEdit} onChange={(next) => patch({ alertsSendHours: next })} />
        <div className="mt-4 max-w-sm">
          <label className="block text-xs font-medium text-gray-600 mb-1">Nombre de la plantilla en Meta</label>
          <input
            className={input}
            value={settings.alertsTemplateName ?? ''}
            placeholder="nueva_propiedad_interes"
            disabled={!canEdit}
            onChange={(e) => patch({ alertsTemplateName: e.target.value })}
          />
        </div>
      </div>

      {/* ── Tab: Recordatorios de visitas y seguimiento de leads fríos ── */}
      <div className={view === 'outreach' ? 'space-y-8' : 'hidden'}>
        <div>
          <h3 className="text-lg font-semibold text-gray-800 mb-1 pb-2 border-b flex items-center gap-2">
            <AlarmClock size={20} /> Recordatorios de visitas
          </h3>
          <p className="text-xs text-gray-500 mb-4">
            Un solo recordatorio, unos minutos antes de la visita, con el enlace de Google Maps de la propiedad. Sale por el mismo WhatsApp
            por el que el cliente agendó: si agendó con el número del asesor se envía como mensaje normal desde ese número; si agendó por
            el WhatsApp de la empresa (Cloud API) se envía con una plantilla aprobada por Meta, con los botones "Confirmo asistencia" y
            "Necesito reprogramar". Se respetan las restricciones de contacto del cliente y no se envía si la cita se agendó dentro de ese
            lapso.
          </p>
          <label className="flex items-start gap-3 p-3 border rounded-lg bg-gray-50 mb-4">
            <input type="checkbox" className="mt-1" checked={settings.remindersEnabled} disabled={!canEdit} onChange={(e) => patch({ remindersEnabled: e.target.checked })} />
            <span>
              <span className="block text-sm font-medium text-gray-800">Enviar recordatorios de visitas</span>
              <span className="block text-xs text-gray-600">Para el WhatsApp de la empresa, actívalo cuando Meta haya aprobado la plantilla.</span>
            </span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-3xl">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Minutos antes de la visita</label>
              <input type="number" min={15} max={1440} className={input} value={settings.reminderMinutesBefore} disabled={!canEdit}
                onChange={(e) => patch({ reminderMinutesBefore: Number(e.target.value) })} />
              <p className="text-xs text-gray-500 mt-1">Entre 15 y 1440 (por defecto 60).</p>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Si agendó por WhatsApp</label>
              <select className={input} value={settings.reminderWhatsappLine ?? ''} disabled={!canEdit}
                onChange={(e) => patch({ reminderWhatsappLine: (e.target.value || null) as AgentSettings['reminderWhatsappLine'] })}>
                <option value="">La misma línea por la que escribió</option>
                <option value="ASESOR">Siempre WhatsApp de ventas (asesor)</option>
                <option value="EMPRESA">Siempre WhatsApp API (empresa)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Si agendó por Messenger o Instagram</label>
              <select className={input} value={settings.reminderOtherChannelsLine ?? ''} disabled={!canEdit}
                onChange={(e) => patch({ reminderOtherChannelsLine: (e.target.value || null) as AgentSettings['reminderOtherChannelsLine'] })}>
                <option value="">Desactivado (no enviar)</option>
                <option value="ASESOR">WhatsApp de ventas (asesor)</option>
                <option value="EMPRESA">WhatsApp API (empresa)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Plantilla en Meta (WhatsApp API)</label>
              <input
                className={input}
                value={settings.reminderTemplateName ?? ''}
                placeholder="recordatorio_visita_ubicacion"
                disabled={!canEdit}
                onChange={(e) => patch({ reminderTemplateName: e.target.value })}
              />
            </div>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold text-gray-800 mb-1 pb-2 border-b flex items-center gap-2">
            <MessageCircleQuestion size={20} /> Seguimiento de leads fríos
          </h3>
          <p className="text-xs text-gray-500 mb-4">
            A los leads <strong>Interesados</strong> que dejaron de responder se les escribe con una plantilla de marketing ("¿Te sigue
            interesando…?"), en el horario de envío de los avisos y respetando sus restricciones. No se envía si tienen una visita
            agendada, si pidieron no recibir avisos, si el bot está pausado o si un asesor les debe una respuesta (en estos dos casos se avisa al asesor). Se pausa sola si Meta baja la
            calidad del número.
          </p>
          <label className="flex items-start gap-3 p-3 border rounded-lg bg-gray-50 mb-4">
            <input type="checkbox" className="mt-1" checked={settings.followupsEnabled} disabled={!canEdit} onChange={(e) => patch({ followupsEnabled: e.target.checked })} />
            <span>
              <span className="block text-sm font-medium text-gray-800">Enviar seguimiento a leads fríos</span>
              <span className="block text-xs text-gray-600">Actívalo cuando Meta haya aprobado la plantilla.</span>
            </span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Días sin respuesta</label>
              <input type="number" min={1} max={30} className={input} value={settings.followupAfterDays} disabled={!canEdit}
                onChange={(e) => patch({ followupAfterDays: Number(e.target.value) })} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Máximo de seguimientos</label>
              <input type="number" min={1} max={5} className={input} value={settings.followupMax} disabled={!canEdit}
                onChange={(e) => patch({ followupMax: Number(e.target.value) })} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Plantilla en Meta</label>
              <input className={input} value={settings.followupTemplateName ?? ''} placeholder="seguimiento_interes" disabled={!canEdit}
                onChange={(e) => patch({ followupTemplateName: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl mt-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Si escribió por WhatsApp</label>
              <select className={input} value={settings.followupWhatsappLine ?? ''} disabled={!canEdit}
                onChange={(e) => patch({ followupWhatsappLine: (e.target.value || null) as AgentSettings['followupWhatsappLine'] })}>
                <option value="">La misma línea por la que escribió</option>
                <option value="ASESOR">Siempre WhatsApp de ventas (asesor)</option>
                <option value="EMPRESA">Siempre WhatsApp API (empresa)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Si escribió por Messenger o Instagram</label>
              <select className={input} value={settings.followupOtherChannelsLine ?? ''} disabled={!canEdit}
                onChange={(e) => patch({ followupOtherChannelsLine: (e.target.value || null) as AgentSettings['followupOtherChannelsLine'] })}>
                <option value="">Desactivado (no enviar)</option>
                <option value="ASESOR">WhatsApp de ventas (asesor)</option>
                <option value="EMPRESA">WhatsApp API (empresa)</option>
              </select>
            </div>
          </div>
          <p className="text-xs text-gray-500 mt-2">
            Por WhatsApp API sale la plantilla de marketing; por el WhatsApp de ventas sale como mensaje normal (sin botones). Ejemplo: con 3 días y máximo 2, un lead que no responde recibe un mensaje a los 3 días y otro a los 6. Si vuelve a escribir, la
            cuenta se reinicia.
          </p>
        </div>
      </div>

      {canEdit && SAVE_LABEL[view] && (
        <div className="flex justify-end mt-8 pt-6 border-t border-gray-200">
          <button type="button" onClick={save} disabled={saving}
            className="bg-blue-600 text-white px-6 py-2.5 rounded-lg hover:bg-blue-700 flex items-center gap-2 font-medium disabled:bg-blue-400">
            <Save size={20} /> {saving ? 'Guardando…' : SAVE_LABEL[view]}
          </button>
        </div>
      )}

      {/* ── Tab: Información para el agente ── */}
      <div className={view === 'faq' ? 'block' : 'hidden'}>
        <h3 className="text-lg font-semibold text-gray-800 mb-1 pb-2 border-b flex items-center gap-2">
          <BookOpen size={20} /> Información de la empresa para el agente
        </h3>
        <p className="text-xs text-gray-500 mb-3">
          Aquí va lo que el agente puede decir sobre la empresa. La dirección, el horario de oficina y el teléfono se editan en
          "Contacto y redes"; el horario de visitas y los feriados, en "Agenda de visitas". Lo que no esté cargado, no lo dice.
        </p>
        <div className="space-y-2 mb-4">
          {faq.length === 0 && <p className="text-sm text-gray-500">Todavía no hay información cargada.</p>}
          {faq.map((item) => (
            <div key={item.id} className={`border rounded-lg p-3 text-sm ${item.isActive ? 'border-gray-200' : 'border-gray-100 opacity-60'}`}>
              <div className="flex justify-between gap-2">
                <div>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 mr-2">{TOPICS[item.topic] ?? item.topic}</span>
                  <span className="font-medium text-gray-800">{item.question}</span>
                  <p className="text-gray-600 mt-1 whitespace-pre-line">{item.answer}</p>
                </div>
                {canEdit && (
                  <div className="flex items-start gap-2 shrink-0">
                    <button type="button" className="text-xs text-blue-600 hover:underline" onClick={() => toggleFaq(item)}>
                      {item.isActive ? 'Desactivar' : 'Activar'}
                    </button>
                    <button type="button" className="text-red-500 hover:text-red-700" onClick={() => removeFaq(item)} aria-label="Eliminar">
                      <Trash2 size={16} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
        {canEdit && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 items-start">
            <select className={input} value={draft.topic} onChange={(e) => setDraft({ ...draft, topic: e.target.value })}>
              {Object.entries(TOPICS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <input className={`${input} md:col-span-2`} placeholder="Pregunta (ej: ¿Dónde quedan sus oficinas?)" value={draft.question} onChange={(e) => setDraft({ ...draft, question: e.target.value })} />
            <textarea className={`${input} md:col-span-3`} rows={2} placeholder="Respuesta exacta" value={draft.answer} onChange={(e) => setDraft({ ...draft, answer: e.target.value })} />
            <div className="md:col-span-3 flex justify-end">
              <button type="button" onClick={addFaq} className="border border-blue-600 text-blue-600 px-3 py-1.5 rounded-lg hover:bg-blue-50 flex items-center gap-1 text-sm">
                <Plus size={16} /> Agregar información
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Tab: Auditoría IA ── */}
      <div className={view === 'audit' ? 'block' : 'hidden'}>
        <h3 className="text-lg font-semibold text-gray-800 mb-1 pb-2 border-b flex items-center gap-2">
          <ShieldAlert size={20} /> Respuestas bloqueadas o corregidas
        </h3>
        <p className="text-xs text-gray-500 mb-3">
          Antes de enviar cada respuesta, un auditor IA la revisa contra reglas fijas (datos con fuente, citas, alcance, suposiciones…).
          Si algo no cumple, la corrige con el cambio mínimo o, como último recurso, la bloquea y envía un mensaje seguro.
          Haz clic en una fila para ver qué escribió el agente, qué se envió y por qué.
        </p>
        {audit.length === 0 ? (
          <p className="text-sm text-gray-500">Sin respuestas bloqueadas ni corregidas.</p>
        ) : (
          <AgentAuditTable rows={audit} />
        )}
      </div>
    </div>
  );
}
