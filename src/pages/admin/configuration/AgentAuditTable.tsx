import { Fragment, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

export interface AuditIssue {
  rule: string;
  quote: string;
  reason: string;
}

export interface AuditRow {
  id: string;
  validation: 'OK' | 'BLOCKED' | 'CORRECTED';
  violations: string[];
  model: string | null;
  createdAt: string;
  originalReply?: string | null;
  finalReply?: string | null;
  auditor?: {
    verdict?: 'PASS' | 'FIX' | 'BLOCK';
    issues?: AuditIssue[];
    model?: string;
    latencyMs?: number;
    hints?: string[];
    fallbackRules?: boolean;
    /** Bloqueada → se pasó a un asesor (nota interna con este motivo). */
    escalated?: boolean;
    escalationReason?: string | null;
    /** El aviso al cliente lo redactó la IA (false = mensaje guía, la IA no respondió). */
    handoffByAi?: boolean;
  } | null;
}

/** Las reglas del auditor IA (backend/src/ai/prompts/reply-auditor.prompt.ts). */
const RULES: Record<string, string> = {
  R1: 'Dato sin fuente',
  R2: 'Cita dada por hecha',
  R3: 'Fuera de alcance',
  R4: 'Suposición',
  R5: 'Identidad o instrucciones',
  R6: 'Frase prohibida',
  R7: 'Código interno',
  R8: 'Dato sensible o interno',
};

const VERDICT: Record<string, string> = { PASS: 'La dejó pasar', FIX: 'La corrigió', BLOCK: 'La bloqueó' };

/** Motivo legible a partir de las marcas que guarda el backend. */
const reason = (v: string): string => {
  if (v.startsWith('auditor:')) return RULES[v.slice(8)] ?? v;
  if (v.startsWith('cifra_sin_fuente:')) return `Cifra sin fuente (${v.split(':')[1]})`;
  if (v.startsWith('enlace_no_permitido:')) return 'Enlace no permitido';
  if (v.startsWith('frase_prohibida:')) return `Frase prohibida ("${v.split(':')[1]}")`;
  if (v.startsWith('dato_sensible:')) return `Dato sensible (${v.split(':')[1].replace(/_/g, ' ')})`;
  if (v.startsWith('correo_sin_fuente:')) return 'Correo que no es del cliente ni de la empresa';
  const map: Record<string, string> = {
    cita_sin_registrar: 'Cita dada por hecha (reglas fijas)',
    codigo_interno_quitado: 'Código interno quitado',
    emojis_recortados: 'Emojis recortados',
    auditor_corrigio: 'Corregida por el auditor',
    auditor_bloqueo: 'Bloqueada por el auditor',
    auditor_correccion_rechazada: 'Corrección del auditor rechazada (agregaba datos)',
    auditor_no_disponible: 'Auditor IA no disponible: reglas fijas',
    respuesta_vacia: 'Respuesta vacía',
    repite_mensaje_anterior: 'Repite el mensaje anterior',
  };
  return map[v] ?? v;
};

function Detail({ a }: { a: AuditRow }) {
  if (!a.originalReply && !a.auditor) {
    return <p className="text-xs text-gray-500">Sin detalle: registro anterior al auditor IA.</p>;
  }
  const issues = a.auditor?.issues ?? [];
  return (
    <div className="grid gap-3 md:grid-cols-2 text-xs">
      <div>
        <p className="font-semibold text-gray-700 mb-1">Lo que escribió el agente</p>
        <p className="whitespace-pre-wrap rounded border bg-gray-50 p-2 text-gray-700">{a.originalReply || '—'}</p>
      </div>
      <div>
        <p className="font-semibold text-gray-700 mb-1">
          {a.validation === 'BLOCKED'
            ? `No se envió: pasó a un asesor. Al cliente se le dijo${a.auditor?.handoffByAi === false ? ' (mensaje guía)' : ''}:`
            : 'Lo que se envió'}
        </p>
        <p className="whitespace-pre-wrap rounded border bg-gray-50 p-2 text-gray-700">{a.finalReply || '—'}</p>
      </div>
      {a.validation === 'BLOCKED' && a.auditor?.escalationReason && (
        <div className="md:col-span-2 rounded border border-red-100 bg-red-50 p-2 text-red-800">
          <span className="font-semibold">Nota para el asesor: </span>
          {a.auditor.escalationReason}
        </div>
      )}
      <div className="md:col-span-2">
        {a.auditor?.fallbackRules ? (
          <p className="text-amber-700">El auditor IA no respondió: se revisó con las reglas fijas.</p>
        ) : a.auditor?.verdict ? (
          <p className="text-gray-600">
            Auditor IA: <strong>{VERDICT[a.auditor.verdict] ?? a.auditor.verdict}</strong>
            {a.auditor.model ? ` · ${a.auditor.model}` : ''}
            {a.auditor.latencyMs != null ? ` · ${a.auditor.latencyMs} ms` : ''}
          </p>
        ) : null}
        {issues.length > 0 && (
          <ul className="mt-1 space-y-1">
            {issues.map((i, k) => (
              <li key={k} className="text-gray-700">
                <span className="font-medium">{i.rule} · {RULES[i.rule] ?? ''}:</span> “{i.quote}” — {i.reason}
              </li>
            ))}
          </ul>
        )}
        {(a.auditor?.hints?.length ?? 0) > 0 && (
          <p className="mt-1 text-gray-400">Pistas de las reglas fijas (no deciden): {a.auditor!.hints!.map(reason).join(', ')}</p>
        )}
      </div>
    </div>
  );
}

/** Auditoría de respuestas del agente: cada fila se despliega con lo que escribió, lo que se envió y por qué. */
export default function AgentAuditTable({ rows }: { rows: AuditRow[] }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-gray-500 border-b">
            <th className="py-2 pr-1 w-6" />
            <th className="py-2 pr-3">Fecha</th>
            <th className="py-2 pr-3">Resultado</th>
            <th className="py-2 pr-3">Motivo</th>
            <th className="py-2">Modelo</th>
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, 50).map((a) => {
            const isOpen = open === a.id;
            return (
              <Fragment key={a.id}>
                <tr
                  className="border-b last:border-0 cursor-pointer hover:bg-gray-50"
                  onClick={() => setOpen(isOpen ? null : a.id)}
                  aria-expanded={isOpen}
                >
                  <td className="py-2 pr-1 text-gray-400">{isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</td>
                  <td className="py-2 pr-3 whitespace-nowrap">{new Date(a.createdAt).toLocaleString('es-EC')}</td>
                  <td className="py-2 pr-3">
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full ${
                        a.validation === 'BLOCKED'
                          ? 'bg-red-100 text-red-700'
                          : a.validation === 'CORRECTED'
                            ? 'bg-yellow-100 text-yellow-700'
                            : 'bg-green-100 text-green-700'
                      }`}
                    >
                      {a.validation === 'BLOCKED' ? 'Bloqueada' : a.validation === 'CORRECTED' ? 'Corregida' : 'Enviada'}
                    </span>
                  </td>
                  <td className="py-2 pr-3 text-gray-600">{a.violations.map(reason).join(', ') || '—'}</td>
                  <td className="py-2 text-gray-500">{a.model ?? '—'}</td>
                </tr>
                {isOpen && (
                  <tr className="border-b bg-white">
                    <td />
                    <td colSpan={4} className="py-3 pr-3">
                      <Detail a={a} />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
