import { alertConfirm } from '../../../utils/alerts';

/** 409 de choque con otra visita: pregunta y reintenta con force. Devuelve null si el usuario no quiso seguir. */
export const withClashConfirm = async <T,>(send: (force: boolean) => Promise<T>): Promise<T | null> => {
  try {
    return await send(false);
  } catch (error) {
    const res = (error as { response?: { status?: number; data?: { message?: string } } }).response;
    if (res?.status !== 409) throw error;
    const { isConfirmed } = await alertConfirm('Se cruza con otra visita', `${res.data?.message ?? ''} ¿Agendar de todas formas?`);
    return isConfirmed ? send(true) : null;
  }
};
