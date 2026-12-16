import { useCallback, useEffect, useState } from 'react';
import { MessageCircle, QrCode, Save, Unlink } from 'lucide-react';
import Swal from 'sweetalert2';
import api, { humanizeAxiosError } from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { toastError, toastSuccess } from '../../../utils/alerts';
import EvolutionQrModal, { type EvolutionState } from '../../../components/whatsapp/EvolutionQrModal';

type BotMode = 'ON' | 'AFTER_HOURS' | 'OFF';

interface WhatsappLine {
  id: string;
  code: 'ADMIN' | 'EMPRESA' | 'ASESOR';
  provider: 'EVOLUTION' | 'CLOUD_API';
  evolutionInstance: string | null;
  phoneE164: string | null;
  displayName: string;
  ownerUserId: string | null;
  chatwootInboxId: number | null;
  botMode: BotMode;
  captureOutgoing: boolean;
  isActive: boolean;
}

interface UserOption {
  id: string;
  firstName: string;
  lastName: string;
}

const LINE_HELP: Record<WhatsappLine['code'], string> = {
  ADMIN: 'Evolution (instancia admin). Solo para administradores: aquí responde Polo. Los clientes NO se atienden por este número.',
  EMPRESA: 'WhatsApp Cloud API dentro de Chatwoot. Número comercial principal y único para avisos masivos.',
  ASESOR: 'Evolution (instancia asesor). Número actual del asesor: se captura todo y el bot se pausa si él responde.',
};

const CONNECTION_BADGE: Record<EvolutionState, { label: string; classes: string }> = {
  open: { label: 'Conectado', classes: 'bg-green-100 text-green-700' },
  connecting: { label: 'Conectando…', classes: 'bg-amber-100 text-amber-700' },
  close: { label: 'Desconectado', classes: 'bg-red-100 text-red-700' },
  not_found: { label: 'No existe en Evolution', classes: 'bg-red-100 text-red-700' },
  unknown: { label: 'Sin respuesta de Evolution', classes: 'bg-gray-100 text-gray-600' },
};

/** Qué deja de funcionar al desvincular cada línea (se muestra en la confirmación). */
const UNLINK_IMPACT: Record<WhatsappLine['code'], string> = {
  ADMIN: 'Polo dejará de responder y no saldrán los avisos al equipo por esta línea.',
  EMPRESA: 'Esta línea dejará de enviar y recibir mensajes.',
  ASESOR: 'Dejarán de capturarse los mensajes de este número y el agente IA no responderá por él.',
};

const BOT_MODE_LABEL:Record<BotMode, string> = {
  ON: 'Responde siempre',
  AFTER_HOURS: 'Solo fuera de horario',
  OFF: 'Apagado (solo captura)',
};

/** Configuración → Líneas de WhatsApp. Las claves nunca llegan al navegador; las líneas de Evolution se vinculan con QR. */
export default function WhatsappLinesSection() {
  const { can } = useAuth();
  const canEdit = can('configuration', 'edit');
  const [lines, setLines] = useState<WhatsappLine[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [evolutionConfigured, setEvolutionConfigured] = useState(false);
  const [connStates, setConnStates] = useState<Record<string, EvolutionState>>({});
  const [qrLine, setQrLine] = useState<WhatsappLine | null>(null);
  const [unlinkingId, setUnlinkingId] = useState<string | null>(null);

  const loadConnections = useCallback(async () => {
    try {
      const { data } = await api.get<{ configured: boolean; lines: { id: string; state: EvolutionState }[] }>(
        '/whatsapp-lines/connections',
        { _silent: true } as never,
      );
      setConnStates(Object.fromEntries(data.lines.map((l) => [l.id, l.state])));
    } catch {
      // No crítico: la tarjeta queda sin estado.
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [linesRes, usersRes] = await Promise.allSettled([
          api.get('/whatsapp-lines'),
          api.get('/users', { _silent: true } as never),
        ]);
        if (cancelled) return;
        if (linesRes.status === 'fulfilled') {
          setLines(linesRes.value.data.lines ?? []);
          const configured = Boolean(linesRes.value.data.evolutionConfigured);
          setEvolutionConfigured(configured);
          if (configured) void loadConnections();
        }
        if (usersRes.status === 'fulfilled') setUsers(usersRes.value.data ?? []);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadConnections]);

  const disconnect = async (line: WhatsappLine) => {
    const { isConfirmed } = await Swal.fire({
      icon: 'warning',
      titleText: `¿Desvincular el WhatsApp de ${line.displayName}?`,
      text:
        `${UNLINK_IMPACT[line.code]} La instancia y su configuración se conservan en Evolution; ` +
        'para volver a usarla hay que generar un QR nuevo y escanearlo.',
      showCancelButton: true,
      confirmButtonText: 'Desvincular',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#dc2626',
      focusCancel: true,
    });
    if (!isConfirmed) return;
    setUnlinkingId(line.id);
    try {
      const { data } = await api.post<{ state: EvolutionState }>(`/whatsapp-lines/${line.id}/disconnect`);
      setConnStates((prev) => ({ ...prev, [line.id]: data.state }));
      toastSuccess(`WhatsApp de ${line.displayName} desvinculado`);
    } catch (error) {
      // Solo el mensaje: el título de humanizeAxiosError habla de "subir archivo".
      toastError(humanizeAxiosError(error).message || 'No se pudo desvincular la línea');
      void loadConnections();
    } finally {
      setUnlinkingId(null);
    }
  };

  const patchLocal = (id: string, changes: Partial<WhatsappLine>) =>
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...changes } : l)));

  const save = async (line: WhatsappLine) => {
    setSavingId(line.id);
    try {
      const { data } = await api.patch(`/whatsapp-lines/${line.id}`, {
        displayName: line.displayName,
        phoneE164: line.phoneE164 || null,
        ownerUserId: line.ownerUserId || null,
        chatwootInboxId: line.chatwootInboxId ? Number(line.chatwootInboxId) : null,
        botMode: line.botMode,
        captureOutgoing: line.captureOutgoing,
        isActive: line.isActive,
      });
      patchLocal(line.id, data);
      toastSuccess(`Línea ${line.displayName} guardada`);
    } catch (error) {
      const { title, message } = humanizeAxiosError(error);
      toastError(message ? `${title}: ${message}` : title);
    } finally {
      setSavingId(null);
    }
  };

  if (loading) return <p className="text-sm text-gray-500">Cargando líneas de WhatsApp…</p>;
  if (!lines.length) return <p className="text-sm text-gray-500">No hay líneas de WhatsApp configuradas.</p>;

  const input =
    'w-full p-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100';

  return (
    <div>
      <h3 className="text-lg font-semibold text-gray-800 mb-1 pb-2 border-b flex items-center gap-2">
        <MessageCircle size={20} /> Líneas de WhatsApp
      </h3>
      <p className="text-xs text-gray-500 mb-4">
        Las instancias de Evolution se crean y configuran en Evolution; aquí solo se vinculan con el QR (también
        desde el aviso de WhatsApp del encabezado). La API Key de Evolution vive en el .env del backend y no llega
        al navegador.
        {!evolutionConfigured && ' Para ver el estado y generar el QR, define EVOLUTION_API_URL y EVOLUTION_API_KEY en el backend.'}
      </p>

      <div className="space-y-5">
        {lines.map((line) => (
          <div key={line.id} className="border border-gray-200 rounded-lg p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <span className="font-semibold text-gray-800">{line.displayName}</span>
                <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                  {line.code} · {line.provider === 'EVOLUTION' ? `Evolution (${line.evolutionInstance})` : 'Cloud API'}
                </span>
                {line.provider === 'EVOLUTION' && evolutionConfigured && connStates[line.id] && (
                  <span
                    className={`ml-2 text-xs px-2 py-0.5 rounded-full ${CONNECTION_BADGE[connStates[line.id]].classes}`}
                  >
                    {CONNECTION_BADGE[connStates[line.id]].label}
                  </span>
                )}
              </div>
              {line.provider === 'EVOLUTION' && line.evolutionInstance && canEdit && evolutionConfigured && (
                <button
                  type="button"
                  onClick={() => setQrLine(line)}
                  disabled={connStates[line.id] === 'open' || connStates[line.id] === 'not_found'}
                  title={connStates[line.id] === 'open' ? 'La línea ya está conectada' : undefined}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm text-white bg-green-600 hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
                >
                  <QrCode size={16} />
                  Conectar / Generar QR
                </button>
              )}
              {line.provider === 'EVOLUTION' &&
                line.evolutionInstance &&
                canEdit &&
                evolutionConfigured &&
                (connStates[line.id] === 'open' || connStates[line.id] === 'connecting') && (
                  <button
                    type="button"
                    onClick={() => void disconnect(line)}
                    disabled={unlinkingId === line.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm text-red-600 border border-red-300 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Unlink size={16} />
                    {unlinkingId === line.id ? 'Desvinculando…' : 'Desvincular'}
                  </button>
                )}
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={line.isActive}
                  disabled={!canEdit}
                  onChange={(e) => patchLocal(line.id, { isActive: e.target.checked })}
                />
                Activa
              </label>
            </div>
            <p className="text-xs text-gray-500 mb-3">{LINE_HELP[line.code]}</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Nombre visible</label>
                <input
                  className={input}
                  value={line.displayName}
                  disabled={!canEdit}
                  onChange={(e) => patchLocal(line.id, { displayName: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Número (+593…)</label>
                <input
                  className={input}
                  value={line.phoneE164 ?? ''}
                  placeholder="+593999999999"
                  disabled={!canEdit}
                  onChange={(e) => patchLocal(line.id, { phoneE164: e.target.value })}
                />
              </div>
              {line.code !== 'ADMIN' && (
              <>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Asesor dueño de la línea</label>
                <select
                  className={input}
                  value={line.ownerUserId ?? ''}
                  disabled={!canEdit}
                  onChange={(e) => patchLocal(line.id, { ownerUserId: e.target.value || null })}
                >
                  <option value="">— Avisar a los administradores —</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.firstName} {u.lastName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">ID de bandeja en Chatwoot</label>
                <input
                  className={input}
                  type="number"
                  min={1}
                  value={line.chatwootInboxId ?? ''}
                  placeholder="Ej: 12"
                  disabled={!canEdit}
                  onChange={(e) =>
                    patchLocal(line.id, { chatwootInboxId: e.target.value ? Number(e.target.value) : null })
                  }
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Agente IA en esta línea</label>
                <select
                  className={input}
                  value={line.botMode}
                  disabled={!canEdit}
                  onChange={(e) => patchLocal(line.id, { botMode: e.target.value as BotMode })}
                >
                  {(Object.keys(BOT_MODE_LABEL) as BotMode[]).map((m) => (
                    <option key={m} value={m}>
                      {BOT_MODE_LABEL[m]}
                    </option>
                  ))}
                </select>
              </div>
              {line.provider === 'EVOLUTION' && (
                <label className="flex items-center gap-2 text-sm text-gray-700 mt-5">
                  <input
                    type="checkbox"
                    checked={line.captureOutgoing}
                    disabled={!canEdit}
                    onChange={(e) => patchLocal(line.id, { captureOutgoing: e.target.checked })}
                  />
                  Guardar también los mensajes que se envían desde el celular
                </label>
              )}
              </>
              )}
            </div>

            {canEdit && (
              <div className="flex justify-end mt-3">
                <button
                  type="button"
                  onClick={() => save(line)}
                  disabled={savingId === line.id}
                  className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2 text-sm disabled:bg-blue-400"
                >
                  <Save size={16} />
                  {savingId === line.id ? 'Guardando…' : 'Guardar línea'}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {qrLine && (
        <EvolutionQrModal
          lineId={qrLine.id}
          lineName={qrLine.displayName}
          onClose={() => setQrLine(null)}
          onConnected={() => void loadConnections()}
        />
      )}
    </div>
  );
}
