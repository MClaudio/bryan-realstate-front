import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CalendarCheck, Magnet, Trophy } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

interface Totals {
  leads: number;
  unattendedNow: number;
  appointments: number;
  won: number;
}

/** Tarjetas de captación (últimos 7 días) en el Dashboard. Solo para quien ve "Captación". */
export default function LeadCaptureWidget() {
  const { can } = useAuth();
  const allowed = can('lead_reports', 'access');
  const [totals, setTotals] = useState<Totals | null>(null);

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    api
      .get('/lead-reports/summary', { params: { from: new Date(Date.now() - 7 * 86400_000).toISOString() }, _silent: true } as never)
      .then(({ data }) => !cancelled && setTotals(data.totals))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [allowed]);

  if (!allowed || !totals) return null;

  const tiles = [
    { label: 'Leads (7 días)', value: totals.leads, icon: Magnet, to: '/admin/leads', tone: 'bg-indigo-500' },
    { label: 'Sin atender (+2 h)', value: totals.unattendedNow, icon: AlertTriangle, to: '/admin/leads', tone: totals.unattendedNow ? 'bg-red-500' : 'bg-gray-400' },
    { label: 'Citas (7 días)', value: totals.appointments, icon: CalendarCheck, to: '/admin/citas', tone: 'bg-amber-500' },
    { label: 'Ganados (7 días)', value: totals.won, icon: Trophy, to: '/admin/captacion', tone: 'bg-green-500' },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-lg font-semibold text-gray-800">Captación</h2>
        <Link to="/admin/captacion" className="text-sm text-blue-600 hover:underline">Ver reportes</Link>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {tiles.map((t) => (
          <Link key={t.label} to={t.to} className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 flex items-center gap-3 hover:shadow-md transition">
            <span className={`${t.tone} text-white rounded-lg p-2`}><t.icon size={20} /></span>
            <span>
              <span className="block text-xs text-gray-500">{t.label}</span>
              <span className="block text-2xl font-bold text-gray-800">{t.value}</span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
