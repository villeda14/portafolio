import { adminRequest } from '../../api';
import { state } from '../../state';
import { byId } from '../../utils/dom';
import { esc } from '../../utils/html';
import type { TecnicaItem } from '../../types';

/** Formulario para agregar o editar una capacidad del área técnica de un proyecto. */
export function initTechForm(refresh: () => Promise<void>): { open: (proyectoId: number, item?: TecnicaItem) => void } {
  const dialog = byId<HTMLDialogElement>('dlg-tech');
  const form = byId<HTMLFormElement>('tech-form');
  const msg = byId('tf-msg');
  const val = (id: string) => byId<HTMLInputElement | HTMLTextAreaElement>(id).value;

  function open(proyectoId: number, item?: TecnicaItem) {
    form.reset();
    msg.textContent = '';
    byId<HTMLInputElement>('tf-id').value = item ? String(item.id) : '';
    byId<HTMLInputElement>('tf-proyecto').value = String(proyectoId);
    byId('tech-t').textContent = item ? 'Editar capacidad técnica' : 'Nueva capacidad técnica';
    const cats = [...new Set(state.tecnica.map((t) => t.categoria).filter(Boolean))];
    byId('tf-cats').innerHTML = cats.map((c) => `<option value="${esc(c)}">`).join('');
    if (item) {
      byId<HTMLInputElement>('tf-titulo').value = item.titulo;
      byId<HTMLInputElement>('tf-cat').value = item.categoria ?? '';
      byId<HTMLTextAreaElement>('tf-desc').value = item.descripcion;
      byId<HTMLInputElement>('tf-tec').value = item.tecnologias ?? '';
    }
    dialog.showModal();
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = val('tf-id');
    const body = { proyecto_id: Number(val('tf-proyecto')), titulo: val('tf-titulo'), categoria: val('tf-cat'), descripcion: val('tf-desc'), tecnologias: val('tf-tec') };
    msg.textContent = 'Guardando…';
    const r = await adminRequest(id ? 'PUT' : 'POST', id ? `/tecnica/${id}` : '/tecnica', body);
    if (r.ok) { dialog.close(); await refresh(); }
    else msg.textContent = r.status === 401 ? 'Clave incorrecta.' : ((await r.json()) as { error?: string }).error ?? 'Error al guardar';
  });

  return { open };
}
