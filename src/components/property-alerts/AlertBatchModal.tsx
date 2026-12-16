import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Ban, Bot, ChevronDown, Clock, Pencil, RefreshCw, Search, Send, X } from 'lucide-react';
import api, { humanizeAxiosError } from '../../services/api';
import { alertConfirm, toastError, toastSuccess } from '../../utils/alerts';
import {
  EXCLUSION_LABELS,
  LEVELS,
  LEVEL_LABELS,
  LEVEL_STYLES,
  MAX_ALERT_CHARS,
  STATUS_LABELS,
  STATUS_STYLES,
  formatDateTime,
  formatWhen,
  renderPreview,
  type AlertBatchDetail,
  type AlertCandidate,
  type AlertPreview,
  type MatchLevel,
  type SendAlertResult,
} from './alertTypes';

const showError = (error: unknown) => {
  const { title, message } = humanizeAxiosError(error);
  toastError(message ? `${title}: ${message}` : title);
};

type Props =
  | { mode: 'send'; propertyId: string; onClose: () => void; onSent: (result: SendAlertResult) => void }
  | {
      mode: 'view';
      propertyId: string;
      batchId: string;
      canNotify: boolean;
      onClose: () => void;
      onChanged: () => void;
      onSendNew: () => void;
    };

/** Burbuja de WhatsApp: foto, texto y botones de la plantilla. */
function WhatsappBubble({ imageUrl, text, buttons }: { imageUrl: string | null; text: string; buttons: string[] }) {
  return (
    <div className="bg-[#e5ddd5] rounded-xl p-3">
      <div className="max-w-sm bg-white rounded-lg shadow-sm overflow-hidden">
        {imageUrl ? (
          <img src={imageUrl} alt="Foto de la propiedad" className="w-full h-40 object-cover" />
        ) : (
          <div className="w-full h-24 bg-gray-100 flex items-center justify-center text-xs text-gray-500">Imagen de respaldo (logo)</div>
        )}
        <p className="px-3 py-2 text-sm text-gray-800 whitespace-pre-line">{text}</p>
        <div className="border-t divide-y">
          {buttons.map((b) => (
            <div key={b} className="py-2 text-center text-sm text-sky-600 font-medium">
              {b}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AlertBatchModal(props: Props) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/40" onClick={props.onClose} role="dialog" aria-modal="true" aria-label="Aviso a interesados">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
        {props.mode === 'send' ? <SendView {...props} /> : <ReadOnlyView {...props} />}
      </div>
    </div>
  );
}

function Header({ title, subtitle, onClose }: { title: string; subtitle?: string; onClose: () => void }) {
  return (
    <div className="flex items-start justify-between px-6 py-4 border-b">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
        {subtitle && <p className="text-sm text-gray-500">{subtitle}</p>}
      </div>
      <button type="button" onClick={onClose} className="p-1 rounded hover:bg-gray-100" aria-label="Cerrar">
        <X size={20} />
      </button>
    </div>
  );
}

// ── Envío ─────────────────────────────────────────────────────────────────────────────

function SendView({ propertyId, onClose, onSent }: Extract<Props, { mode: 'send' }>) {
  const [preview, setPreview] = useState<AlertPreview | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [aiGenerated, setAiGenerated] = useState(true);
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<Record<MatchLevel, boolean>>({ ALTO: true, MEDIO: false, BAJO: false });
  const [search, setSearch] = useState('');
  const [regenerating, setRegenerating] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .get<AlertPreview>(`/properties/${propertyId}/alerts/preview`)
      .then(({ data }) => {
        if (cancelled) return;
        setPreview(data);
        setText(data.message.text);
        setAiGenerated(data.message.aiGenerated);
        // Por defecto: todos los de interés ALTO.
        setSelected(new Set(data.groups.ALTO.map((c) => c.clientId)));
      })
      .catch((error) => {
        if (cancelled) return;
        const { title, message } = humanizeAxiosError(error);
        setLoadError(message || title);
      });
    return () => {
      cancelled = true;
    };
  }, [propertyId]);

  const all = useMemo(() => (preview ? LEVELS.flatMap((l) => preview.groups[l]) : []), [preview]);
  const counts = useMemo(() => {
    const c: Record<MatchLevel, number> = { ALTO: 0, MEDIO: 0, BAJO: 0 };
    for (const x of all) if (selected.has(x.clientId)) c[x.level] += 1;
    return c;
  }, [all, selected]);
  const total = counts.ALTO + counts.MEDIO + counts.BAJO;
  const restricted = all.filter((c) => selected.has(c.clientId) && c.restrictedUntil);
  const q = search.trim().toLowerCase();
  const textError = text.trim().length < 20 ? 'El mensaje es muy corto.' : text.length > MAX_ALERT_CHARS ? `Máximo ${MAX_ALERT_CHARS} caracteres.` : null;

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleGroup = (level: MatchLevel, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      for (const c of preview?.groups[level] ?? []) {
        if (on) next.add(c.clientId);
        else next.delete(c.clientId);
      }
      return next;
    });

  const regenerate = async () => {
    setRegenerating(true);
    try {
      const { data } = await api.post<{ text: string; aiGenerated: boolean }>(`/properties/${propertyId}/alerts/message/regenerate`);
      setText(data.text);
      setAiGenerated(data.aiGenerated);
      setEditing(false);
    } catch (error) {
      showError(error);
    } finally {
      setRegenerating(false);
    }
  };

  const send = async () => {
    if (!preview || !total || textError) return;
    if (preview.lastBatch) {
      const ok = await alertConfirm(
        'Este aviso ya se envió',
        `Se envió el ${formatDateTime(preview.lastBatch.createdAt)}. Solo se enviará a los nuevos interesados seleccionados (${total}). ¿Continuar?`,
      );
      if (!ok.isConfirmed) return;
    }
    setSending(true);
    try {
      const { data } = await api.post<SendAlertResult>(`/properties/${propertyId}/alerts/send`, {
        messageText: text,
        clientIds: all.filter((c) => selected.has(c.clientId)).map((c) => c.clientId),
      });
      const n = `${data.total} cliente${data.total === 1 ? '' : 's'}`;
      toastSuccess(data.immediate ? `✅ Aviso enviado a ${n} interesados.` : `⏰ Aviso programado para ${formatWhen(data.firstAt)} (${n}).`);
      onSent(data);
    } catch (error) {
      showError(error);
    } finally {
      setSending(false);
    }
  };

  if (loadError) {
    return (
      <>
        <Header title="Enviar aviso a interesados" onClose={onClose} />
        <div className="p-6 text-sm text-red-700 flex items-center gap-2">
          <AlertTriangle size={18} /> {loadError}
        </div>
      </>
    );
  }
  if (!preview) {
    return (
      <>
        <Header title="Enviar aviso a interesados" onClose={onClose} />
        <div className="p-10 text-center text-sm text-gray-500">Preparando el mensaje y los interesados…</div>
      </>
    );
  }

  const nothingLeft = all.length === 0;
  return (
    <>
      <Header
        title={`Enviar aviso a interesados · ${preview.property.code}`}
        subtitle="Por WhatsApp de la empresa (plantilla aprobada por Meta). Solo a clientes con interés en esta propiedad."
        onClose={onClose}
      />
      <div className="flex-1 overflow-y-auto grid md:grid-cols-2 gap-6 p-6">
        {/* Mensaje */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-medium text-gray-900">Mensaje</h3>
            <span className="text-xs inline-flex items-center gap-1 text-gray-500">
              {aiGenerated && !editing ? <><Bot size={14} /> Redactado por la IA con los datos de la ficha</> : <><Pencil size={14} /> Texto editado</>}
            </span>
          </div>
          <WhatsappBubble
            imageUrl={preview.message.imageUrl}
            text={renderPreview(preview.message.previewFor, text)}
            buttons={preview.message.buttons}
          />
          {preview.message.previewFor && <p className="text-xs text-gray-500">Así lo verá {preview.message.previewFor} (cada cliente recibe su nombre).</p>}
          <div>
            <textarea
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setEditing(true);
              }}
              rows={5}
              className="w-full border rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500"
              aria-label="Texto del aviso"
            />
            <div className="flex items-center justify-between text-xs mt-1">
              <span className={textError ? 'text-red-600' : 'text-gray-500'}>
                {textError ?? 'Solo datos de la ficha, sin enlaces. Al enviar se vuelve a validar.'}
              </span>
              <span className={text.length > MAX_ALERT_CHARS ? 'text-red-600' : 'text-gray-500'}>
                {text.length}/{MAX_ALERT_CHARS}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={regenerate}
            disabled={regenerating}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-sm border rounded-lg hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw size={16} className={regenerating ? 'animate-spin' : ''} /> Regenerar con IA
          </button>
        </section>

        {/* Destinatarios */}
        <section className="space-y-3">
          <h3 className="font-medium text-gray-900">Destinatarios</h3>
          {preview.lastBatch && (
            <p className="text-xs bg-sky-50 text-sky-800 rounded-lg p-2">
              Ya se envió un aviso el {formatDateTime(preview.lastBatch.createdAt)}. Aquí solo aparecen los interesados que aún no lo recibieron.
            </p>
          )}
          {nothingLeft ? (
            <p className="text-sm text-gray-600 bg-gray-50 rounded-lg p-3">
              {preview.lastBatch ? 'Ya se avisó a todos los interesados de esta propiedad.' : 'Esta propiedad todavía no tiene clientes interesados.'}
            </p>
          ) : (
            <>
              <div className="relative">
                <Search size={16} className="absolute left-2 top-2.5 text-gray-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar cliente"
                  className="w-full pl-8 pr-2 py-2 border rounded-lg text-sm"
                />
              </div>
              {LEVELS.map((level) => {
                const items = preview.groups[level];
                if (!items.length) return null;
                const visible = q ? items.filter((c) => c.name.toLowerCase().includes(q)) : items;
                const allOn = items.every((c) => selected.has(c.clientId));
                return (
                  <div key={level} className="border rounded-lg">
                    <div className="flex items-center justify-between px-3 py-2 bg-gray-50 rounded-t-lg">
                      <label className="flex items-center gap-2 text-sm font-medium">
                        <input type="checkbox" checked={allOn} onChange={(e) => toggleGroup(level, e.target.checked)} />
                        <span className={`px-2 py-0.5 rounded-full text-xs ${LEVEL_STYLES[level]}`}>{LEVEL_LABELS[level]}</span>
                        <span className="text-gray-500">({counts[level]}/{items.length})</span>
                      </label>
                      <button type="button" onClick={() => setOpen((o) => ({ ...o, [level]: !o[level] }))} className="p-1" aria-label="Mostrar u ocultar">
                        <ChevronDown size={16} className={open[level] ? 'rotate-180 transition' : 'transition'} />
                      </button>
                    </div>
                    {(open[level] || !!q) && (
                      <ul className="max-h-56 overflow-y-auto divide-y">
                        {visible.map((c) => (
                          <CandidateRow key={c.clientId} c={c} checked={selected.has(c.clientId)} onToggle={() => toggle(c.clientId)} />
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </>
          )}
          {preview.excluded.length > 0 && (
            <details className="border rounded-lg">
              <summary className="px-3 py-2 text-sm text-gray-600 cursor-pointer">Excluidos ({preview.excluded.length})</summary>
              <ul className="max-h-40 overflow-y-auto divide-y">
                {preview.excluded.map((c) => (
                  <li key={c.clientId} className="px-3 py-2 text-sm text-gray-400 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2">
                      <Ban size={14} /> {c.name}
                    </span>
                    <span className="text-xs">{EXCLUSION_LABELS[c.excludedReason ?? ''] ?? c.excludedReason}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      </div>

      <div className="border-t px-6 py-4 space-y-2">
        {(!preview.schedule.immediate || restricted.length > 0) && total > 0 && (
          <p className="text-xs text-amber-800 bg-amber-50 rounded-lg p-2 flex items-start gap-2">
            <Clock size={14} className="mt-0.5 shrink-0" />
            <span>
              {!preview.schedule.immediate && <>Fuera del horario de envío: se programará para <b>{formatWhen(preview.schedule.firstAt)}</b>. </>}
              {restricted.length > 0 && (
                <>
                  {restricted.length} cliente{restricted.length === 1 ? ' tiene' : 's tienen'} restricciones de contacto y {restricted.length === 1 ? 'lo recibirá' : 'lo recibirán'} cuando lo permitan (p. ej. {formatWhen(restricted[0].restrictedUntil!)}).
                </>
              )}
            </span>
          </p>
        )}
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-gray-700">
            Se enviará a <b>{total} cliente{total === 1 ? '' : 's'}</b>
            {total > 0 && (
              <span className="text-gray-500">
                {' '}
                ({LEVELS.filter((l) => counts[l]).map((l) => `${counts[l]} ${l.toLowerCase()}`).join(', ')})
              </span>
            )}
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm border rounded-lg hover:bg-gray-50">
              Cancelar
            </button>
            <button
              type="button"
              onClick={send}
              disabled={!total || !!textError || sending}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              <Send size={16} /> {sending ? 'Enviando…' : 'Enviar'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

function CandidateRow({ c, checked, onToggle }: { c: AlertCandidate; checked: boolean; onToggle: () => void }) {
  return (
    <li className="px-3 py-2 text-sm">
      <label className="flex items-start gap-2 cursor-pointer">
        <input type="checkbox" checked={checked} onChange={onToggle} className="mt-1" />
        <span className="flex-1 min-w-0">
          <span className="flex items-center justify-between gap-2">
            <span className="font-medium text-gray-800 truncate">{c.name}</span>
            <span className="text-xs text-gray-500 shrink-0">{c.score} pts</span>
          </span>
          <span className="block text-xs text-gray-500 truncate" title={c.explanation}>
            {c.phoneMasked} · {c.explanation}
          </span>
          {c.preference === 'REQUESTED' && <span className="text-xs text-emerald-700">Pidió que le avisemos</span>}
          {c.restrictedUntil && <span className="block text-xs text-amber-700">Lo recibirá {formatWhen(c.restrictedUntil)} (restricción de contacto)</span>}
        </span>
      </label>
    </li>
  );
}

// ── Solo lectura (lo que se envió) ────────────────────────────────────────────────────

function ReadOnlyView({ propertyId, batchId, canNotify, onClose, onChanged, onSendNew }: Extract<Props, { mode: 'view' }>) {
  const [batch, setBatch] = useState<AlertBatchDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .get<AlertBatchDetail>(`/properties/${propertyId}/alerts/batches/${batchId}`)
      .then(({ data }) => {
        if (!cancelled) setBatch(data);
      })
      .catch((error) => {
        if (cancelled) return;
        const { title, message } = humanizeAxiosError(error);
        setLoadError(message || title);
      });
    return () => {
      cancelled = true;
    };
  }, [propertyId, batchId, reload]);

  const cancelScheduled = async () => {
    const ok = await alertConfirm('¿Cancelar los avisos programados?', 'Los avisos que ya salieron no se pueden cancelar.');
    if (!ok.isConfirmed) return;
    setCancelling(true);
    try {
      const { data } = await api.post<{ cancelled: number }>(`/properties/${propertyId}/alerts/batches/${batchId}/cancel`);
      toastSuccess(`Se cancelaron ${data.cancelled} aviso(s) programado(s).`);
      setReload((r) => r + 1);
      onChanged();
    } catch (error) {
      showError(error);
    } finally {
      setCancelling(false);
    }
  };

  if (loadError || !batch) {
    return (
      <>
        <Header title="Aviso enviado" onClose={onClose} />
        <div className={`p-10 text-center text-sm ${loadError ? 'text-red-700' : 'text-gray-500'}`}>{loadError ?? 'Cargando…'}</div>
      </>
    );
  }

  const recipients = batch.alerts.filter((a) => a.status !== 'SKIPPED');
  const excluded = batch.alerts.filter((a) => a.status === 'SKIPPED');
  const replied = batch.alerts.filter((a) => a.status === 'REPLIED' || a.status === 'DECLINED').length;
  const scheduled = batch.alerts.filter((a) => a.status === 'SCHEDULED').length;
  const who = batch.trigger === 'AUTO_PUBLISH' ? 'Envío automático' : batch.sentBy ? `${batch.sentBy.firstName} ${batch.sentBy.lastName}` : '—';

  return (
    <>
      <Header title="Aviso a interesados" subtitle={`${formatDateTime(batch.createdAt)} · ${who}`} onClose={onClose} />
      <div className="flex-1 overflow-y-auto grid md:grid-cols-2 gap-6 p-6">
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-medium text-gray-900">Mensaje enviado</h3>
            <span className="text-xs inline-flex items-center gap-1 text-gray-500">
              {batch.aiGenerated ? <><Bot size={14} /> Generado por la IA</> : <><Pencil size={14} /> Editado por un usuario</>}
            </span>
          </div>
          <WhatsappBubble imageUrl={batch.imageUrl} text={batch.preview} buttons={batch.buttons} />
          <div className="grid grid-cols-2 gap-2 text-sm">
            <Stat label="Destinatarios" value={batch.total} />
            <Stat label="Enviados" value={batch.sent} />
            <Stat label="Fallidos" value={batch.failed} />
            <Stat label="Respondieron" value={replied} />
            {scheduled > 0 && <Stat label="Programados" value={scheduled} />}
            {batch.cancelledAt && <Stat label="Cancelado" value={formatDateTime(batch.cancelledAt)} />}
          </div>
        </section>
        <section className="space-y-3">
          <h3 className="font-medium text-gray-900">Destinatarios ({recipients.length})</h3>
          <ul className="border rounded-lg divide-y max-h-80 overflow-y-auto">
            {recipients.map((a) => (
              <li key={a.id} className="px-3 py-2 text-sm flex items-start justify-between gap-2">
                <span className="min-w-0">
                  <span className="font-medium text-gray-800 block truncate">{a.client.name}</span>
                  <span className="text-xs text-gray-500">
                    {a.client.phoneMasked} · <span className={`px-1.5 rounded ${LEVEL_STYLES[a.matchLevel]}`}>{a.matchLevel.toLowerCase()}</span>
                    {a.status === 'SCHEDULED' && a.scheduledAt && <> · Programado: {formatWhen(a.scheduledAt)}</>}
                    {a.status === 'FAILED' && a.errorReason && <span className="text-red-600"> · {a.errorReason}</span>}
                  </span>
                </span>
                <span className={`px-2 py-0.5 rounded-full text-xs shrink-0 ${STATUS_STYLES[a.status]}`}>{STATUS_LABELS[a.status]}</span>
              </li>
            ))}
          </ul>
          {excluded.length > 0 && (
            <details className="border rounded-lg">
              <summary className="px-3 py-2 text-sm text-gray-600 cursor-pointer">Excluidos ({excluded.length})</summary>
              <ul className="divide-y">
                {excluded.map((a) => (
                  <li key={a.id} className="px-3 py-2 text-sm text-gray-400 flex justify-between gap-2">
                    <span>{a.client.name}</span>
                    <span className="text-xs">{EXCLUSION_LABELS[a.skipReason ?? ''] ?? a.skipReason}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      </div>
      <div className="border-t px-6 py-4 flex justify-end gap-2">
        {canNotify && scheduled > 0 && !batch.cancelledAt && (
          <button type="button" onClick={cancelScheduled} disabled={cancelling} className="px-4 py-2 text-sm border border-red-300 text-red-700 rounded-lg hover:bg-red-50 disabled:opacity-50">
            Cancelar programados
          </button>
        )}
        {canNotify && (
          <button type="button" onClick={onSendNew} className="px-4 py-2 text-sm border rounded-lg hover:bg-gray-50">
            Enviar a nuevos interesados
          </button>
        )}
        <button type="button" onClick={onClose} className="px-4 py-2 text-sm bg-gray-800 text-white rounded-lg hover:bg-gray-900">
          Cerrar
        </button>
      </div>
    </>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="bg-gray-50 rounded-lg px-3 py-2">
      <div className="text-xs text-gray-500">{label}</div>
      <div className="font-semibold text-gray-900">{value}</div>
    </div>
  );
}
