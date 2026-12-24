import Swal from 'sweetalert2';
import api, { humanizeAxiosError } from '../../../services/api';
import { alertError, toastInfo, toastSuccess } from '../../../utils/alerts';

/**
 * Pide confirmación y elimina el lead (requiere permiso leads → Eliminar).
 * Devuelve true si se eliminó.
 */
export async function confirmAndDeleteLead(lead: { id: string; displayName: string; refCode: string }): Promise<boolean> {
  const { isConfirmed } = await Swal.fire({
    icon: 'warning',
    // titleText (no title): el nombre viene de redes sociales y no debe interpretarse como HTML.
    titleText: `¿Eliminar el lead ${lead.displayName}?`,
    html:
      `Se borrará el lead <b>${escapeHtml(lead.refCode)}</b> con todas sus conversaciones y mensajes, aquí y en Chatwoot. ` +
      'Si la persona vuelve a escribir, el asistente empezará de cero. ' +
      'Las citas y el cliente vinculado (si lo hay) se conservan. Esta acción no se puede deshacer.',
    showCancelButton: true,
    confirmButtonText: 'Eliminar',
    cancelButtonText: 'Cancelar',
    confirmButtonColor: '#dc2626',
    focusCancel: true,
  });
  if (!isConfirmed) return false;
  try {
    const { data } = await api.delete<{ chatwootPending?: boolean }>(`/leads/${lead.id}`);
    if (data?.chatwootPending) {
      toastInfo(`Lead ${lead.refCode} eliminado`, 'La integración está apagada: borre la conversación en Chatwoot a mano.');
    } else {
      toastSuccess(`Lead ${lead.refCode} eliminado`);
    }
    return true;
  } catch (error) {
    alertError('No se pudo eliminar el lead', humanizeAxiosError(error).message);
    return false;
  }
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
