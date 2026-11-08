import { useEffect, useState } from 'react';
import { MessageCircle, Save } from 'lucide-react';
import api, { humanizeAxiosError } from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { toastError, toastSuccess } from '../../../utils/alerts';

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

const BOT_MODE_LABEL: Record<BotMode, string> = {
  ON: 'Responde siempre',
  AFTER_HOURS: 'Solo fuera de horario',
  OFF: 'Apagado (solo captura)',
};

/** Configuración → Líneas de WhatsApp (sin claves: apikey y tokens viven en n8n). */
export default function WhatsappLinesSection() {
  const { can } = useAuth();
  const canEdit = can('configuration', 'edit');
  const [lines, setLines] = useState<WhatsappLine[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [linesRes, usersRes] = await Promise.allSettled([
          api.get('/whatsapp-lines'),
          api.get('/users', { _silent: true } as never),
        ]);
        if (cancelled) return;
        if (linesRes.status === 'fulfilled') setLines(linesRes.value.data.lines ?? []);
        if (usersRes.status === 'fulfilled') setUsers(usersRes.value.data ?? []);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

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
        Las claves de Evolution y de WhatsApp Cloud API no se guardan aquí: viven en las credenciales de n8n.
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
              </div>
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
    </div>
  );
}
