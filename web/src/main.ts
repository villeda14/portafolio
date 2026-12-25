import { loadData } from './api';
import { state } from './state';
import { initActions } from './ui/actions';
import { initItemForm } from './ui/admin/item-form';
import { initModulesManager } from './ui/admin/modules-manager';
import { initChrome } from './ui/chrome';
import { initDemoViewer } from './ui/demo-viewer';
import { renderDemoStrip } from './ui/demos-strip';
import { renderModules } from './ui/modules/render';
import { observeReveals } from './ui/reveal';
import { initStats } from './ui/stats';
import { initViewerActions } from './ui/viewer-actions';

/** Recarga datos y vuelve a pintar (se usa tras cualquier cambio de administración). */
async function refresh(): Promise<void> {
  await loadData();
  renderModules();
  renderDemoStrip();
}

observeReveals();
initDemoViewer();
initViewerActions();

const itemForm = initItemForm(refresh);
initModulesManager(refresh);
initActions({ openForm: itemForm.open, refresh });

await initChrome({ admin: true });
renderModules();
renderDemoStrip();
initStats();
console.info(`Portafolio cargado (${state.modoApi ? 'modo administrador' : 'modo estático'})`);
