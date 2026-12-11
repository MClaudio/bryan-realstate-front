/** Respuesta de `GET /ai/usage`. OpenAI no expone el saldo: `balance` es una estimación. */
export interface OpenAiUsageSummary {
  aiEnabled: boolean;
  billingAvailable: boolean;
  spentUsd: number | null;
  limitUsd: number | null;
  since: string;
  fetchedAt: string;
  error: string | null;
  balance: {
    estimatedUsd: number;
    recordedUsd: number;
    recordedAt: string;
    syncedAt: string;
    stale: boolean;
  } | null;
}

/** Aviso entre la tarjeta de Configuración y el indicador del header. */
export const OPENAI_USAGE_EVENT = 'openai-usage-changed';

export const formatUsd = (value: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);
