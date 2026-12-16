import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Megaphone, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import api, { humanizeAxiosError } from '../../../services/api';
import { Can } from '../../../components/common/Can';
import { useAuth } from '../../../context/AuthContext';
import { alertConfirm, toastError, toastSuccess } from '../../../utils/alerts';
import SocialPostFormModal from '../../../components/social/SocialPostFormModal';
import {
  PLATFORM_BADGE,
  PLATFORM_LABEL,
  SOURCE_LABEL,
  type SocialPlatform,
  type SocialPost,
} from '../../../components/social/socialTypes';

const showError = (error: unknown) => {
  const { title, message } = humanizeAxiosError(error);
  toastError(message ? `${title}: ${message}` : title);
};

/** Publicaciones con palabra clave (Facebook, Instagram, TikTok y WhatsApp). */
export default function SocialPostsPage() {
  const { can } = useAuth();
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [platform, setPlatform] = useState<SocialPlatform | ''>('');
  const [active, setActive] = useState<'' | 'true' | 'false'>('');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<SocialPost | null>(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/social-posts', { params: { ...(platform ? { platform } : {}), ...(active ? { active } : {}) } });
      setPosts(data);
    } catch (error) {
      showError(error);
    } finally {
      setLoading(false);
    }
  }, [platform, active]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleActive = async (post: SocialPost) => {
    try {
      await api.patch(`/social-posts/${post.id}`, { isActive: !post.isActive });
      setPosts((list) => list.map((p) => (p.id === post.id ? { ...p, isActive: !post.isActive } : p)));
    } catch (error) {
      showError(error);
    }
  };

  const remove = async (post: SocialPost) => {
    const { isConfirmed } = await alertConfirm('¿Eliminar esta publicación?', 'Los comentarios nuevos ya no recibirán respuesta automática.');
    if (!isConfirmed) return;
    try {
      await api.delete(`/social-posts/${post.id}`);
      setPosts((list) => list.filter((p) => p.id !== post.id));
      toastSuccess('Publicación eliminada');
    } catch (error) {
      showError(error);
    }
  };

  const migrate = async () => {
    const { isConfirmed } = await alertConfirm(
      'Importar los links de las propiedades',
      'Se registran como publicaciones los links de Facebook, Instagram y TikTok que ya tienen las propiedades. Quedan inactivas hasta que les pongas palabras clave.',
    );
    if (!isConfirmed) return;
    try {
      const { data } = await api.post('/social-posts/migrate-property-urls');
      toastSuccess(`Importadas: ${data.created} · ya existían: ${data.skipped} · con error: ${data.failed.length}`);
      load();
    } catch (error) {
      showError(error);
    }
  };

  const q = search.trim().toLowerCase();
  const visible = posts.filter(
    (p) => !q || p.property?.code.toLowerCase().includes(q) || p.keywords.some((k) => k.includes(q)) || (p.permalink ?? '').toLowerCase().includes(q),
  );

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2"><Megaphone size={24} /> Publicaciones</h1>
          <p className="text-sm text-gray-500">
            Cuando alguien comenta la palabra clave en una publicación, recibe un mensaje privado con la información de la propiedad y se crea el lead.
          </p>
        </div>
        <div className="flex gap-2">
          <Can module="social_posts" action="create">
            <button type="button" onClick={migrate} className="border border-gray-300 text-gray-700 px-3 py-2 rounded-lg hover:bg-gray-50 flex items-center gap-2 text-sm">
              <RefreshCw size={16} /> Importar links de propiedades
            </button>
          </Can>
          <Can module="social_posts" action="create">
            <button type="button" onClick={() => setCreating(true)} className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2 text-sm">
              <Plus size={16} /> Nueva publicación
            </button>
          </Can>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200">
        <div className="p-4 border-b flex flex-wrap gap-3">
          <input className="p-2 border border-gray-300 rounded-md text-sm w-64" placeholder="Buscar por código, palabra o link" value={search} onChange={(e) => setSearch(e.target.value)} />
          <select className="p-2 border border-gray-300 rounded-md text-sm" value={platform} onChange={(e) => setPlatform(e.target.value as SocialPlatform | '')}>
            <option value="">Todas las plataformas</option>
            {(Object.keys(PLATFORM_LABEL) as SocialPlatform[]).map((p) => <option key={p} value={p}>{PLATFORM_LABEL[p]}</option>)}
          </select>
          <select className="p-2 border border-gray-300 rounded-md text-sm" value={active} onChange={(e) => setActive(e.target.value as '' | 'true' | 'false')}>
            <option value="">Activas e inactivas</option>
            <option value="true">Solo activas</option>
            <option value="false">Solo inactivas</option>
          </select>
        </div>

        {loading ? (
          <p className="p-6 text-sm text-gray-500">Cargando…</p>
        ) : visible.length === 0 ? (
          <p className="p-6 text-sm text-gray-500">No hay publicaciones registradas.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b bg-gray-50">
                  <th className="py-3 px-4">Publicación</th>
                  <th className="py-3 px-4">Propiedad</th>
                  <th className="py-3 px-4">Palabras clave</th>
                  <th className="py-3 px-4 text-center" title="Comentarios recibidos / con coincidencia">Comentarios</th>
                  <th className="py-3 px-4 text-center">DMs</th>
                  <th className="py-3 px-4 text-center">Leads</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4" />
                </tr>
              </thead>
              <tbody>
                {visible.map((p) => (
                  <tr key={p.id} className="border-b last:border-0 align-top">
                    <td className="py-3 px-4">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${PLATFORM_BADGE[p.platform]}`}>{PLATFORM_LABEL[p.platform]}</span>
                      <span className="text-xs text-gray-500 ml-2">{SOURCE_LABEL[p.sourceType]}</span>
                      {p.permalink && (
                        <a href={p.permalink} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-blue-600 hover:underline mt-1 max-w-[220px] truncate">
                          <ExternalLink size={12} /> {p.permalink.replace(/^https?:\/\/(www\.)?/, '')}
                        </a>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-medium text-gray-800">{p.property?.code ?? '—'}</span>
                      <p className="text-xs text-gray-500">{p.property?.city?.name ?? ''}</p>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1">
                        {p.keywords.map((k) => <span key={k} className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">{k}</span>)}
                        {p.matchAnyComment && <span className="text-xs px-2 py-0.5 rounded-full bg-yellow-50 text-yellow-700">cualquier comentario</span>}
                        {!p.keywords.length && !p.matchAnyComment && <span className="text-xs text-red-600">sin palabra clave</span>}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-center">{p.stats?.comments ?? 0} / {p.stats?.matched ?? 0}</td>
                    <td className="py-3 px-4 text-center">
                      {p.stats?.dmSent ?? 0}
                      {(p.stats?.dmFailed ?? 0) > 0 && <span className="text-xs text-red-600 block">{p.stats?.dmFailed} fallidos</span>}
                    </td>
                    <td className="py-3 px-4 text-center">{p.stats?.leads ?? 0}</td>
                    <td className="py-3 px-4">
                      <button type="button" disabled={!can('social_posts', 'edit')} onClick={() => toggleActive(p)}
                        className={`text-xs px-2 py-0.5 rounded-full ${p.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                        {p.isActive ? 'Activa' : 'Inactiva'}
                      </button>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex gap-2 justify-end">
                        <Can module="social_posts" action="edit">
                          <button type="button" aria-label="Editar" className="text-blue-600 hover:text-blue-800" onClick={() => setEditing(p)}><Pencil size={16} /></button>
                        </Can>
                        <Can module="social_posts" action="delete">
                          <button type="button" aria-label="Eliminar" className="text-red-500 hover:text-red-700" onClick={() => remove(p)}><Trash2 size={16} /></button>
                        </Can>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {(creating || editing) && (
        <SocialPostFormModal
          open
          post={editing}
          onClose={() => { setCreating(false); setEditing(null); }}
          onSaved={() => { setCreating(false); setEditing(null); load(); }}
        />
      )}
    </div>
  );
}
