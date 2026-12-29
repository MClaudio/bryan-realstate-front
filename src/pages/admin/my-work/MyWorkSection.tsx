import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { ProgressBar } from '../../../components/common/ProgressBar';
import { useAuth } from '../../../context/AuthContext';
import api, { humanizeAxiosError } from '../../../services/api';
import { toastError } from '../../../utils/alerts';
import { STAGES, STAGE_COLOR, STAGE_LABEL } from '../../../utils/leadLabels';
import AppointmentModal from '../appointments/AppointmentModal';
import { formatEc, type Advisor } from '../appointments/appointmentTypes';
import MyWorkRow from './MyWorkRow';
import OutcomeModal from './OutcomeModal';
import { processPath, type OutcomeTarget, type WorkItem, type WorkTask } from './myWorkTypes';
import { primaryButton, secondaryButton, taskText } from './myWorkUi';
import { useMyWork } from './useMyWork';

const VISIBLE = 10;

function Card({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-semibold text-gray-800 mb-2 flex items-center gap-2">
        {title}
        {!!count && <span className="px-2 py-0.5 rounded-full bg-orange-500 text-gray-950 text-xs font-bold tabular-nums">{count}</span>}
      </h2>
      <div className="bg-white rounded-xl shadow-sm border border-gray-200">{children}</div>
    </section>
  );
}

/** Lista con las primeras filas a la vista y el resto a un toque. */
function Rows<T extends WorkItem>({ items, render }: { items: T[]; render: (item: T) => ReactNode }) {
  const [all, setAll] = useState(false);
  return (
    <>
      <ul className="divide-y divide-gray-100">{(all ? items : items.slice(0, VISIBLE)).map(render)}</ul>
      {items.length > VISIBLE && (
        <button type="button" onClick={() => setAll((v) => !v)} className="w-full px-4 py-3 border-t border-gray-100 text-sm font-medium text-blue-600 hover:bg-gray-50 rounded-b-xl">
          {all ? 'Ver menos' : `Ver todos (${items.length})`}
        </button>
      )}
    </>
  );
}

interface Props {
  /** En Citas: solo las que ya pasaron y siguen sin marcar, con el filtro por agente de la página. */
  onlyAppointments?: { agentFilter: string };
  /** Se marcó algo: la página puede refrescar lo suyo. */
  onChanged?: () => void;
}

/** "Te toca a ti": lo que el asesor tiene pendiente, con la acción para resolverlo ahí mismo. */
export default function MyWorkSection({ onlyAppointments, onChanged }: Props) {
  const { can, user } = useAuth();
  const canEditAppointments = can('appointments', 'edit');
  const canOpenLead = can('leads', 'view') || can('leads', 'edit');
  const canOpenProcess = can('processes', 'view') || can('processes', 'edit');
  const enabled = can('leads', 'access') || can('appointments', 'access');
  const { data, error, reload } = useMyWork(enabled);
  const [outcome, setOutcome] = useState<OutcomeTarget | null>(null);
  const [scheduling, setScheduling] = useState<WorkTask | null>(null);
  /** Lead cuya llamada se está marcando como hecha. */
  const [calling, setCalling] = useState<string | null>(null);
  const [advisors, setAdvisors] = useState<Advisor[] | null>(null);

  if (!enabled) return null;

  const saved = () => {
    setOutcome(null);
    setScheduling(null);
    reload();
    onChanged?.();
  };

  const called = async (task: WorkTask) => {
    setCalling(task.leadId);
    try {
      await api.post(`/my-work/leads/${task.leadId}/called`);
      saved();
    } catch (e) {
      const { title, message } = humanizeAxiosError(e);
      toastError(message ? `${title}: ${message}` : title);
    } finally {
      setCalling(null);
    }
  };

  const schedule = (task: WorkTask) => {
    setScheduling(task);
    if (advisors) return;
    api
      .get<Advisor[]>('/users/advisors', { _silent: true } as never)
      .then((res) => setAdvisors(res.data))
      .catch(() => setAdvisors([]));
  };

  const errorBox = error && (
    <div role="alert" className="flex flex-wrap items-center gap-3 p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm">
      <span>{data ? 'No se pudieron actualizar los pendientes; pueden estar desactualizados.' : 'No se pudieron cargar los pendientes.'} {error}</span>
      <button type="button" onClick={reload} className="underline font-medium">Reintentar</button>
    </div>
  );

  if (!data) {
    if (errorBox) return <div className="mb-4">{errorBox}</div>;
    return onlyAppointments ? null : <div aria-hidden className="h-32 rounded-xl bg-gray-100 animate-pulse" />;
  }

  const team = data.scope === 'team';
  const leadLink = (item: WorkItem, text: string) =>
    canOpenLead && item.leadId ? <Link to={`/admin/leads/${item.leadId}`} className={secondaryButton}>{text}</Link> : null;
  const appointmentLink = (item: WorkItem) => (
    <Link to={`/admin/citas?cita=${item.appointment!.id}`} className={secondaryButton}>Ver cita</Link>
  );
  const processLink = (item: WorkItem) =>
    item.property
      ? canOpenProcess && <Link to={processPath(item.property.id)} className={secondaryButton}>Abrir proceso</Link>
      : leadLink(item, 'Elegir propiedad');

  const ask = (task: WorkTask, kind: OutcomeTarget['kind'], text: string) => (
    <button type="button" className={primaryButton} aria-label={`${text} ${task.name}`} onClick={() => setOutcome({ ...task, kind })}>{text}</button>
  );

  const action = (task: WorkTask): ReactNode => {
    switch (task.kind) {
      case 'LLAMAR':
        return (
          <>
            {leadLink(task, 'Ver datos')}
            <button type="button" className={`${primaryButton} disabled:opacity-50`} disabled={calling === task.leadId} aria-label={`Ya llamé a ${task.name}`} onClick={() => called(task)}>Ya le llamé</button>
          </>
        );
      case 'RESPONDER':
        return task.chatwootUrl ? (
          <a href={task.chatwootUrl} target="_blank" rel="noopener noreferrer" aria-label={`Responder a ${task.name} en Chatwoot`} className={primaryButton}>Responder</a>
        ) : (
          leadLink(task, 'Abrir lead')
        );
      case 'CITA':
        return canEditAppointments ? ask(task, 'CITA', '¿Cómo fue?') : appointmentLink(task);
      case 'DECISION':
        return ask(task, 'DECISION', '¿Qué decidió?');
      case 'NEGOCIACION':
        return ask(task, 'NEGOCIACION', '¿Qué tal va?');
      case 'SIN_CITA':
        return canEditAppointments ? (
          <button type="button" className={primaryButton} aria-label={`Agendar cita con ${task.name}`} onClick={() => schedule(task)}>Agendar cita</button>
        ) : (
          leadLink(task, 'Abrir lead')
        );
    }
  };

  const filter = onlyAppointments?.agentFilter ?? '';
  const tasks = onlyAppointments
    ? data.tasks.filter(
        (t) => t.kind === 'CITA' && (!filter || (filter === 'none' ? !t.appointment!.assignedUserId : t.appointment!.assignedUserId === filter)),
      )
    : data.tasks;

  const row = (task: WorkTask) => (
    <MyWorkRow key={`${task.kind}-${task.key}`} item={task} showAdvisor={team} action={action(task)}>
      <span className="line-clamp-2">{taskText(task)}</span>
    </MyWorkRow>
  );

  const modals = (
    <>
      {outcome && <OutcomeModal target={outcome} onClose={() => setOutcome(null)} onSaved={saved} />}
      {scheduling && advisors && (
        <AppointmentModal
          mode={CREATE}
          preset={{
            target: {
              kind: 'lead',
              id: scheduling.leadId!,
              label: `Lead ${scheduling.refCode} – ${scheduling.name}`,
              propertyId: scheduling.property?.id ?? null,
              assignedUserId: scheduling.advisor?.id ?? null,
            },
            property: scheduling.property
              ? { id: scheduling.property.id, label: [scheduling.property.code, scheduling.property.address].filter(Boolean).join(' · ') }
              : null,
          }}
          advisors={advisors}
          canEdit
          canDelete={false}
          onClose={() => setScheduling(null)}
          onSaved={saved}
        />
      )}
    </>
  );

  const title = team ? 'Pendientes del equipo' : 'Te toca a ti';

  if (onlyAppointments) {
    return (
      <>
        {(errorBox || tasks.length > 0) && (
          <div className="mb-4 space-y-3">
            {errorBox}
            {tasks.length > 0 && <Card title={title} count={tasks.length}><Rows items={tasks} render={row} /></Card>}
          </div>
        )}
        {modals}
      </>
    );
  }

  const stages = STAGES.filter((s) => data.stageCounts[s]);

  return (
    <div className="space-y-6">
      {errorBox}
      <Card title={title} count={tasks.length}>
        {tasks.length ? (
          <Rows items={tasks} render={row} />
        ) : (
          <p className="flex items-center gap-2 px-4 py-5 text-sm text-gray-600">
            <CheckCircle2 size={18} className="text-green-600 shrink-0" aria-hidden />
            {team ? 'El equipo está al día: no hay nada pendiente.' : 'Estás al día: no tienes nada pendiente.'}
          </p>
        )}
      </Card>

      {data.today.length > 0 && (
        <Card title="Hoy">
          <Rows
            items={data.today}
            render={(item) => (
              <MyWorkRow key={item.key} item={item} showAdvisor={team} action={appointmentLink(item)}>
                Visita a las {formatEc(item.appointment!.startsAt, { weekday: undefined, day: undefined, month: undefined })}
                {item.property ? ` · Propiedad ${item.property.code}` : ''}
              </MyWorkRow>
            )}
          />
        </Card>
      )}

      {stages.length > 0 && (
        <Card title={team ? 'Leads del equipo' : 'Mis leads'}>
          <div className="flex flex-wrap items-center gap-2 px-4 py-3">
            {stages.map((s) => (
              <span key={s} className={`px-2.5 py-1 rounded-full border text-sm ${STAGE_COLOR[s]}`}>
                {STAGE_LABEL[s]} <strong className="tabular-nums">{data.stageCounts[s]}</strong>
              </span>
            ))}
            <Link to={team ? '/admin/leads' : `/admin/leads?asesor=${user?.id}`} className="ml-auto text-sm text-blue-600 hover:underline">Ver leads</Link>
          </div>
          {data.negotiations.length > 0 && (
            <div className="border-t border-gray-100">
              <h3 className="px-4 pt-3 text-sm font-medium text-gray-500">En negociación</h3>
              <Rows
                items={data.negotiations}
                render={(item) => (
                  <MyWorkRow key={item.key} item={item} showAdvisor={team} action={processLink(item)}>
                    {item.property && item.process ? (
                      <div className="max-w-md">
                        <span>Propiedad {item.property.code} · {item.process.missing ? `falta ${item.process.missing}` : 'proceso completo'}</span>
                        <ProgressBar value={item.process.progress} size="sm" />
                      </div>
                    ) : (
                      'Sin propiedad elegida'
                    )}
                  </MyWorkRow>
                )}
              />
            </div>
          )}
        </Card>
      )}
      {modals}
    </div>
  );
}

const CREATE = { kind: 'create' } as const;
