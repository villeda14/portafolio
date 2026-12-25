import { demos } from '../demos/registry';
import { byId } from '../utils/dom';
import type { Proyecto } from '../types';

let unmount: (() => void) | null = null;

export function initDemoViewer(): void {
  byId<HTMLDialogElement>('dlg-demo').addEventListener('close', () => { unmount?.(); unmount = null; });
}

/** Cada apertura usa un contenedor nuevo: así no se acumulan escuchas de eventos de montajes anteriores. */
function contenedorNuevo(): HTMLElement {
  const viejo = byId('demo-body');
  const nuevo = viejo.cloneNode(false) as HTMLElement;
  viejo.replaceWith(nuevo);
  return nuevo;
}

/** Abre la demo interactiva registrada con la clave del proyecto. */
export function openDemo(p: Proyecto): void {
  const demo = p.demo ? demos[p.demo] : undefined;
  if (!demo) { alert('Esta demo todavía no está disponible.'); return; }
  unmount?.();
  byId('demo-t').textContent = `${p.titulo} · demo`;
  unmount = demo.mount(contenedorNuevo());
  byId<HTMLDialogElement>('dlg-demo').showModal();
}
