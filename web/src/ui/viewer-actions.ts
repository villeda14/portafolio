import { state } from '../state';
import { openDemo } from './demo-viewer';
import { openTopology } from './topology/viewer';

/** Botones "Explorar topología" y "Probar demo", disponibles en cualquier página. */
export function initViewerActions(): void {
  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const demo = t.closest<HTMLElement>('[data-demo]')?.dataset.demo;
    const topo = t.closest<HTMLElement>('[data-topo]')?.dataset.topo;
    const id = Number(demo ?? topo);
    const p = state.items.find((x) => x.id === id);
    if (!p) return;
    if (demo) openDemo(p);
    else void openTopology(p);
  });
}
