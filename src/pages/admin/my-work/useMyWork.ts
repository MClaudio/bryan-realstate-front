import { useCallback, useEffect, useRef, useState } from 'react';
import api, { humanizeAxiosError } from '../../../services/api';
import type { MyWork } from './myWorkTypes';

const REFRESH_MS = 2 * 60_000;

/** Pendientes del asesor. Se refrescan al llegar un aviso, al volver a la pestaña y cada 2 minutos. */
export function useMyWork(enabled: boolean) {
  const [data, setData] = useState<MyWork | null>(null);
  const [error, setError] = useState<string | null>(null);
  const request = useRef(0);

  const reload = useCallback(async () => {
    const seq = ++request.current;
    try {
      const res = await api.get<MyWork>('/my-work', { _silent: true } as never);
      if (seq !== request.current) return; // llegó tarde: ya hay otra carga en curso
      setData(res.data);
      setError(null);
    } catch (e) {
      if (seq === request.current) setError(humanizeAxiosError(e).message || 'Revisa tu conexión.');
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const refresh = () => {
      if (document.visibilityState === 'visible') reload();
    };
    const first = setTimeout(reload, 0);
    const every = setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('app:notification', refresh);
    return () => {
      clearTimeout(first);
      clearInterval(every);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('app:notification', refresh);
    };
  }, [enabled, reload]);

  return { data, error, reload };
}
