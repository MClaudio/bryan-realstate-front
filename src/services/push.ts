import api from './api';

/**
 * Notificaciones del navegador (Web Push): citas asignadas, leads asignados y cambios de etapa, aunque la
 * plataforma esté cerrada. El permiso se pide con un clic (los navegadores lo exigen).
 */
export type PushStatus = 'unsupported' | 'unavailable' | 'denied' | 'default' | 'enabled' | 'disabled';

const SW_URL = '/sw.js';

export const pushSupported = (): boolean =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const urlBase64ToUint8Array = (base64: string): Uint8Array<ArrayBuffer> => {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
};

let publicKeyCache: string | null | undefined;
const serverPublicKey = async (): Promise<string | null> => {
  if (publicKeyCache !== undefined) return publicKeyCache;
  try {
    const { data } = await api.get<{ publicKey: string | null }>('/notifications/push/public-key', { _silent: true } as never);
    publicKeyCache = data.publicKey;
  } catch {
    publicKeyCache = null;
  }
  return publicKeyCache;
};

export const registerServiceWorker = async (): Promise<ServiceWorkerRegistration | null> => {
  if (!pushSupported()) return null;
  try {
    await navigator.serviceWorker.register(SW_URL);
    return await navigator.serviceWorker.ready;
  } catch {
    return null;
  }
};

const currentSubscription = async (): Promise<PushSubscription | null> => {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration(SW_URL);
  return (await reg?.pushManager.getSubscription()) ?? null;
};

/** Envía al backend la suscripción de este dispositivo (solo endpoint y claves). */
const saveSubscription = async (sub: PushSubscription) => {
  const json = sub.toJSON();
  await api.post('/notifications/push/subscribe', { endpoint: json.endpoint, keys: json.keys }, { _silent: true } as never);
};

export const pushStatus = async (): Promise<PushStatus> => {
  if (!pushSupported()) return 'unsupported';
  if (!(await serverPublicKey())) return 'unavailable';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission === 'default') return 'default';
  return (await currentSubscription()) ? 'enabled' : 'disabled';
};

/** Pide permiso (desde un clic), suscribe este dispositivo y lo registra para el usuario actual. */
export const enablePush = async (): Promise<PushStatus> => {
  if (!pushSupported()) return 'unsupported';
  const key = await serverPublicKey();
  if (!key) return 'unavailable';
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'default';
  const reg = await registerServiceWorker();
  if (!reg) return 'unsupported';
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) }));
  await saveSubscription(sub);
  return 'enabled';
};

/** Deja de recibir avisos en este dispositivo (también al cerrar sesión). Nunca lanza. */
export const disablePush = async (): Promise<void> => {
  try {
    const sub = await currentSubscription();
    if (!sub) return;
    await api.delete('/notifications/push/subscribe', { data: { endpoint: sub.endpoint }, _silent: true } as never).catch(() => undefined);
    await sub.unsubscribe();
  } catch {
    // sin conexión o sin permiso: no bloquea el cierre de sesión
  }
};

/**
 * Al iniciar sesión: si el permiso ya está concedido, vuelve a suscribir este dispositivo al usuario actual
 * (en el mismo navegador puede haber entrado otra persona). Nunca lanza.
 */
export const syncPushOnLogin = async (): Promise<void> => {
  try {
    if (!pushSupported() || Notification.permission !== 'granted') return;
    const key = await serverPublicKey();
    if (!key) return;
    const reg = await registerServiceWorker();
    if (!reg) return;
    const sub =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) }));
    await saveSubscription(sub);
  } catch {
    // ignorado: el usuario puede activarlo desde el panel de notificaciones
  }
};
