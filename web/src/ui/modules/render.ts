import { itemsOf, state } from '../../state';
import { byId } from '../../utils/dom';
import { esc } from '../../utils/html';
import { observeReveals } from '../reveal';
import { renderDrawerModules } from '../drawer';
import { cardHtml } from './cards';
import { initCarousels } from './carousel';
import { noteHtml } from './notes';
import { timelineItemHtml } from './timeline';
import type { Modulo } from '../../types';

const KICKER = { tarjetas: 'Proyectos', notas: 'Notas', linea: 'Trayectoria' } as const;
const CONTAINER = { tarjetas: 'track', notas: 'notes', linea: 'timeline' } as const;
const EMPTY = { tarjetas: 'fa-folder-open', notas: 'fa-pen-to-square', linea: 'fa-trophy' } as const;

/** Cuántos elementos se muestran en la página antes de "Ver todos" (las tarjetas usan carrusel). */
const PREVIEW_LIMIT = { notas: 3, linea: 4 } as const;

const empty = (icon: string) => `<div class="empty"><i class="fa-solid ${icon}"></i>Este módulo aún está vacío.</div>`;

/** Pinta el contenido (y filtros) de un módulo. */
function paintModule(m: Modulo): void {
  const list = byId(`l-${m.slug}`);
  const items = itemsOf(m.slug);

  if (m.tipo === 'tarjetas') {
    const filters = byId(`f-${m.slug}`);
    const cats = [...new Set(items.map((p) => p.categoria).filter((c): c is string => !!c))].sort();
    if (state.filtros[m.slug] && !cats.includes(state.filtros[m.slug])) state.filtros[m.slug] = '';
    const active = state.filtros[m.slug] ?? '';
    filters.innerHTML = cats.length < 2 ? '' : ['', ...cats]
      .map((c) => `<button class="${c === active ? 'on' : ''}" data-cat="${esc(c)}">${c || 'Todos'}</button>`).join('');
    filters.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.addEventListener('click', () => {
      state.filtros[m.slug] = b.dataset.cat ?? '';
      paintModule(m);
    }));
    const visible = items.filter((p) => !active || p.categoria === active);
    list.innerHTML = visible.length ? visible.map(cardHtml).join('') : empty(EMPTY[m.tipo]);
    initCarousels();
  } else {
    const render = m.tipo === 'notas' ? noteHtml : timelineItemHtml;
    const limit = PREVIEW_LIMIT[m.tipo];
    list.innerHTML = items.length ? items.slice(0, limit).map(render).join('') : empty(EMPTY[m.tipo]);
    byId(`more-${m.slug}`).innerHTML = items.length > limit
      ? `<button class="btn btn-outline btn-sm" data-all="${esc(m.slug)}">Ver todas (${items.length})</button>` : '';
  }
  observeReveals();
}

/** Reconstruye todas las secciones de módulos y el menú. */
export function renderModules(): void {
  // En la página pública se ocultan los módulos sin contenido; en modo administrador se ven todos.
  const visibles = state.modulos.filter((m) => state.modoApi || itemsOf(m.slug).length > 0);
  byId('modulos').innerHTML = visibles.map((m, i) => `<div class="link"></div>
<section id="m-${esc(m.slug)}"><div class="container">
  <div class="sec-bar rv"><div class="sec-head" style="margin-bottom:var(--s6)">
    <div class="sec-idx">${String(i + 4).padStart(2, '0')} · ${KICKER[m.tipo]}</div><h2>${esc(m.nombre)}</h2>${m.descripcion ? `<p>${esc(m.descripcion)}</p>` : ''}</div>
    ${state.modoApi ? `<button class="btn btn-outline btn-sm" data-add="${esc(m.slug)}"><i class="fa-solid fa-plus"></i> Agregar</button>` : ''}</div>
  ${m.tipo === 'tarjetas' ? `<div class="filters" id="f-${esc(m.slug)}"></div>
  <div class="carousel" data-carousel="${esc(m.slug)}">
    <div class="track" id="l-${esc(m.slug)}" tabindex="0" aria-label="${esc(m.nombre)}"></div>
    <button class="car-btn prev" aria-label="Anterior"><i class="fa-solid fa-chevron-left"></i></button>
    <button class="car-btn next" aria-label="Siguiente"><i class="fa-solid fa-chevron-right"></i></button>
  </div>
  <div class="car-foot"><span class="car-count" id="c-${esc(m.slug)}"></span>${itemsOf(m.slug).length > 1 ? `<button class="btn btn-outline btn-sm" data-all="${esc(m.slug)}"><i class="fa-solid fa-grip"></i> Ver todos (${itemsOf(m.slug).length})</button>` : ''}</div>`
  : `<div class="${CONTAINER[m.tipo]}" id="l-${esc(m.slug)}"></div><div class="more" id="more-${esc(m.slug)}"></div>`}
</div></section>`).join('');

  renderDrawerModules(visibles);
  visibles.forEach(paintModule);
  observeReveals();
}
