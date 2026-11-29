import Swal from 'sweetalert2';
import api, { humanizeAxiosError } from '../../../services/api';
import { toastError, toastSuccess } from '../../../utils/alerts';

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
      `Se borrará el lead <b>${escapeHtml(lead.refCode)}</b> con su historial de etapas y asignaciones. ` +
      'Los mensajes, citas y el cliente vinculado (si lo hay) se conservan. Esta acción no se puede deshacer.',
    showCancelButton: true,
    confirmButtonText: 'Eliminar',
    cancelButtonText: 'Cancelar',
    confirmButtonColor: '#dc2626',
    focusCancel: true,
  });
  if (!isConfirmed) return false;
  try {
    await api.delete(`/leads/${lead.id}`);
    toastSuccess(`Lead ${lead.refCode} eliminado`);
    return true;
  } catch (error) {
    const { title, message } = humanizeAxiosError(error);
    toastError(message ? `${title}: ${message}` : title);
    return false;
  }
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
