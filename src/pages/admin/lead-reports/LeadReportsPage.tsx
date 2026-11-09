import { useCallback, useEffect, useState } from 'react';
import { BarChart3, ExternalLink } from 'lucide-react';
import api, { humanizeAxiosError } from '../../../services/api';
import { toastError } from '../../../utils/alerts';
import { CHANNEL_LABEL, STAGE_LABEL, type LeadChannel, type LeadStage } from '../../../utils/leadLabels';

interface Summary {
  totals: { leads: number; unattendedNow: number; appointments: number; won: number; reachedVisit: number };
  byChannel: { source: LeadChannel; total: number }[];
  byStage: { stage: LeadStage; total: number }[];
  byDay: { day: string; total: number }[];
  commentFunnel: { platform: string; comments: number; matched: number; replied: number; failed: number }[];
  appointmentsByStatus: { status: string; total: number }[];
  topPosts: { socialPostId: string; leads: number; platform: string | null; permalink: string | null; keywords: string[]; propertyCode: string | null }[];
  topKeywords: { keyword: string; total: number }[];
  firstResponse: { source: LeadChannel; avg_min: number | null; median_min: number | null; n: number }[];
  byAdvisor: { userId: string | null; name: string; leads: number; visits: number; won: number; lost: number }[];
}

const PLATFORM: Record<string, string> = { FACEBOOK: 'Facebook', INSTAGRAM: 'Instagram', TIKTOK: 'TikTok', WHATSAPP: 'WhatsApp' };
const ymd = (d: Date) => new Date(d.getTime() - 5 * 3600_000).toISOString().slice(0, 10);
const minutes = (m: number | null) => (m === null ? '—' : m < 60 ? `${Math.round(m)} min` : `${(m / 60).toFixed(1)} h`);

/** Barras horizontales simples (sin librería de gráficos). */
function HBars({ rows }: { rows: { label: string; value: number; hint?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="text-sm text-gray-500">Sin datos en el periodo.</p>;
  return (
    <div className="space-y-2">
      {rows.map((r) => (
        <div key={r.label} className="text-sm">
          <div className="flex justify-between text-gray-700"><span>{r.label}</span><span className="font-medium">{r.value}{r.hint ? <span className="text-gray-400 font-normal"> {r.hint}</span> : null}</span></div>
          <div className="h-2 bg-gray-100 rounded" role="presentation">
            <div className="h-2 bg-blue-500 rounded" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

const Card = ({ title, value, hint, tone = 'text-gray-800' }: { title: string; value: string | number; hint?: string; tone?: string }) => (
  <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
    <p className="text-xs text-gray-500">{title}</p>
    <p className={`text-2xl font-bold ${tone}`}>{value}</p>
    {hint && <p className="text-xs text-gray-400">{hint}</p>}
  </div>
);

/** Reportes de captación: canales, embudo, comentarios, publicaciones, respuesta y asesores. */
export default function LeadReportsPage() {
  const [from, setFrom] = useState(() => ymd(new Date(Date.now() - 29 * 86400_000)));
  const [to, setTo] = useState(() => ymd(new Date()));
  const [data, setData] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/lead-reports/summary', {
        params: { from: new Date(`${from}T00:00:00-05:00`).toISOString(), to: new Date(`${to}T23:59:59-05:00`).toISOString() },
      });
      setData(data);
    } catch (error) {
      const { title, message } = humanizeAxiosError(error);
      toastError(message ? `${title}: ${message}` : title);
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => {
    load();
  }, [load]);

  const maxDay = Math.max(1, ...(data?.byDay.map((d) => d.total) ?? [0]));
  const conversion = (n: number) => (data && data.totals.leads ? `${Math.round((n / data.totals.leads) * 100)}%` : '—');

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2"><BarChart3 size={24} /> Captación</h1>
        <div className="flex items-center gap-2 text-sm">
          <input type="date" className="p-2 border border-gray-300 rounded-md" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
          <span>a</span>
          <input type="date" className="p-2 border border-gray-300 rounded-md" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>

      {loading && !data && <p className="text-sm text-gray-500">Cargando…</p>}
      {data && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <Card title="Leads del periodo" value={data.totals.leads} />
            <Card title="Llegaron a visita" value={data.totals.reachedVisit} hint={conversion(data.totals.reachedVisit)} />
            <Card title="Ganados" value={data.totals.won} hint={conversion(data.totals.won)} tone="text-green-700" />
            <Card title="Citas creadas" value={data.totals.appointments} />
            <Card title="Sin atender ahora (+2 h)" value={data.totals.unattendedNow} tone={data.totals.unattendedNow ? 'text-red-600' : 'text-gray-800'} />
          </div>

          <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
            <h2 className="font-semibold text-gray-800 mb-3">Leads por día</h2>
            {data.byDay.length === 0 ? <p className="text-sm text-gray-500">Sin datos en el periodo.</p> : (
              <div className="flex items-end gap-1 h-40" role="img" aria-label="Leads por día">
                {data.byDay.map((d) => (
                  <div key={d.day} className="flex-1 flex flex-col items-center justify-end h-full group" title={`${d.day}: ${d.total}`}>
                    <span className="text-[10px] text-gray-500 opacity-0 group-hover:opacity-100">{d.total}</span>
                    <div className="w-full bg-blue-500 rounded-t" style={{ height: `${(d.total / maxDay) * 100}%`, minHeight: 2 }} />
                    <span className="text-[9px] text-gray-400 mt-1 rotate-45 origin-left whitespace-nowrap">{d.day.slice(5)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
              <h2 className="font-semibold text-gray-800 mb-3">Por canal</h2>
              <HBars rows={data.byChannel.map((c) => ({ label: CHANNEL_LABEL[c.source] ?? c.source, value: c.total }))} />
            </section>
            <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
              <h2 className="font-semibold text-gray-800 mb-3">Embudo por etapa</h2>
              <HBars rows={data.byStage.map((s) => ({ label: STAGE_LABEL[s.stage], value: s.total }))} />
            </section>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
              <h2 className="font-semibold text-gray-800 mb-3">Comentarios → respuesta</h2>
              {data.commentFunnel.length === 0 ? <p className="text-sm text-gray-500">Sin comentarios en el periodo.</p> : (
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-gray-500 border-b"><th className="py-1">Red</th><th>Comentarios</th><th>Con palabra</th><th>Respondidos</th><th>Fallidos</th></tr></thead>
                  <tbody>
                    {data.commentFunnel.map((f) => (
                      <tr key={f.platform} className="border-b last:border-0">
                        <td className="py-1">{PLATFORM[f.platform] ?? f.platform}</td><td>{f.comments}</td><td>{f.matched}</td><td>{f.replied}</td>
                        <td className={f.failed ? 'text-red-600' : ''}>{f.failed}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
            <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
              <h2 className="font-semibold text-gray-800 mb-3">Tiempo de primera respuesta</h2>
              {data.firstResponse.length === 0 ? <p className="text-sm text-gray-500">Sin datos en el periodo.</p> : (
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-gray-500 border-b"><th className="py-1">Canal</th><th>Promedio</th><th>Mediana</th><th>Leads</th></tr></thead>
                  <tbody>
                    {data.firstResponse.map((r) => (
                      <tr key={r.source} className="border-b last:border-0">
                        <td className="py-1">{CHANNEL_LABEL[r.source] ?? r.source}</td><td>{minutes(r.avg_min)}</td><td>{minutes(r.median_min)}</td><td>{r.n}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
              <h2 className="font-semibold text-gray-800 mb-3">Publicaciones con más leads</h2>
              {data.topPosts.length === 0 ? <p className="text-sm text-gray-500">Sin datos en el periodo.</p> : (
                <ul className="space-y-2 text-sm">
                  {data.topPosts.map((p) => (
                    <li key={p.socialPostId} className="flex justify-between gap-2">
                      <span className="truncate">
                        {PLATFORM[p.platform ?? ''] ?? p.platform} · {p.propertyCode ?? '—'} · {p.keywords.join(', ')}
                        {p.permalink && <a href={p.permalink} target="_blank" rel="noopener noreferrer" className="inline-flex ml-1 text-blue-600" aria-label="Abrir publicación"><ExternalLink size={12} /></a>}
                      </span>
                      <span className="font-medium shrink-0">{p.leads}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
              <h2 className="font-semibold text-gray-800 mb-3">Palabras clave más usadas</h2>
              <HBars rows={data.topKeywords.map((k) => ({ label: k.keyword, value: k.total }))} />
            </section>
          </div>

          <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
            <h2 className="font-semibold text-gray-800 mb-3">Rendimiento por asesor</h2>
            {data.byAdvisor.length === 0 ? <p className="text-sm text-gray-500">Sin datos en el periodo.</p> : (
              <table className="w-full text-sm">
                <thead><tr className="text-left text-gray-500 border-b"><th className="py-1">Asesor</th><th>Leads</th><th>Llegaron a visita</th><th>Ganados</th><th>Perdidos</th><th>Conversión</th></tr></thead>
                <tbody>
                  {data.byAdvisor.map((a) => (
                    <tr key={a.userId ?? 'none'} className="border-b last:border-0">
                      <td className="py-1">{a.name}</td><td>{a.leads}</td><td>{a.visits}</td><td className="text-green-700">{a.won}</td><td>{a.lost}</td>
                      <td>{a.leads ? `${Math.round((a.won / a.leads) * 100)}%` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
