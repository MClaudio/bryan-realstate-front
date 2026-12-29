import { useEffect, useState, type FormEvent } from 'react';
import { Landmark, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import api, { humanizeAxiosError } from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { alertConfirm, toastError, toastSuccess } from '../../../utils/alerts';
import { formatRate, parseRate } from './creditRate';

interface CreditInstitution {
  id: string;
  name: string;
  /** Llega como texto (Decimal de la BD). */
  interestRate: string | null;
  /** % máximo del avalúo que financia. */
  financingPercent: string | null;
  conditions: string | null;
  isActive: boolean;
}

const EMPTY = { name: '', rate: '', financing: '', conditions: '' };
const input = 'w-full p-2 bg-white border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500';
const label = 'block text-sm font-medium text-gray-700 mb-1';
const showError = (error: unknown) => {
  const { title, message } = humanizeAxiosError(error);
  toastError(message ? `${title}: ${message}` : title);
};

/** Configuración → Créditos: bancos y cooperativas que el agente IA puede nombrar, con su tasa y condiciones. */
export default function CreditInstitutionsSection() {
  const { can } = useAuth();
  const canEdit = can('configuration', 'edit');
  const [items, setItems] = useState<CreditInstitution[] | null>(null);
  const [failed, setFailed] = useState(false);
  /** null = formulario cerrado; 'new' = agregando; si no, el id que se edita. */
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .get<CreditInstitution[]>('/credit-institutions')
      .then(({ data }) => !cancelled && setItems(data))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const open = (item?: CreditInstitution) => {
    setForm(item ? { name: item.name, rate: formatRate(item.interestRate), financing: formatRate(item.financingPercent), conditions: item.conditions ?? '' } : EMPTY);
    setEditing(item?.id ?? 'new');
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const rate = parseRate(form.rate);
    if (rate === undefined) {
      toastError('La tasa debe ser un número entre 0,01 y 100, con hasta 2 decimales');
      return;
    }
    const financing = parseRate(form.financing, 1);
    if (financing === undefined) {
      toastError('El porcentaje que financia debe ser un número entre 1 y 100, con hasta 2 decimales');
      return;
    }
    const body = { name: form.name.trim(), interestRate: rate, financingPercent: financing, conditions: form.conditions.trim() || null };
    setSaving(true);
    try {
      if (editing === 'new') {
        const { data } = await api.post<CreditInstitution>('/credit-institutions', body);
        setItems((list) => [...(list ?? []), data]);
        toastSuccess('Institución agregada');
      } else {
        const { data } = await api.patch<CreditInstitution>(`/credit-institutions/${editing}`, body);
        setItems((list) => (list ?? []).map((x) => (x.id === data.id ? data : x)));
        toastSuccess('Institución actualizada');
      }
      setEditing(null);
    } catch (error) {
      showError(error);
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (item: CreditInstitution) => {
    try {
      const { data } = await api.patch<CreditInstitution>(`/credit-institutions/${item.id}`, { isActive: !item.isActive });
      setItems((list) => (list ?? []).map((x) => (x.id === data.id ? data : x)));
    } catch (error) {
      showError(error);
    }
  };

  const remove = async (item: CreditInstitution) => {
    const { isConfirmed } = await alertConfirm(`¿Eliminar ${item.name}?`, 'El agente dejará de nombrarla.');
    if (!isConfirmed) return;
    try {
      await api.delete(`/credit-institutions/${item.id}`);
      setItems((list) => (list ?? []).filter((x) => x.id !== item.id));
      if (editing === item.id) setEditing(null);
    } catch (error) {
      showError(error);
    }
  };

  const formView = (
    <form onSubmit={save} className="border border-blue-200 bg-blue-50/40 rounded-lg p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
      <div className="md:col-span-2">
        <label className={label} htmlFor="credit-name">Institución</label>
        <input id="credit-name" className={input} required minLength={2} maxLength={120} autoFocus placeholder="Banco o cooperativa" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </div>
      <div>
        <label className={label} htmlFor="credit-rate">Tasa de interés anual (%)</label>
        <input id="credit-rate" className={input} inputMode="decimal" placeholder="Ej.: 9,5" aria-describedby="credit-rate-help" value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value })} />
        <p id="credit-rate-help" className="text-xs text-gray-500 mt-1">Si la dejas vacía, el agente dice que es la vigente en ese momento.</p>
      </div>
      <div>
        <label className={label} htmlFor="credit-financing">Financia hasta (% del avalúo)</label>
        <input id="credit-financing" className={input} inputMode="decimal" placeholder="Ej.: 70" aria-describedby="credit-financing-help" value={form.financing} onChange={(e) => setForm({ ...form, financing: e.target.value })} />
        <p id="credit-financing-help" className="text-xs text-gray-500 mt-1">El agente dice este porcentaje y el capital que pone el cliente. Si lo dejas vacío, no lo menciona.</p>
      </div>
      <div className="md:col-span-2">
        <label className={label} htmlFor="credit-conditions">Condiciones o información adicional</label>
        <textarea id="credit-conditions" className={input} rows={4} maxLength={1500} placeholder="Requisitos, entrada, plazo máximo, documentos…" value={form.conditions} onChange={(e) => setForm({ ...form, conditions: e.target.value })} />
        <p className="text-xs text-gray-500 mt-1">El agente puede decirle todo esto al cliente: no escribas notas internas.</p>
      </div>
      <div className="md:col-span-2 flex justify-end gap-2">
        <button type="button" onClick={() => setEditing(null)} className="px-3 py-1.5 rounded-lg text-sm text-gray-600 hover:bg-gray-100">Cancelar</button>
        <button type="submit" disabled={saving} className="bg-blue-600 text-white px-3 py-1.5 rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-1 text-sm">
          <Save size={16} /> {saving ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </form>
  );

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1 pb-2 border-b">
        <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
          <Landmark size={20} /> Instituciones de crédito
        </h3>
        {canEdit && items && editing !== 'new' && (
          <button type="button" onClick={() => open()} className="border border-blue-600 text-blue-600 px-3 py-1.5 rounded-lg hover:bg-blue-50 flex items-center gap-1 text-sm shrink-0">
            <Plus size={16} /> Agregar
          </button>
        )}
      </div>
      <p className="text-xs text-gray-500 mb-3">
        El agente IA usa estos datos cuando un cliente pregunta por un crédito. Los cambios valen desde su siguiente respuesta. No calcula cuotas ni montos.
      </p>

      {failed && <p className="text-sm text-red-600">No se pudieron cargar las instituciones. Recarga la página.</p>}
      {!failed && !items && <p className="text-sm text-gray-500">Cargando instituciones…</p>}
      {items && (
        <div className="space-y-2">
          {editing === 'new' && formView}
          {items.length === 0 && editing !== 'new' && (
            <p className="text-sm text-gray-500">Todavía no hay instituciones. Mientras tanto, el agente ofrece orientación para el crédito sin nombrar ninguna.</p>
          )}
          {items.map((item) =>
            editing === item.id ? (
              <div key={item.id}>{formView}</div>
            ) : (
              <div key={item.id} className={`border rounded-lg p-3 text-sm ${item.isActive ? 'border-gray-200' : 'border-gray-100 opacity-60'}`}>
                <div className="flex flex-wrap justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-medium text-gray-800 mr-2">{item.name}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                      {item.interestRate ? `${formatRate(item.interestRate)}% anual` : 'Sin tasa'}
                    </span>
                    {item.financingPercent && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 ml-2">Financia hasta el {formatRate(item.financingPercent)}%</span>
                    )}
                    {!item.isActive && <span className="text-xs text-gray-500 ml-2">Inactiva</span>}
                  </div>
                  {canEdit && (
                    <div className="flex items-center gap-3 shrink-0">
                      <button type="button" className="text-xs text-blue-600 hover:underline flex items-center gap-1" onClick={() => open(item)}>
                        <Pencil size={14} /> Editar
                      </button>
                      <button type="button" className="text-xs text-blue-600 hover:underline" onClick={() => toggle(item)}>
                        {item.isActive ? 'Desactivar' : 'Activar'}
                      </button>
                      <button type="button" className="text-red-500 hover:text-red-700" onClick={() => remove(item)} aria-label={`Eliminar ${item.name}`}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                  )}
                </div>
                {item.conditions && <p className="text-gray-600 mt-1 whitespace-pre-line break-words">{item.conditions}</p>}
              </div>
            ),
          )}
        </div>
      )}
    </div>
  );
}
