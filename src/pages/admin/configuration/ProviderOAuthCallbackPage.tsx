import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { humanizeAxiosError } from '../../../services/api';
import { alertError, toastInfo, toastSuccess } from '../../../utils/alerts';

const BACK = '/admin/configuracion?tab=connections';
/** Donde ConnectionsSection guarda las páginas de Meta cuando el usuario administra varias. */
export const META_PAGES_KEY = 'bre:meta-pages';

const LABEL = { meta: 'Meta (Facebook e Instagram)', tiktok: 'TikTok' } as const;

/** Retorno del OAuth de Meta o TikTok: envía `code` y `state` al backend, que guarda los tokens cifrados. */
export const ProviderOAuthCallbackPage = ({ provider }: { provider: 'meta' | 'tiktok' }) => {
  const navigate = useNavigate();
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current) return; // StrictMode monta dos veces y el state es de un solo uso
    sent.current = true;
    const run = async () => {
      const params = new URLSearchParams(window.location.search);
      const code = params.get('code') ?? params.get('auth_code');
      const state = params.get('state');
      if (params.get('error') || !code || !state) {
        alertError('Conexión cancelada', params.get('error_description') || `No se recibió la autorización de ${LABEL[provider]}.`);
        navigate(BACK, { replace: true });
        return;
      }
      try {
        const { data } = await api.post(`/integration-credentials/${provider}/callback`, { code, state });
        if (data?.needsPageSelection) {
          sessionStorage.setItem(META_PAGES_KEY, JSON.stringify(data.pages ?? []));
          toastInfo('Elige la página', 'Tu usuario administra varias páginas: elige cuál conectar.');
        } else {
          toastSuccess(`${LABEL[provider]} conectado`);
        }
      } catch (error) {
        const { title, message } = humanizeAxiosError(error);
        alertError(title, message || `No se pudo conectar ${LABEL[provider]}.`);
      }
      navigate(BACK, { replace: true });
    };
    void run();
  }, [navigate, provider]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="bg-white shadow-md rounded-xl p-8 max-w-md w-full text-center">
        <h1 className="text-xl font-bold text-gray-800 mb-2">Conectando {LABEL[provider]}</h1>
        <p className="text-gray-600 text-sm">Estamos guardando la autorización, espera un momento…</p>
      </div>
    </div>
  );
};
