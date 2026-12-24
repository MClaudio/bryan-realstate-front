import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { personName } from '../appointments/appointmentTypes';
import type { WorkItem } from './myWorkTypes';

const initials = (name: string) =>
  name
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('') || '?';

interface Props {
  item: WorkItem;
  /** Vista del ADMIN: quién lleva el lead. */
  showAdvisor: boolean;
  children: ReactNode;
  action: ReactNode;
}

/** Fila de "Te toca a ti": quién es, qué falta y el botón para resolverlo. */
export default function MyWorkRow({ item, showAdvisor, children, action }: Props) {
  const { can } = useAuth();
  const canOpenLead = !!item.leadId && (can('leads', 'view') || can('leads', 'edit'));
  return (
    <li className="flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-3">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <span aria-hidden className="shrink-0 w-10 h-10 rounded-full bg-blue-100 text-blue-800 text-sm font-semibold flex items-center justify-center">
          {initials(item.name)}
        </span>
        <div className="min-w-0 flex-1 lg:grid lg:grid-cols-[14rem_1fr] lg:items-center lg:gap-4">
          <div className="min-w-0">
            {canOpenLead ? (
              <Link to={`/admin/leads/${item.leadId}`} className="block font-semibold text-gray-900 hover:underline truncate">{item.name}</Link>
            ) : (
              <span className="block font-semibold text-gray-900 truncate">{item.name}</span>
            )}
            {showAdvisor && (
              <span className={`block text-xs truncate ${item.advisor ? 'text-gray-500' : 'text-amber-700'}`}>
                {item.advisor ? personName(item.advisor) : 'Sin asesor'}
              </span>
            )}
          </div>
          <div className="min-w-0 text-sm text-gray-600 break-words">{children}</div>
        </div>
      </div>
      <div className="flex gap-2 pl-13 sm:pl-0 shrink-0">{action}</div>
    </li>
  );
}
