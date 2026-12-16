import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import api from '../../../services/api';
import { propertyLabel, usd, type PropertyOption } from './propertyOption';

interface Props {
  onPick: (p: PropertyOption) => void;
  onCancel?: () => void;
}

/** Buscador de propiedades (código, dirección, sector o cantón) para asignar la propiedad de interés del lead. */
export default function LeadPropertyPicker({ onPick, onCancel }: Props) {
  const [q, setQ] = useState('');
  const [options, setOptions] = useState<PropertyOption[] | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(() => {
      setLoading(true);
      api
        .get<PropertyOption[]>('/leads/property-options', { params: { q: q.trim() } })
        .then(({ data }) => !cancelled && setOptions(data))
        .catch(() => !cancelled && setOptions([]))
        .finally(() => !cancelled && setLoading(false));
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [q]);

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search size={14} className="absolute left-2.5 top-2.5 text-gray-400" />
        <input
          autoFocus
          aria-label="Buscar propiedad"
          className="w-full pl-8 pr-8 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          placeholder="Código, dirección, sector o cantón…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {onCancel && (
          <button type="button" aria-label="Cancelar" onClick={onCancel} className="absolute right-2 top-2 text-gray-400 hover:text-gray-600">
            <X size={14} />
          </button>
        )}
      </div>
      <div className="border rounded-lg divide-y max-h-56 overflow-y-auto">
        {loading && !options && <p className="px-3 py-2 text-xs text-gray-500">Buscando…</p>}
        {options?.length === 0 && <p className="px-3 py-2 text-xs text-gray-500">Sin resultados.</p>}
        {options?.map((p) => (
          <button key={p.id} type="button" onClick={() => onPick(p)} className="w-full text-left px-3 py-1.5 hover:bg-blue-50">
            <span className="block text-gray-800">{propertyLabel(p)}</span>
            <span className="block text-[11px] text-gray-500">
              {usd(p.price)}
              {!p.isPublic && ' · no pública'}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
