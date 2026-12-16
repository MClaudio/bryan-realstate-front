import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { formatDateTime } from '../../utils/leadLabels';
import { formatUsd, OPENAI_USAGE_EVENT, type OpenAiUsageSummary } from '../../utils/openaiUsage';

const REFRESH_MS = 10 * 60 * 1000;

/** Saldo estimado de OpenAI (o gasto del mes) en el header. Solo con acceso a Configuración. */
export const OpenAiCreditBadge = () => {
  const { can } = useAuth();
  const allowed = can('configuration', 'access');
  const [usage, setUsage] = useState<OpenAiUsageSummary | null>(null);

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    const load = async () => {
      try {
        const res = await api.get('/ai/usage');
        if (!cancelled) setUsage(res.data as OpenAiUsageSummary);
      } catch {
        // non-critical
      }
    };
    const onChange = (event: Event) => setUsage((event as CustomEvent<OpenAiUsageSummary>).detail);
    load();
    const id = window.setInterval(load, REFRESH_MS);
    window.addEventListener(OPENAI_USAGE_EVENT, onChange);
    return () => {
      cancelled = true;
      window.clearInterval(id);
      window.removeEventListener(OPENAI_USAGE_EVENT, onChange);
    };
  }, [allowed]);

  if (!allowed || !usage || !usage.aiEnabled) return null;

  const { balance, spentUsd, limitUsd, error } = usage;
  const spent = spentUsd === null ? null : `${formatUsd(spentUsd)}${limitUsd !== null ? ` de ${formatUsd(limitUsd)}` : ''}`;
  const monthDetail = spent ? `Gasto del mes: ${spent} (${formatDateTime(usage.fetchedAt)}).` : '';

  let label: string;
  const details: string[] = [];

  if (balance) {
    label = `Saldo IA ≈ ${formatUsd(balance.estimatedUsd)}${balance.stale ? ' *' : ''}`;
    details.push(
      `Saldo estimado: ${formatUsd(balance.recordedUsd)} anotados el ${formatDateTime(balance.recordedAt)} menos el gasto posterior.`,
      balance.stale
        ? `* Sin actualizar desde ${formatDateTime(balance.syncedAt)}.`
        : `Actualizado: ${formatDateTime(balance.syncedAt)}.`,
    );
  } else if (!usage.billingAvailable) {
    label = 'IA activa';
    details.push('Configura OPENAI_ADMIN_KEY en el backend para ver el gasto y el saldo.');
  } else {
    label = spent ? `Gasto IA: ${formatUsd(spentUsd as number)}` : 'Gasto IA: N/D';
    details.push('Saldo no disponible: anótalo en Configuración → Integraciones.');
  }
  if (monthDetail) details.push(monthDetail);
  if (error) details.push(`No se pudo consultar OpenAI: ${error}.`);

  return (
    <Link
      to="/admin/configuracion?tab=integrations"
      className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium whitespace-nowrap text-gray-700 bg-gray-50 border-gray-200 hover:bg-gray-100 dark:text-gray-200 dark:bg-white/5 dark:border-white/10 dark:hover:bg-white/10"
      title={details.join('\n')}
    >
      <Sparkles className="w-3.5 h-3.5" />
      {label}
    </Link>
  );
};
