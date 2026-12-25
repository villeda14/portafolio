import { loadData } from '../api';
import { state } from '../state';
import { startBackground } from './background';
import { initDialogs } from './dialogs';
import { initDrawer, renderDrawerModules } from './drawer';
import { initProgress } from './progress';

/** Lo común a todas las páginas: fondo animado, barra de progreso, menú, diálogos y datos. */
export async function initChrome(options: { admin: boolean }): Promise<void> {
  startBackground();
  initProgress();
  initDrawer();
  initDialogs();
  await loadData();
  // el gestor de módulos sólo existe en la portada
  if (!options.admin) document.querySelector('.d-admin')?.remove();
  renderDrawerModules(state.modulos.filter((m) => state.modoApi || state.items.some((p) => p.seccion === m.slug)));
}
