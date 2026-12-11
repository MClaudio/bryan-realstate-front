import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ExternalLink, RefreshCw, Sparkles } from 'lucide-react';
import api, { humanizeAxiosError } from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { toastError, toastSuccess } from '../../../utils/alerts';
import { formatDateTime } from '../../../utils/leadLabels';
import { formatUsd, OPENAI_USAGE_EVENT, type OpenAiUsageSummary } from '../../../utils/openaiUsage';

const BILLING_URL = 'https://platform.openai.com/settings/organization/billing/overview';

/** Configuración → Integraciones: saldo estimado y gasto del mes de OpenAI. */
export default function OpenAiBalanceCard() {
  const { can } = useAuth();
  const canEdit = can('configuration', 'edit');
  const [usage, setUsage] = useState<OpenAiUsageSummary | null>(null);
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const publish = (data: OpenAiUsageSummary) => {
    setUsage(data);
    window.dispatchEvent(new CustomEvent(OPENAI_USAGE_EVENT, { detail: data }));
  };

  const fail = (error: unknown) => {
    const { message } = humanizeAxiosError(error);
    toastError(message);
  };

  const load = useCallback(async (refresh = false) => {
    setLoading(true);
    try {
      const { data } = await api.get('/ai/usage', { params: refresh ? { refresh: 1 } : undefined });
      publish(data as OpenAiUsageSummary);
    } catch (error) {
      fail(error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/ai/balance', { balanceUsd: Number(amount) });
      publish(data as OpenAiUsageSummary);
      setAmount('');
      toastSuccess('Saldo guardado');
    } catch (error) {
      fail(error);
    } finally {
      setSaving(false);
    }
  };

  const balance = usage?.balance ?? null;
  const status = !usage
    ? null
    : !usage.billingAvailable
      ? { text: 'Falta OPENAI_ADMIN_KEY en el backend', tone: 'text-yellow-600' }
      : usage.error
        ? { text: `Error: ${usage.error}`, tone: 'text-red-600' }
        : { text: 'Conectado con OpenAI', tone: 'text-green-600' };

  return (
    <div className="border border-gray-200 rounded-lg p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h4 className="font-semibold text-gray-800 flex items-center gap-2"><Sparkles size={18} /> Saldo de OpenAI</h4>
        <button type="button" onClick={() => load(true)} disabled={loading} className="border border-gray-300 px-3 py-1.5 rounded-lg text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-1 disabled:opacity-50">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Actualizar saldo
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <p className="text-sm text-gray-500">Saldo estimado</p>
          <p className="text-2xl font-semibold text-gray-800">{balance ? formatUsd(balance.estimatedUsd) : 'No disponible'}</p>
          <p className="text-xs text-gray-500">
            {balance
              ? `${formatUsd(balance.recordedUsd)} anotados el ${formatDateTime(balance.recordedAt)}`
              : 'Todavía no se ha anotado un saldo.'}
          </p>
          {balance?.stale && <p className="text-xs text-yellow-600">Sin actualizar desde {formatDateTime(balance.syncedAt)}.</p>}
        </div>
        <div>
          <p className="text-sm text-gray-500">Gasto de este mes</p>
          <p className="text-2xl font-semibold text-gray-800">{usage?.spentUsd != null ? formatUsd(usage.spentUsd) : 'N/D'}</p>
          <p className="text-xs text-gray-500">
            {usage?.limitUsd != null && `Límite mensual: ${formatUsd(usage.limitUsd)}. `}
            {usage?.spentUsd != null && `Consultado: ${formatDateTime(usage.fetchedAt)}`}
          </p>
          {status && <p className={`text-xs ${status.tone}`}>{status.text}</p>}
        </div>
      </div>

      {canEdit && (
        <form onSubmit={save} className="flex flex-wrap items-end gap-2">
          <label className="text-sm text-gray-700">
            Saldo actual en OpenAI (USD)
            <input
              type="number"
              min="0"
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="block mt-1 w-44 p-2 border border-gray-300 rounded-md"
              placeholder="25.00"
            />
          </label>
          <button type="submit" disabled={saving || !usage?.billingAvailable} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed">
            {saving ? 'Guardando…' : 'Guardar saldo'}
          </button>
        </form>
      )}

      <p className="text-xs text-gray-500">
        OpenAI no entrega el saldo por API: es una estimación a partir del último saldo anotado, y el gasto puede tardar en reflejarse.
        Vuelve a anotarlo después de cada recarga.{' '}
        <a href={BILLING_URL} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline inline-flex items-center gap-1">
          Ver saldo en OpenAI <ExternalLink size={12} />
        </a>
      </p>
    </div>
  );
}
