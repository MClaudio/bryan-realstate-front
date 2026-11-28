import { useEffect, useMemo, useRef, useState } from 'react';
import { FlaskConical, ListChecks, Save, X } from 'lucide-react';
import api, { humanizeAxiosError } from '../../services/api';
import { toastError, toastSuccess } from '../../utils/alerts';
import KeywordChips from './KeywordChips';
import {
  DEFAULT_DM_HINT,
  DM_VARIABLES,
  PLATFORM_LABEL,
  SOURCE_LABEL,
  dmTemplateError,
  tiktokReplyError,
  TIKTOK_VARIABLES,
  type PostSourceType,
  type RecentPost,
  type SocialPlatform,
  type SocialPost,
} from './socialTypes';

interface PropertyOption {
  id: string;
  code: string;
  address: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: (post: SocialPost) => void;
  /** Editar una existente */
  post?: SocialPost | null;
  /** Desde la propiedad: la propiedad queda fija */
  fixedProperty?: PropertyOption | null;
}

const input =
  'w-full p-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100';

const showError = (error: unknown) => {
  const { title, message } = humanizeAxiosError(error);
  toastError(message ? `${title}: ${message}` : title);
};

const toDateInput = (iso: string | null | undefined) => (iso ? iso.slice(0, 10) : '');

const defaultSource = (p: SocialPlatform): PostSourceType =>
  p === 'TIKTOK' ? 'VIDEO' : p === 'WHATSAPP' ? 'WA_KEYWORD' : 'POST';

/** Alta / edición de una publicación con palabra clave (FB, IG, TikTok o WhatsApp). */
export default function SocialPostFormModal({ open, onClose, onSaved, post, fixedProperty }: Props) {
  const isEdit = !!post;
  const [platform, setPlatform] = useState<SocialPlatform>(post?.platform ?? 'FACEBOOK');
  const [sourceType, setSourceType] = useState<PostSourceType>(post?.sourceType ?? 'POST');
  const [url, setUrl] = useState(post?.permalink ?? '');
  const [externalPostId, setExternalPostId] = useState(post?.externalPostId ?? '');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [propertyId, setPropertyId] = useState(post?.propertyId ?? fixedProperty?.id ?? '');
  const [properties, setProperties] = useState<PropertyOption[]>([]);
  const [keywords, setKeywords] = useState<string[]>(post?.keywords ?? []);
  const [matchAny, setMatchAny] = useState(post?.matchAnyComment ?? false);
  const [autoReply, setAutoReply] = useState(post?.autoReplyEnabled ?? true);
  const [dmTemplate, setDmTemplate] = useState(post?.dmTemplate ?? '');
  const [replies, setReplies] = useState((post?.publicReplyVariants ?? []).join('\n'));
  const [startsAt, setStartsAt] = useState(toDateInput(post?.startsAt));
  const [endsAt, setEndsAt] = useState(toDateInput(post?.endsAt));
  const [isActive, setIsActive] = useState(post?.isActive ?? true);
  const [waChannel, setWaChannel] = useState(post?.waChannel ?? 'EMPRESA');
  const [saving, setSaving] = useState(false);
  const [recent, setRecent] = useState<RecentPost[] | null>(null);
  const [loadingRecent, setLoadingRecent] = useState(false);
  const [testText, setTestText] = useState('');
  const [testResult, setTestResult] = useState<Record<string, unknown> | null>(null);
  const dmRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open || fixedProperty) return;
    api
      .get('/properties')
      .then(({ data }) =>
        setProperties(
          (data as PropertyOption[]).map((p) => ({ id: p.id, code: p.code, address: p.address })).sort((a, b) => a.code.localeCompare(b.code)),
        ),
      )
      .catch(() => setProperties([]));
  }, [open, fixedProperty]);

  const dmError = useMemo(() => (platform === 'TIKTOK' ? null : dmTemplateError(dmTemplate)), [dmTemplate, platform]);
  const replyError = useMemo(
    () => (platform === 'TIKTOK' ? replies.split('\n').map(tiktokReplyError).find(Boolean) ?? null : null),
    [replies, platform],
  );
  const isWhatsapp = platform === 'WHATSAPP';
  const isTiktok = platform === 'TIKTOK';
  const supportsRecent = platform !== 'WHATSAPP';

  if (!open) return null;

  const changePlatform = (p: SocialPlatform) => {
    setPlatform(p);
    setSourceType(defaultSource(p));
    setRecent(null);
  };

  const insertVariable = (key: string) => {
    const el = dmRef.current;
    const token = `{${key}}`;
    if (!el) return setDmTemplate((t) => t + token);
    const start = el.selectionStart ?? dmTemplate.length;
    const end = el.selectionEnd ?? dmTemplate.length;
    const next = dmTemplate.slice(0, start) + token + dmTemplate.slice(end);
    setDmTemplate(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const loadRecent = async () => {
    setLoadingRecent(true);
    try {
      const { data } = await api.get('/social-posts/recent', { params: { platform } });
      setRecent(data);
    } catch (error) {
      showError(error);
    } finally {
      setLoadingRecent(false);
    }
  };

  const save = async () => {
    if (!propertyId) return toastError('Elige la propiedad de la publicación');
    if (dmError) return toastError(dmError);
    if (replyError) return toastError(replyError);
    setSaving(true);
    const body = {
      ...(isEdit ? {} : { platform, sourceType }),
      ...(isWhatsapp
        ? { externalPostId: sourceType === 'WA_KEYWORD' ? undefined : externalPostId.trim() || undefined }
        : externalPostId.trim()
          ? { externalPostId: externalPostId.trim(), url: url.trim() || undefined }
          : { url: url.trim() || undefined }),
      propertyId,
      keywords,
      matchAnyComment: matchAny,
      autoReplyEnabled: autoReply,
      dmTemplate: dmTemplate.trim() || null,
      publicReplyVariants: replies.split('\n').map((r) => r.trim()).filter(Boolean),
      startsAt: startsAt ? new Date(`${startsAt}T00:00:00-05:00`).toISOString() : null,
      endsAt: endsAt ? new Date(`${endsAt}T23:59:59-05:00`).toISOString() : null,
      isActive,
      ...(isWhatsapp ? { waChannel } : {}),
    };
    try {
      const { data } = isEdit ? await api.patch(`/social-posts/${post!.id}`, body) : await api.post('/social-posts', body);
      toastSuccess(isEdit ? 'Publicación actualizada' : 'Publicación registrada');
      onSaved(data);
    } catch (error) {
      showError(error);
    } finally {
      setSaving(false);
    }
  };

  const runTest = async () => {
    if (!testText.trim()) return;
    try {
      const { data } = await api.post('/social-posts/test-match', {
        platform,
        externalPostId: externalPostId || post?.externalPostId || undefined,
        text: testText,
      });
      setTestResult(data);
    } catch (error) {
      showError(error);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center overflow-y-auto p-4" role="dialog" aria-modal="true">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-3xl my-8">
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="text-lg font-semibold text-gray-800">{isEdit ? 'Editar publicación' : 'Nueva publicación con palabra clave'}</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="text-gray-500 hover:text-gray-700">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Plataforma y publicación */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Plataforma</label>
              <select className={input} value={platform} disabled={isEdit} onChange={(e) => changePlatform(e.target.value as SocialPlatform)}>
                {(Object.keys(PLATFORM_LABEL) as SocialPlatform[]).map((p) => (
                  <option key={p} value={p}>{PLATFORM_LABEL[p]}</option>
                ))}
              </select>
            </div>
            {isWhatsapp && (
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Tipo</label>
                <select className={input} value={sourceType} disabled={isEdit} onChange={(e) => setSourceType(e.target.value as PostSourceType)}>
                  {(['WA_KEYWORD', 'WA_STATUS', 'WA_CTWA_AD'] as PostSourceType[]).map((s) => (
                    <option key={s} value={s}>{SOURCE_LABEL[s]}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {!isWhatsapp ? (
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">URL de la publicación</label>
              <div className="flex gap-2">
                <input className={input} value={url} placeholder={platform === 'TIKTOK' ? 'https://www.tiktok.com/@cuenta/video/123…' : `https://www.${platform === 'FACEBOOK' ? 'facebook' : 'instagram'}.com/…`}
                  onChange={(e) => setUrl(e.target.value)} />
                {supportsRecent && (
                  <button type="button" onClick={loadRecent} disabled={loadingRecent}
                    className="shrink-0 border border-gray-300 rounded-md px-3 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-1">
                    <ListChecks size={16} /> {loadingRecent ? 'Cargando…' : 'Elegir de la página'}
                  </button>
                )}
              </div>
              <p className="text-xs text-gray-500 mt-1">
                El sistema obtiene el id de la publicación. La misma palabra clave puede usarse en otros posts: lo que define la propiedad es esta publicación.
              </p>
              {recent && (
                <div className="mt-2 max-h-56 overflow-y-auto border rounded-md divide-y">
                  {recent.length === 0 && <p className="p-3 text-sm text-gray-500">No hay publicaciones recientes.</p>}
                  {recent.map((r) => (
                    <button key={r.externalPostId} type="button" disabled={!!r.registeredFor}
                      onClick={() => { setExternalPostId(r.externalPostId); setUrl(r.permalink ?? ''); setRecent(null); }}
                      className="w-full text-left p-2 flex gap-3 items-center hover:bg-blue-50 disabled:opacity-50 disabled:hover:bg-transparent">
                      {r.thumbnail ? <img src={r.thumbnail} alt="" className="w-12 h-12 object-cover rounded" /> : <div className="w-12 h-12 bg-gray-100 rounded" />}
                      <div className="min-w-0">
                        <p className="text-sm text-gray-800 truncate">{r.text || '(sin texto)'}</p>
                        <p className="text-xs text-gray-500">
                          {r.createdAt ? new Date(r.createdAt).toLocaleDateString('es-EC') : ''}
                          {r.registeredFor ? ` · ya registrada en ${r.registeredFor}` : ''}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
              <button type="button" className="text-xs text-blue-600 hover:underline mt-2" onClick={() => setShowAdvanced((v) => !v)}>
                {showAdvanced ? 'Ocultar opciones avanzadas' : 'Opciones avanzadas (id de la publicación)'}
              </button>
              {showAdvanced && (
                <input className={`${input} mt-2`} value={externalPostId} placeholder="Id de la publicación (si ya lo conoces)" onChange={(e) => setExternalPostId(e.target.value)} />
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Línea de WhatsApp</label>
                <select className={input} value={waChannel ?? 'EMPRESA'} onChange={(e) => setWaChannel(e.target.value as 'EMPRESA' | 'ASESOR')}>
                  <option value="EMPRESA">Empresa (Cloud API)</option>
                  <option value="ASESOR">Asesor (Evolution)</option>
                </select>
              </div>
              {sourceType !== 'WA_KEYWORD' && (
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">{sourceType === 'WA_STATUS' ? 'Id del estado' : 'Id del anuncio (source_id)'}</label>
                  <input className={input} value={externalPostId} onChange={(e) => setExternalPostId(e.target.value)} />
                </div>
              )}
            </div>
          )}

          {/* Propiedad */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Propiedad</label>
            {fixedProperty ? (
              <p className="text-sm text-gray-800">{fixedProperty.code} – {fixedProperty.address}</p>
            ) : (
              <select className={input} value={propertyId} onChange={(e) => setPropertyId(e.target.value)}>
                <option value="">— Elige la propiedad —</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>{p.code} – {p.address}</option>
                ))}
              </select>
            )}
          </div>

          {/* Palabras clave */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Palabras clave</label>
            <KeywordChips value={keywords} onChange={setKeywords} placeholder="Ej: gualaceo, casa, lote (separadas por coma)" />
            <p className="text-xs text-gray-500 mt-1">Puedes poner varias palabras separadas por coma. El comentario se captará si trae cualquiera de ellas.</p>
            <label className="flex items-center gap-2 text-sm text-gray-700 mt-2">
              <input type="checkbox" checked={matchAny} onChange={(e) => setMatchAny(e.target.checked)} />
              Responder a cualquier comentario de esta publicación (aunque no traiga la palabra)
            </label>
          </div>

          {/* Mensajes (TikTok no permite DM a quien comenta: solo respuesta pública) */}
          {!isTiktok && (
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              {isWhatsapp ? 'Primera respuesta (ficha)' : 'Mensaje privado (DM)'} — solo texto
            </label>
            <div className="flex flex-wrap gap-1 mb-2">
              {DM_VARIABLES.map((v) => (
                <button key={v.key} type="button" onClick={() => insertVariable(v.key)}
                  className="text-xs px-2 py-0.5 rounded border border-gray-300 text-gray-600 hover:bg-gray-50">
                  {`{${v.key}}`} <span className="text-gray-400">{v.label}</span>
                </button>
              ))}
            </div>
            <textarea ref={dmRef} className={input} rows={4} maxLength={1000} value={dmTemplate} placeholder={DEFAULT_DM_HINT}
              onChange={(e) => setDmTemplate(e.target.value)} />
            <p className={`text-xs mt-1 ${dmError ? 'text-red-600' : 'text-gray-500'}`}>
              {dmError ?? 'Vacío = mensaje por defecto. Sin fotos, ubicación ni enlaces: los datos salen de la ficha y el cliente sigue por WhatsApp.'}
            </p>
          </div>
          )}

          {!isWhatsapp && (
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                {isTiktok
                  ? 'Respuestas públicas en TikTok (una por línea; se elige una al azar)'
                  : 'Respuestas públicas al comentario (una por línea; se elige una al azar)'}
              </label>
              {isTiktok && (
                <div className="flex flex-wrap gap-1 mb-2">
                  {TIKTOK_VARIABLES.map((v) => (
                    <button key={v.key} type="button" onClick={() => setReplies((r) => r + `{${v.key}}`)}
                      className="text-xs px-2 py-0.5 rounded border border-gray-300 text-gray-600 hover:bg-gray-50">
                      {`{${v.key}}`} <span className="text-gray-400">{v.label}</span>
                    </button>
                  ))}
                </div>
              )}
              <textarea className={input} rows={3} value={replies}
                placeholder={isTiktok
                  ? '¡Hola, {usuario}! Te pasamos toda la información por WhatsApp: escríbenos al link del perfil con el código {ref_code}'
                  : '¡Gracias por tu interés! Te escribimos por mensaje privado.\n¡Hola! Revisa tu bandeja, te enviamos la información.'}
                onChange={(e) => setReplies(e.target.value)} />
              {isTiktok && (
                <p className={`text-xs mt-1 ${replyError ? 'text-red-600' : 'text-gray-500'}`}>
                  {replyError ??
                    'TikTok no permite mensaje privado a quien comenta: se responde en público con el código del lead, sin enlaces. La persona escribe al WhatsApp del perfil con ese código y el agente la reconoce.'}
                </p>
              )}
            </div>
          )}

          {/* Vigencia y estado */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Desde</label>
              <input type="date" className={input} value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Hasta</label>
              <input type="date" className={input} value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={autoReply} onChange={(e) => setAutoReply(e.target.checked)} /> Responder automáticamente
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} /> Activa
            </label>
          </div>

          {/* Probar */}
          {(isEdit || externalPostId || isWhatsapp) && (
            <div className="border border-dashed border-gray-300 rounded-lg p-3">
              <p className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-1"><FlaskConical size={16} /> Probar un comentario</p>
              <div className="flex gap-2">
                <input className={input} placeholder="Ej: Gualaceo!" value={testText} onChange={(e) => setTestText(e.target.value)} />
                <button type="button" onClick={runTest} className="shrink-0 border border-blue-600 text-blue-600 rounded-md px-3 text-sm hover:bg-blue-50">Probar</button>
              </div>
              {isEdit === false && <p className="text-xs text-gray-500 mt-1">Guarda primero para probar con las palabras de esta publicación.</p>}
              {testResult && (
                <div className="mt-2 text-sm">
                  {testResult.propertyCode ? (
                    <>
                      <p className="text-green-700">✓ Coincide con {String(testResult.propertyCode)} ({String(testResult.via)})</p>
                      {testResult.dmPreview ? <p className="mt-1 p-2 bg-green-50 rounded whitespace-pre-line text-gray-700">{String(testResult.dmPreview)}</p> : null}
                    </>
                  ) : (testResult.ambiguousCodes as string[] | undefined)?.length ? (
                    <p className="text-yellow-700">Ambiguo: {(testResult.ambiguousCodes as string[]).join(', ')}. Se preguntará al cliente cuál le interesa.</p>
                  ) : (
                    <p className="text-gray-600">Sin coincidencia: este comentario no recibiría respuesta.</p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 px-6 py-4 border-t">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-gray-300 text-sm text-gray-700 hover:bg-gray-50">Cancelar</button>
          <button type="button" onClick={save} disabled={saving || !!dmError || !!replyError}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2 text-sm disabled:bg-blue-400">
            <Save size={16} /> {saving ? 'Guardando…' : 'Guardar publicación'}
          </button>
        </div>
      </div>
    </div>
  );
}
