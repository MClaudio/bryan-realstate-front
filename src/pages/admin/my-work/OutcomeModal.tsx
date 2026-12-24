import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { ProgressBar } from '../../../components/common/ProgressBar';
import { useAuth } from '../../../context/AuthContext';
import api, { humanizeAxiosError } from '../../../services/api';
import { alertError, toastError, toastSuccess } from '../../../utils/alerts';
import { withClashConfirm } from '../appointments/clashConfirm';
import { formatEc, fromEcParts, toEcParts } from '../appointments/appointmentTypes';
import { processPath, type OutcomeTarget } from './myWorkTypes';

type Choice = 'SI' | 'NO' | 'GANADO' | 'SIGUE' | 'NO_VINO' | 'MOVER';
interface Option {
  value: Choice;
  label: string;
  hint?: string;
}

const YES: Option = { value: 'SI', label: 'Ha dicho que sí', hint: 'El lead pasa a Negociación' };
const NO: Option = { value: 'NO', label: 'No sigue', hint: 'El lead se cierra como Perdido' };

/** Opciones grandes (cierran o avanzan el lead) y secundarias (todavía no hay respuesta). */
const OPTIONS: Record<OutcomeTarget['kind'], { main: Option[]; other: Option[] }> = {
  CITA: {
    main: [YES, NO],
    other: [
      { value: 'MOVER', label: 'No pudo venir: cambiar el día' },
      { value: 'NO_VINO', label: 'No vino y aún no hay fecha' },
    ],
  },
  DECISION: { main: [YES, NO], other: [{ value: 'SIGUE', label: 'Todavía lo está pensando' }] },
  NEGOCIACION: {
    main: [
      { value: 'GANADO', label: 'Se cerró', hint: 'El lead pasa a Ganado' },
      { ...NO, label: 'Se cayó' },
    ],
    other: [{ value: 'SIGUE', label: 'Sigue en trámite' }],
  },
};

const DONE: Record<Choice, string> = {
  SI: 'Pasó a Negociación',
  NO: 'Lead cerrado como Perdido',
  GANADO: 'Lead ganado',
  SIGUE: 'Anotado. Te lo volveremos a preguntar en 3 días',
  NO_VINO: 'Cita marcada como No asistió',
  MOVER: 'Cita cambiada de día',
};

const field = 'w-full p-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500';
const fieldLabel = 'block text-xs font-medium text-gray-600 mb-1';

interface Props {
  target: OutcomeTarget;
  onClose: () => void;
  /** Se guardó, o la lista estaba desactualizada: hay que volver a cargar. */
  onSaved: () => void;
}

/** Resultado de una cita, decisión tras la visita o estado de la negociación, en un par de toques. */
export default function OutcomeModal({ target, onClose, onSaved }: Props) {
  const { can } = useAuth();
  const titleId = useId();
  const groupName = useId();
  const dialog = useRef<HTMLFormElement>(null);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [note, setNote] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState(() => (target.appointment ? toEcParts(new Date(target.appointment.startsAt)).time : ''));
  const [saving, setSaving] = useState(false);

  // El foco entra al cuadro y vuelve al botón que lo abrió.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    dialog.current?.focus();
    return () => opener?.focus?.();
  }, []);

  const { main, other } = OPTIONS[target.kind];
  // Sin lead, o con el lead ya cerrado, solo se marca la cita.
  const movesLead = !!target.leadId && target.stage !== 'GANADO' && target.stage !== 'PERDIDO';
  const hasNote = (choice === 'NO' && movesLead) || choice === 'SIGUE';
  const canOpenProcess = can('processes', 'view') || can('processes', 'edit');
  const complete = target.process?.progress === 100;

  const send = async (): Promise<boolean> => {
    const text = hasNote ? note.trim() : '';
    const body = { result: choice, ...(text ? { note: text } : {}) };
    if (target.kind !== 'CITA') {
      await api.post(`/my-work/leads/${target.leadId}/outcome`, body);
      return true;
    }
    const appt = target.appointment!;
    if (choice !== 'MOVER') {
      await api.post(`/appointments/${appt.id}/outcome`, body);
      return true;
    }
    const startsAt = fromEcParts(date, time);
    if (new Date(startsAt).getTime() <= Date.now()) {
      alertError('Revisa la fecha', 'El nuevo día y hora deben ser posteriores a este momento.');
      return false;
    }
    const durationMin = Math.round((new Date(appt.endsAt).getTime() - new Date(appt.startsAt).getTime()) / 60_000);
    const result = await withClashConfirm((force) =>
      api.patch(`/appointments/${appt.id}`, { startsAt, durationMin, status: 'AGENDADA', ...(force ? { force } : {}) }),
    );
    if (!result) return false;
    const warning = result.data?.calendarWarning || result.data?.warning;
    if (warning) {
      alertError('Atención', warning);
      onSaved();
      return false;
    }
    return true;
  };

  const ready = !!choice && (choice !== 'MOVER' || (!!date && !!time));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ready || saving) return;
    setSaving(true);
    try {
      if (!(await send())) return;
      toastSuccess(movesLead || choice === 'MOVER' || choice === 'NO_VINO' ? DONE[choice] : 'Cita marcada como Realizada');
      onSaved();
    } catch (error) {
      const { title, message } = humanizeAxiosError(error);
      toastError(message ? `${title}: ${message}` : title);
      // Alguien ya lo marcó: la lista está vieja.
      if ((error as { response?: { status?: number } }).response?.status === 409) onSaved();
    } finally {
      setSaving(false);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLFormElement>) => {
    if (e.key === 'Escape' && !saving) {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== 'Tab' || !dialog.current) return;
    const items = [...dialog.current.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input, textarea')];
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) {
      e.preventDefault();
      last?.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first?.focus();
    }
  };

  const radio = (o: Option) => (
    <input type="radio" name={groupName} value={o.value} checked={choice === o.value} onChange={() => setChoice(o.value)} className="sr-only" />
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
      onMouseDown={(e) => e.target === e.currentTarget && !saving && onClose()}
    >
      <form
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onSubmit={submit}
        onKeyDown={onKeyDown}
        className="bg-white rounded-xl shadow-xl w-full max-w-md max-h-[92vh] overflow-y-auto p-5 space-y-4 outline-none"
      >
        <div>
          <h2 id={titleId} className="text-lg font-semibold text-gray-800 break-words">
            {target.kind === 'CITA' && `¿Cómo fue con ${target.name}?`}
            {target.kind === 'DECISION' && `¿Qué decidió ${target.name}?`}
            {target.kind === 'NEGOCIACION' && `¿Qué tal la negociación con ${target.name}?`}
          </h2>
          {target.kind === 'CITA' && target.appointment && (
            <p className="text-sm text-gray-500">
              {formatEc(target.appointment.startsAt)}
              {target.property ? ` · Propiedad ${target.property.code}` : ''}
            </p>
          )}
        </div>

        {target.kind === 'NEGOCIACION' && (
          <div className="border border-gray-200 rounded-lg p-3 space-y-2 text-sm">
            {target.property && target.process ? (
              <>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-gray-700">
                    Propiedad {target.property.code} · {complete ? 'proceso completo' : `falta ${target.process.missing}`}
                  </span>
                  {canOpenProcess && (
                    <Link to={processPath(target.property.id)} className="shrink-0 text-blue-600 hover:underline inline-flex items-center gap-1">
                      <ExternalLink size={13} aria-hidden /> Abrir proceso
                    </Link>
                  )}
                </div>
                <ProgressBar value={target.process.progress} size="sm" />
              </>
            ) : (
              <Link to={`/admin/leads/${target.leadId}`} className="text-blue-600 hover:underline">
                Elegir la propiedad que negocia
              </Link>
            )}
          </div>
        )}

        <fieldset disabled={saving} className="space-y-3">
          <legend className="sr-only">Resultado</legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {main.map((o) => (
              <label
                key={o.value}
                className={`cursor-pointer rounded-xl border-2 px-3 py-3 text-center has-focus-visible:ring-2 has-focus-visible:ring-blue-500 has-focus-visible:ring-offset-2 ${
                  choice === o.value
                    ? 'border-blue-600! bg-blue-50'
                    : complete && o.value === 'GANADO'
                      ? 'border-green-500! hover:bg-gray-50'
                      : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                }`}
              >
                {radio(o)}
                <span className="block font-semibold text-gray-900">{o.label}</span>
                {movesLead && o.hint && <span className="block text-xs text-gray-500">{o.hint}</span>}
              </label>
            ))}
          </div>
          <div className="flex flex-col items-start gap-1">
            {other.map((o) => (
              <label
                key={o.value}
                className={`cursor-pointer rounded-lg px-2 py-2 text-sm font-medium text-blue-700 has-focus-visible:ring-2 has-focus-visible:ring-blue-500 ${
                  choice === o.value ? 'bg-blue-50 ring-1 ring-blue-600' : 'hover:bg-gray-50'
                }`}
              >
                {radio(o)}
                {o.label}
              </label>
            ))}
          </div>

          {choice === 'MOVER' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={fieldLabel} htmlFor={`${groupName}-date`}>Nuevo día</label>
                <input id={`${groupName}-date`} type="date" required className={field} min={toEcParts(new Date()).date} value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div>
                <label className={fieldLabel} htmlFor={`${groupName}-time`}>Hora (Ecuador)</label>
                <input id={`${groupName}-time`} type="time" required className={field} value={time} onChange={(e) => setTime(e.target.value)} />
              </div>
            </div>
          )}
          {hasNote && (
            <div>
              <label className={fieldLabel} htmlFor={`${groupName}-note`}>
                {choice === 'NO' ? 'Motivo (opcional)' : 'Nota (opcional)'}
              </label>
              <input
                id={`${groupName}-note`}
                type="text"
                maxLength={300}
                className={field}
                placeholder={choice === 'NO' ? 'Ej: compró en otro lado, sin presupuesto…' : 'Ej: espera respuesta del banco'}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          )}
        </fieldset>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={saving} className="px-4 py-2 rounded-lg border border-gray-300 text-sm hover:bg-gray-50 disabled:opacity-50">
            Cancelar
          </button>
          <button type="submit" disabled={!ready || saving} className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm hover:bg-blue-700 disabled:opacity-50">
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </form>
    </div>
  );
}
