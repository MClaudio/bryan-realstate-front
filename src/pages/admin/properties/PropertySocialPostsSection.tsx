import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Pencil, Plus, Save } from 'lucide-react';
import api, { humanizeAxiosError } from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { toastError, toastSuccess } from '../../../utils/alerts';
import KeywordChips from '../../../components/social/KeywordChips';
import SocialPostFormModal from '../../../components/social/SocialPostFormModal';
import { PLATFORM_BADGE, PLATFORM_LABEL, type SocialPost } from '../../../components/social/socialTypes';

interface Props {
  property: { id: string; code: string; address: string };
}

const showError = (error: unknown) => {
  const { title, message } = humanizeAxiosError(error);
  toastError(message ? `${title}: ${message}` : title);
};

/**
 * Pestaña "Redes y captación" de la propiedad: sus publicaciones registradas por URL (cada una con
 * sus palabras clave) y las palabras clave globales de la propiedad.
 */
export default function PropertySocialPostsSection({ property }: Props) {
  const { can } = useAuth();
  const canView = can('social_posts', 'access');
  const canCreate = can('social_posts', 'create');
  const canEdit = can('social_posts', 'edit');
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [keywords, setKeywords] = useState<string[]>([]);
  const [savingKw, setSavingKw] = useState(false);
  const [editing, setEditing] = useState<SocialPost | null>(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    if (!canView) return;
    try {
      const [postsRes, kwRes] = await Promise.all([
        api.get('/social-posts', { params: { propertyId: property.id } }),
        api.get(`/social-posts/property/${property.id}/keywords`),
      ]);
      setPosts(postsRes.data);
      setKeywords(kwRes.data);
    } catch (error) {
      showError(error);
    }
  }, [canView, property.id]);

  useEffect(() => {
    load();
  }, [load]);

  if (!canView) return null;

  const saveKeywords = async () => {
    setSavingKw(true);
    try {
      const { data } = await api.put(`/social-posts/property/${property.id}/keywords`, { keywords });
      setKeywords(data);
      toastSuccess('Palabras clave guardadas');
    } catch (error) {
      showError(error);
    } finally {
      setSavingKw(false);
    }
  };

  return (
    <div className="mt-8 space-y-6">
      <div>
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-lg font-semibold text-gray-800">Publicaciones de captación</h3>
          {canCreate && (
            <button type="button" onClick={() => setCreating(true)} className="border border-blue-600 text-blue-600 px-3 py-1.5 rounded-lg hover:bg-blue-50 flex items-center gap-1 text-sm">
              <Plus size={16} /> Agregar publicación
            </button>
          )}
        </div>
        <p className="text-xs text-gray-500 mb-3">
          Pega la URL de cada post de Facebook, Instagram o TikTok de esta propiedad y su palabra clave. Quien comente la palabra recibe un mensaje privado
          (solo texto) con la información y se crea el lead.
        </p>
        {posts.length === 0 ? (
          <p className="text-sm text-gray-500">Esta propiedad no tiene publicaciones registradas.</p>
        ) : (
          <div className="space-y-2">
            {posts.map((p) => (
              <div key={p.id} className="border border-gray-200 rounded-lg p-3 flex flex-wrap items-center gap-3 text-sm">
                <span className={`text-xs px-2 py-0.5 rounded-full ${PLATFORM_BADGE[p.platform]}`}>{PLATFORM_LABEL[p.platform]}</span>
                {p.permalink ? (
                  <a href={p.permalink} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline flex items-center gap-1 max-w-xs truncate">
                    <ExternalLink size={12} /> {p.permalink.replace(/^https?:\/\/(www\.)?/, '')}
                  </a>
                ) : (
                  <span className="text-gray-500">{p.externalPostId ?? 'Difusión por palabra clave'}</span>
                )}
                <div className="flex flex-wrap gap-1">
                  {p.keywords.map((k) => <span key={k} className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">{k}</span>)}
                  {!p.keywords.length && !p.matchAnyComment && <span className="text-xs text-red-600">sin palabra clave</span>}
                </div>
                <span className="text-xs text-gray-500 ml-auto">
                  {p.stats?.comments ?? 0} comentarios · {p.stats?.leads ?? 0} leads · {p.isActive ? 'activa' : 'inactiva'}
                </span>
                {canEdit && (
                  <button type="button" aria-label="Editar publicación" className="text-blue-600 hover:text-blue-800" onClick={() => setEditing(p)}>
                    <Pencil size={16} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <h3 className="text-lg font-semibold text-gray-800 mb-1">Palabras clave globales</h3>
        <p className="text-xs text-gray-500 mb-2">
          Opcionales: se usan cuando alguien comenta en una publicación no registrada o escribe la palabra por WhatsApp. Si dos propiedades comparten una palabra,
          el agente le pregunta al cliente cuál le interesa.
        </p>
        <KeywordChips value={keywords} onChange={setKeywords} disabled={!canEdit && !canCreate} placeholder="Ej: terreno gualaceo" />
        {(canEdit || canCreate) && (
          <div className="flex justify-end mt-2">
            <button type="button" onClick={saveKeywords} disabled={savingKw} className="bg-blue-600 text-white px-3 py-1.5 rounded-lg hover:bg-blue-700 flex items-center gap-1 text-sm disabled:bg-blue-400">
              <Save size={14} /> {savingKw ? 'Guardando…' : 'Guardar palabras clave'}
            </button>
          </div>
        )}
      </div>

      {(creating || editing) && (
        <SocialPostFormModal
          open
          post={editing}
          fixedProperty={property}
          onClose={() => { setCreating(false); setEditing(null); }}
          onSaved={() => { setCreating(false); setEditing(null); load(); }}
        />
      )}
    </div>
  );
}
