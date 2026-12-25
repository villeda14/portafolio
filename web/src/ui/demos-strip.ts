import { demos } from '../demos/registry';
import { state } from '../state';
import { byId } from '../utils/dom';
import { esc } from '../utils/html';
import { observeReveals } from './reveal';

/** Franja "Demos en vivo" de la portada: una tarjeta por cada proyecto que tiene demo registrada. */
export function renderDemoStrip(): void {
  const host = document.getElementById('demos-list');
  if (!host) return;
  const lista = state.items.filter((p) => p.demo && demos[p.demo]);
  byId('demos').hidden = lista.length === 0;
  // el botón principal de la portada lleva a las demos; si no hay ninguna, a la presentación
  document.getElementById('hero-cta')?.setAttribute('href', lista.length ? '#demos' : '#sobre-mi');
  host.innerHTML = lista.map((p) => {
    const d = demos[p.demo!];
    return `<article class="demo-card rv"><i class="fa-solid fa-${esc(d.icon)} demo-ico" aria-hidden="true"></i>
      <h3>${esc(d.title)}</h3><p>${esc(d.summary)}</p>
      <button class="btn btn-primary btn-sm" data-demo="${p.id}"><i class="fa-solid fa-play"></i> Probar ahora</button></article>`;
  }).join('');
  observeReveals();
}
