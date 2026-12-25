import { adminRequest, loadData } from '../api';
import { moduloOf, state } from '../state';
import { initItemForm } from '../ui/admin/item-form';
import { initChrome } from '../ui/chrome';
import { initDemoViewer } from '../ui/demo-viewer';
import { observeReveals } from '../ui/reveal';
import { initTechForm } from '../ui/project/tech-form';
import { projectPageHtml } from '../ui/project/detail';
import { initViewerActions } from '../ui/viewer-actions';
import { byId } from '../utils/dom';

const id = Number(new URLSearchParams(location.search).get('id'));

function render(): void {
  const p = state.items.find((x) => x.id === id);
  const page = byId('page');
  if (!p) {
    page.innerHTML = '<div class="container proj"><a class="back" href="index.html"><i class="fa-solid fa-arrow-left"></i> Volver</a><div class="empty"><i class="fa-solid fa-circle-question"></i>No encontré este proyecto.</div></div>';
    return;
  }
  document.title = `${p.titulo} | Josué Daniel Villeda`;
  page.innerHTML = projectPageHtml(p);
  page.querySelectorAll('.tech-card').forEach((el) => el.classList.add('in'));
  observeReveals();
}

async function refresh(): Promise<void> {
  await loadData();
  render();
}

initDemoViewer();
initViewerActions();
const itemForm = initItemForm(refresh);
const techForm = initTechForm(refresh);

document.addEventListener('click', async (e) => {
  const t = e.target as HTMLElement;
  const get = (attr: string) => t.closest<HTMLElement>(`[${attr}]`)?.getAttribute(attr) ?? null;
  const pedit = get('data-pedit');
  if (pedit) { const p = state.items.find((x) => x.id === Number(pedit)); const m = p && moduloOf(p.seccion); if (p && m) itemForm.open(m, p); return; }
  const tadd = get('data-tadd');
  if (tadd) { techForm.open(Number(tadd)); return; }
  const tedit = get('data-tedit');
  if (tedit) { const item = state.tecnica.find((x) => x.id === Number(tedit)); if (item) techForm.open(item.proyecto_id, item); return; }
  const tdel = get('data-tdel');
  if (tdel && confirm('¿Eliminar esta capacidad técnica?')) { if ((await adminRequest('DELETE', `/tecnica/${tdel}`)).ok) await refresh(); }
});

await initChrome({ admin: false });
render();
