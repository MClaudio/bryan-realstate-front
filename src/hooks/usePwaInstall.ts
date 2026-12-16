import { useSyncExternalStore } from 'react';

/** Evento de Chrome/Edge/Android para ofrecer la instalación (no existe en los tipos del DOM). */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

// El navegador lanza el evento una sola vez y puede ser antes de montar el panel (p. ej. en el login),
// por eso se captura a nivel de módulo (main.tsx importa este archivo).
let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

const setPrompt = (event: BeforeInstallPromptEvent | null) => {
  deferredPrompt = event;
  listeners.forEach((notify) => notify());
};

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    setPrompt(event as BeforeInstallPromptEvent);
  });
  window.addEventListener('appinstalled', () => setPrompt(null));
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const install = async () => {
  const event = deferredPrompt;
  if (!event) return;
  await event.prompt();
  await event.userChoice;
  setPrompt(null); // cada evento solo se puede usar una vez
};

/** `canInstall` solo es true si el navegador ofrece instalar y la app aún no está instalada. */
export const usePwaInstall = () => {
  const canInstall = useSyncExternalStore(subscribe, () => deferredPrompt !== null);
  return { canInstall, install };
};
