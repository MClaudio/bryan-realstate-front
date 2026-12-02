import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Link2, PlugZap, RefreshCw, Save, Trash2, Webhook } from 'lucide-react';
import api, { humanizeAxiosError } from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { alertConfirm, alertError, toastSuccess } from '../../../utils/alerts';
import { formatDateTime } from '../../../utils/leadLabels';
import { META_PAGES_KEY } from './ProviderOAuthCallbackPage';
import { GOOGLE_RETURN_KEY } from '../../../components/layout/GoogleStatusBadge';

type Provider = 'META' | 'WHATSAPP' | 'TIKTOK' | 'GOOGLE';
type Status = 'NOT_CONFIGURED' | 'CONNECTED' | 'EXPIRING' | 'NEEDS_REAUTH' | 'ERROR';

interface ConnectionView {
  provider: Provider;
  label: string;
  status: Status;
  config: Record<string, string | undefined>;
  /** Siempre enmascarados ("••••abcd") o null. */
  secrets: Record<string, string | null>;
  hasAccessToken: boolean;
  accessExpiresAt: string | null;
  refreshExpiresAt: string | null;
  userExpiresAt: string | null;
  lastRefreshAt: string | null;
  lastCheckedAt: string | null;
  lastError: string | null;
  defaultRedirectUri: string;
  google?: { state: string; accountEmail: string | null; missingScopes: string[] };
  usesEnvFallback?: boolean;
}

interface MetaPageOption {
  id: string;
  name: string;
  igUsername: string | null;
}

const STATUS: Record<Status, { text: string; cls: string }> = {
  NOT_CONFIGURED: { text: 'Sin conectar', cls: 'bg-gray-100 text-gray-700' },
  CONNECTED: { text: 'Conectado', cls: 'bg-green-100 text-green-800' },
  EXPIRING: { text: 'Por vencer', cls: 'bg-yellow-100 text-yellow-800' },
  NEEDS_REAUTH: { text: 'Reconectar', cls: 'bg-red-100 text-red-800' },
  ERROR: { text: 'Con errores', cls: 'bg-orange-100 text-orange-800' },
};

/** Campos editables por proveedor (el backend aplica la misma lista blanca). */
const FIELDS: Record<Provider, { key: string; label: string; secret?: boolean; placeholder?: string; help?: string }[]> = {
  META: [
    { key: 'appId', label: 'App ID', placeholder: '1086699851080077' },
    { key: 'appSecret', label: 'App Secret', secret: true, help: 'developers.facebook.com → tu app → Configuración de la app → Básica.' },
    { key: 'pageId', label: 'ID de la página (opcional)', help: 'Si tu usuario no ve la página al conectar, escríbelo aquí (Business Suite → Configuración → Páginas).' },
    { key: 'graphVersion', label: 'Versión de Graph', placeholder: 'v21.0' },
    { key: 'redirectUri', label: 'URL de retorno (opcional)', help: 'Agrégala en Inicio de sesión con Facebook → URI de redirección de OAuth válidos.' },
    {
      key: 'webhookVerifyToken',
      label: 'Token de verificación del webhook (opcional)',
      secret: true,
      help: 'El mismo valor que pongas en Meta → Webhooks → "Identificador de verificación". Si lo dejas vacío, se genera uno al registrar los webhooks.',
    },
  ],
  WHATSAPP: [
    { key: 'phoneNumberId', label: 'Phone Number ID' },
    { key: 'wabaId', label: 'ID de la cuenta de WhatsApp Business (WABA)' },
    { key: 'graphVersion', label: 'Versión de Graph', placeholder: 'v21.0' },
  ],
  TIKTOK: [
    { key: 'clientKey', label: 'App ID (Client Key)', help: 'TikTok API for Business → My Apps → tu app → App ID.' },
    { key: 'clientSecret', label: 'App Secret (Client Secret)', secret: true, help: 'En la misma pantalla de la app, "Secret".' },
    { key: 'scopes', label: 'Permisos (opcional)', placeholder: 'user.info.basic,video.list,comment.list,comment.list.manage' },
    { key: 'redirectUri', label: 'URL de retorno (opcional)', help: 'Debe estar registrada en la app de TikTok.' },
  ],
  GOOGLE: [
    { key: 'clientId', label: 'Client ID' },
    { key: 'clientSecret', label: 'Client Secret', secret: true },
    { key: 'redirectUri', label: 'URL de retorno (opcional)' },
  ],
};

const HELP: Record<Provider, string> = {
  META: 'Comentarios y mensajes de la página de Facebook y de Instagram. El token de la página que se obtiene al conectar no caduca; el sistema lo revisa a diario.',
  WHATSAPP: 'Envío de plantillas por la línea EMPRESA (recordatorios, seguimientos y avisos). Usa el token permanente de un usuario del sistema de Meta Business.',
  TIKTOK: 'Comentarios de TikTok. El token se renueva solo antes de vencer.',
  GOOGLE: 'Contactos y calendario. Los tokens se renuevan solos; aquí puedes guardar el Client ID y Secret (si no, se usan los del .env).',
};

const errorText = (error: unknown) => {
  const { title, message } = humanizeAxiosError(error);
  return message ? `${title}: ${message}` : title;
};

/** Configuración → Conexiones: claves y tokens de terceros, guardados cifrados en el backend. */
export default function ConnectionsSection() {
  const { can } = useAuth();
  const canEdit = can('configuration', 'edit');
  const [items, setItems] = useState<ConnectionView[]>([]);
  const [loading, setLoading] = useState(true);
  const [pages, setPages] = useState<MetaPageOption[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<ConnectionView[]>('/integration-credentials');
      setItems(data);
    } catch (error) {
      alertError('No se pudo cargar', errorText(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const saved = sessionStorage.getItem(META_PAGES_KEY);
    if (saved) {
      sessionStorage.removeItem(META_PAGES_KEY);
      try {
        setPages(JSON.parse(saved));
      } catch {
        /* ignorar */
      }
    }
  }, [load]);

  const replace = (view?: ConnectionView) => {
    if (view) setItems((list) => list.map((i) => (i.provider === view.provider ? view : i)));
  };

  const selectPage = async (pageId: string) => {
    try {
      const { data } = await api.post('/integration-credentials/meta/page', { pageId });
      replace(data.view);
      setPages([]);
      toastSuccess('Página conectada');
    } catch (error) {
      alertError('No se pudo conectar la página', errorText(error));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2"><KeyRound size={20} /> Conexiones</h3>
        <button type="button" onClick={load} className="border border-gray-300 px-3 py-1.5 rounded-lg text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-1">
          <RefreshCw size={14} /> Actualizar
        </button>
      </div>
      <p className="text-xs text-gray-500 -mt-4">
        Las claves y los tokens se guardan cifrados y nunca se muestran completos. El sistema los renueva solo y te avisa si alguno hay que reconectar.
        n8n los pide al backend cuando los necesita.
      </p>

      {pages.length > 0 && (
        <div className="border-2 border-blue-300 rounded-lg p-4 bg-blue-50">
          <p className="font-semibold text-gray-800 mb-2">Elige la página de Facebook que quieres conectar</p>
          <div className="flex flex-wrap gap-2">
            {pages.map((p) => (
              <button key={p.id} type="button" onClick={() => selectPage(p.id)} className="bg-white border border-blue-300 rounded-lg px-3 py-2 text-sm hover:bg-blue-100">
                {p.name}{p.igUsername ? ` · @${p.igUsername}` : ''}
              </button>
            ))}
          </div>
        </div>
      )}

      {loading && items.length === 0 && <p className="text-sm text-gray-500">Cargando…</p>}
      <div className="space-y-4">
        {items.map((item) => (
          <ConnectionCard key={item.provider} item={item} canEdit={canEdit} onChange={replace} onPages={setPages} />
        ))}
      </div>
    </div>
  );
}

function ConnectionCard({
  item,
  canEdit,
  onChange,
  onPages,
}: {
  item: ConnectionView;
  canEdit: boolean;
  onChange: (v?: ConnectionView) => void;
  onPages: (p: MetaPageOption[]) => void;
}) {
  const fields = FIELDS[item.provider];
  const initial = () => Object.fromEntries(fields.filter((f) => !f.secret).map((f) => [f.key, item.config[f.key] ?? '']));
  const [form, setForm] = useState<Record<string, string>>(initial);
  const [secrets, setSecrets] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [manualToken, setManualToken] = useState('');
  const [waToken, setWaToken] = useState('');
  const [webhookUrl, setWebhookUrl] = useState(item.config.webhookUrl ?? '');

  useEffect(() => {
    setForm(initial());
    setWebhookUrl(item.config.webhookUrl ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item]);

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } catch (error) {
      alertError('No se pudo completar', errorText(error));
    } finally {
      setBusy(null);
    }
  };

  const save = () =>
    run('save', async () => {
      const { data } = await api.patch(`/integration-credentials/${item.provider}`, { config: form, secrets });
      onChange(data);
      setSecrets({});
      toastSuccess('Datos guardados');
    });

  const connect = () =>
    run('connect', async () => {
      const { data } = await api.post(`/integration-credentials/${item.provider}/connect`);
      if (item.provider === 'GOOGLE') sessionStorage.setItem(GOOGLE_RETURN_KEY, '/admin/configuracion?tab=connections');
      window.location.href = data.url;
    });

  const test = () =>
    run('test', async () => {
      const { data } = await api.post(`/integration-credentials/${item.provider}/test`);
      onChange(data);
      if (data?.status === 'CONNECTED') toastSuccess('La conexión funciona');
      else alertError('La conexión falla', data?.lastError ?? 'Revisa la tarjeta.');
    });

  const disconnect = () =>
    run('disconnect', async () => {
      const ok = await alertConfirm(`¿Desconectar ${item.label}?`, 'Se borran los tokens guardados; los flujos de n8n que lo usan dejarán de funcionar hasta reconectar.');
      if (!ok.isConfirmed) return;
      const { data } = await api.delete(`/integration-credentials/${item.provider}`);
      onChange(data);
      toastSuccess('Desconectado');
    });

  const metaManual = () =>
    run('manual', async () => {
      const { data } = await api.post('/integration-credentials/meta/manual', { userToken: manualToken, pageId: form.pageId || undefined });
      setManualToken('');
      if (data.needsPageSelection) onPages(data.pages ?? []);
      else {
        onChange(data.view);
        toastSuccess('Meta conectado');
      }
    });

  const saveWaToken = () =>
    run('wa', async () => {
      const { data } = await api.post('/integration-credentials/whatsapp/token', { token: waToken, phoneNumberId: form.phoneNumberId || undefined });
      setWaToken('');
      onChange(data.view);
      toastSuccess('WhatsApp conectado');
    });

  const subscribe = () =>
    run('webhooks', async () => {
      const { data } = await api.post('/integration-credentials/meta/subscribe-webhooks', { callbackUrl: webhookUrl });
      onChange(data.view);
      toastSuccess(data.instagram ? 'Webhooks de Facebook e Instagram registrados' : 'Webhook de Facebook registrado');
    });

  const st = STATUS[item.status] ?? STATUS.NOT_CONFIGURED;
  const c = item.config;
  const input = 'w-full p-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-50';
  const btn = 'px-3 py-1.5 rounded-lg text-sm flex items-center gap-1 disabled:opacity-50';

  return (
    <div className="border border-gray-200 rounded-xl p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-gray-800 flex items-center gap-2">
            <PlugZap size={16} /> {item.label}
            <span className={`text-xs px-2 py-0.5 rounded-full ${st.cls}`}>{st.text}</span>
          </p>
          <p className="text-xs text-gray-500 mt-1 max-w-2xl">{HELP[item.provider]}</p>
        </div>
      </div>

      {/* Qué está conectado */}
      <div className="mt-3 text-sm text-gray-700 space-y-0.5">
        {item.provider === 'META' && c.pageName && (
          <p><CheckCircle2 size={14} className="inline text-green-600" /> Página: <b>{c.pageName}</b>{c.igUsername ? <> · Instagram: <b>@{c.igUsername}</b></> : ' · sin Instagram vinculado'}</p>
        )}
        {item.provider === 'WHATSAPP' && c.displayPhoneNumber && (
          <p><CheckCircle2 size={14} className="inline text-green-600" /> Número: <b>{c.displayPhoneNumber}</b>{c.verifiedName ? ` (${c.verifiedName})` : ''}{c.qualityRating ? ` · calidad: ${c.qualityRating}` : ''}</p>
        )}
        {item.provider === 'GOOGLE' && item.google?.accountEmail && (
          <p><CheckCircle2 size={14} className="inline text-green-600" /> Cuenta: <b>{item.google.accountEmail}</b></p>
        )}
        {item.provider === 'GOOGLE' && item.usesEnvFallback && <p className="text-xs text-gray-500">Usando el Client ID y Secret del .env.</p>}
        {item.hasAccessToken && (
          <p className="text-xs text-gray-500">
            Token: {item.accessExpiresAt ? `vence ${formatDateTime(item.accessExpiresAt)}` : 'no caduca'}
            {item.refreshExpiresAt ? ` · autorización hasta ${formatDateTime(item.refreshExpiresAt)}` : ''}
            {item.lastCheckedAt ? ` · revisado ${formatDateTime(item.lastCheckedAt)}` : ''}
          </p>
        )}
        {item.provider === 'META' && c.webhookSubscribedAt && <p className="text-xs text-gray-500">Webhooks registrados el {formatDateTime(c.webhookSubscribedAt)}</p>}
        {item.provider === 'META' && c.webhookLastTestAt && (
          <p className="text-xs text-gray-500">
            <CheckCircle2 size={12} className="inline text-green-600" /> Última prueba de Meta recibida el {formatDateTime(c.webhookLastTestAt)}
            {c.webhookLastTestField ? ` (${c.webhookLastTestField})` : ''}
          </p>
        )}
        {item.lastError && <p className="text-red-600 text-xs">Último error: {item.lastError}</p>}
        {item.google?.missingScopes?.length ? <p className="text-red-600 text-xs">Faltan permisos: vuelve a conectar Google.</p> : null}
      </div>

      {/* Datos de la app */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
        {fields.map((f) => (
          <div key={f.key}>
            <label className="block text-xs font-medium text-gray-700 mb-1">{f.label}</label>
            {f.secret ? (
              <input
                type="password"
                autoComplete="new-password"
                value={secrets[f.key] ?? ''}
                onChange={(e) => setSecrets((s) => ({ ...s, [f.key]: e.target.value }))}
                placeholder={item.secrets[f.key] ? `Guardado (${item.secrets[f.key]}). Escribe para cambiarlo` : 'Sin guardar'}
                disabled={!canEdit}
                className={input}
              />
            ) : (
              <input
                type="text"
                value={form[f.key] ?? ''}
                onChange={(e) => setForm((s) => ({ ...s, [f.key]: e.target.value }))}
                placeholder={f.key === 'redirectUri' ? item.defaultRedirectUri : f.placeholder}
                disabled={!canEdit}
                className={input}
              />
            )}
            {f.help && <p className="text-[11px] text-gray-500 mt-0.5">{f.help}</p>}
          </div>
        ))}
      </div>

      {canEdit && (
        <div className="flex flex-wrap gap-2 mt-4">
          <button type="button" onClick={save} disabled={!!busy} className={`${btn} bg-blue-600 text-white hover:bg-blue-700`}>
            <Save size={14} /> {busy === 'save' ? 'Guardando…' : 'Guardar datos'}
          </button>
          {item.provider !== 'WHATSAPP' && (
            <button type="button" onClick={connect} disabled={!!busy} className={`${btn} border border-blue-300 text-blue-700 hover:bg-blue-50`}>
              <Link2 size={14} /> {item.hasAccessToken ? 'Reconectar' : 'Conectar'}
            </button>
          )}
          {item.hasAccessToken && (
            <button type="button" onClick={test} disabled={!!busy} className={`${btn} border border-gray-300 text-gray-700 hover:bg-gray-50`}>
              <RefreshCw size={14} /> {busy === 'test' ? 'Probando…' : 'Probar'}
            </button>
          )}
          {item.hasAccessToken && (
            <button type="button" onClick={disconnect} disabled={!!busy} className={`${btn} border border-red-300 text-red-700 hover:bg-red-50`}>
              <Trash2 size={14} /> Desconectar
            </button>
          )}
        </div>
      )}

      {canEdit && item.provider === 'META' && (
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 border-t pt-4">
          <div>
            <p className="text-xs font-medium text-gray-700 mb-1">Modo manual (si “Conectar” no muestra tu página)</p>
            <input
              type="password"
              autoComplete="off"
              value={manualToken}
              onChange={(e) => setManualToken(e.target.value)}
              placeholder="Token de usuario del Explorador de la Graph API"
              className={input}
            />
            <p className="text-[11px] text-gray-500 mt-0.5">Se cambia por un token largo y luego por el de la página. No lo pegues en chats ni capturas.</p>
            <button type="button" onClick={metaManual} disabled={!!busy || !manualToken.trim()} className={`${btn} mt-2 border border-gray-300 text-gray-700 hover:bg-gray-50`}>
              <KeyRound size={14} /> {busy === 'manual' ? 'Conectando…' : 'Conectar con este token'}
            </button>
          </div>
          <div>
            <p className="text-xs font-medium text-gray-700 mb-1">Webhooks de comentarios (BRE-10)</p>
            <input
              type="url"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://n8n.tudominio.com/webhook/bre/meta-<TOKEN>"
              className={input}
            />
            <p className="text-[11px] text-gray-500 mt-0.5">Registra en Meta los campos feed (página) y comments (Instagram) hacia esta URL.</p>
            <button type="button" onClick={subscribe} disabled={!!busy || !item.hasAccessToken || !webhookUrl.trim()} className={`${btn} mt-2 border border-gray-300 text-gray-700 hover:bg-gray-50`}>
              <Webhook size={14} /> {busy === 'webhooks' ? 'Registrando…' : 'Registrar webhooks'}
            </button>
          </div>
        </div>
      )}

      {canEdit && item.provider === 'WHATSAPP' && (
        <div className="mt-4 border-t pt-4">
          <p className="text-xs font-medium text-gray-700 mb-1">Token del usuario del sistema</p>
          <div className="flex flex-col md:flex-row gap-2">
            <input
              type="password"
              autoComplete="off"
              value={waToken}
              onChange={(e) => setWaToken(e.target.value)}
              placeholder={item.hasAccessToken ? 'Guardado. Pega uno nuevo para reemplazarlo' : 'Meta Business → Usuarios del sistema → Generar token'}
              className={input}
            />
            <button type="button" onClick={saveWaToken} disabled={!!busy || !waToken.trim()} className={`${btn} bg-blue-600 text-white hover:bg-blue-700 whitespace-nowrap`}>
              <KeyRound size={14} /> {busy === 'wa' ? 'Validando…' : 'Guardar token'}
            </button>
          </div>
          <p className="text-[11px] text-gray-500 mt-0.5">Se valida leyendo el número antes de guardarlo.</p>
        </div>
      )}
    </div>
  );
}
