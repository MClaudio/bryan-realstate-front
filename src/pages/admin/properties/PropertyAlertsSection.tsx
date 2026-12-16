import { useCallback, useEffect, useState } from 'react';
import { BellRing, ChevronDown, Send } from 'lucide-react';
import api from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { AlertBatchModal } from '../../../components/property-alerts/AlertBatchModal';
import { batchLabel, type AlertBatchSummary } from '../../../components/property-alerts/alertTypes';

type ModalState = { mode: 'send' } | { mode: 'view'; batchId: string } | null;

/**
 * Avisos de la propiedad a clientes interesados (por WhatsApp de la empresa):
 * botón de envío manual, etiqueta del último aviso (clicable) e historial de envíos.
 */
export function PropertyAlertsSection({ propertyId, isPublic }: { propertyId: string; isPublic: boolean }) {
  const { can } = useAuth();
  const canNotify = can('properties', 'notify');
  const [batches, setBatches] = useState<AlertBatchSummary[]>([]);
  const [modal, setModal] = useState<ModalState>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [version, setVersion] = useState(0);

  const refresh = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let cancelled = false;
    api
      .get<AlertBatchSummary[]>(`/properties/${propertyId}/alerts`)
      .then(({ data }) => {
        if (!cancelled) setBatches(data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [propertyId, version]);

  const last = batches[0];
  if (!canNotify && !last) return null;

  return (
    <div className="mt-6">
      <h3 className="text-lg font-medium flex items-center gap-2 mb-2">
        <BellRing size={18} className="text-blue-600" /> Avisos a interesados
      </h3>
      <div className="flex flex-wrap items-center gap-3">
        {canNotify && (
          <button
            type="button"
            onClick={() => setModal({ mode: 'send' })}
            disabled={!isPublic}
            title={isPublic ? 'Enviar el aviso por WhatsApp a los clientes interesados' : 'Marca la propiedad como Pública para enviar avisos'}
            className="inline-flex items-center gap-2 px-3 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send size={16} /> Enviar aviso a interesados
          </button>
        )}
        {last && (
          <button
            type="button"
            onClick={() => setModal({ mode: 'view', batchId: last.id })}
            className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 hover:bg-emerald-100 text-left"
          >
            {batchLabel(last)}
          </button>
        )}
      </div>
      {!isPublic && canNotify && <p className="text-xs text-gray-500 mt-1">Marca la propiedad como Pública para enviar avisos.</p>}

      {batches.length > 1 && (
        <div className="mt-2">
          <button type="button" onClick={() => setShowHistory((s) => !s)} className="text-xs text-gray-600 inline-flex items-center gap-1">
            <ChevronDown size={14} className={showHistory ? 'rotate-180' : ''} /> Historial de avisos ({batches.length})
          </button>
          {showHistory && (
            <ul className="mt-1 space-y-1">
              {batches.map((b) => (
                <li key={b.id}>
                  <button type="button" onClick={() => setModal({ mode: 'view', batchId: b.id })} className="text-xs text-blue-700 hover:underline text-left">
                    {batchLabel(b)}
                    {b.failed > 0 && <span className="text-red-600"> · {b.failed} fallido(s)</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {modal?.mode === 'send' && (
        <AlertBatchModal
          mode="send"
          propertyId={propertyId}
          onClose={() => setModal(null)}
          onSent={() => {
            refresh();
            setModal(null);
          }}
        />
      )}
      {modal?.mode === 'view' && (
        <AlertBatchModal
          key={modal.batchId}
          mode="view"
          propertyId={propertyId}
          batchId={modal.batchId}
          canNotify={canNotify && isPublic}
          onClose={() => setModal(null)}
          onChanged={refresh}
          onSendNew={() => setModal({ mode: 'send' })}
        />
      )}
    </div>
  );
}
