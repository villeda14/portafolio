import { itemsOf, moduloOf } from '../../state';
import { byId } from '../../utils/dom';
import { esc, splitTags } from '../../utils/html';
import { cardHtml } from './cards';
import { noteHtml } from './notes';
import { timelineItemHtml } from './timeline';
import type { Proyecto } from '../../types';

const RENDER = { tarjetas: cardHtml, notas: noteHtml, linea: timelineItemHtml } as const;
const LIST_CLASS = { tarjetas: 'cards-grid', notas: 'notes', linea: 'timeline' } as const;

const matches = (p: Proyecto, q: string) =>
  [p.titulo, p.descripcion, p.categoria, ...splitTags(p.tecnologias)].join(' ').toLowerCase().includes(q);

/** Vista "Ver todos": buscador + filtros por categoría sobre todos los elementos de un módulo. */
export function openBrowse(slug: string): void {
  const m = moduloOf(slug);
  if (!m) return;
  const dialog = byId<HTMLDialogElement>('dlg-all');
  const search = byId<HTMLInputElement>('all-q');
  const chips = byId('all-f');
  const list = byId('all-list');
  const items = itemsOf(m.slug);
  const cats = [...new Set(items.map((p) => p.categoria).filter((c): c is string => !!c))].sort();
  let category = '';

  byId('all-t').textContent = m.nombre;
  list.className = LIST_CLASS[m.tipo];
  search.value = '';

  const paint = () => {
    const q = search.value.trim().toLowerCase();
    const found = items.filter((p) => (!category || p.categoria === category) && (!q || matches(p, q)));
    byId('all-count').textContent = `${found.length} de ${items.length}`;
    list.innerHTML = found.length ? found.map(RENDER[m.tipo]).join('') : '<div class="empty"><i class="fa-solid fa-magnifying-glass"></i>Sin resultados.</div>';
    list.querySelectorAll('.card, .note, .t-item').forEach((el) => el.classList.add('in'));
    chips.innerHTML = cats.length < 2 ? '' : ['', ...cats].map((c) => `<button class="${c === category ? 'on' : ''}" data-cat="${esc(c)}">${c || 'Todos'}</button>`).join('');
  };

  search.oninput = paint;
  chips.onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-cat]');
    if (b) { category = b.dataset.cat ?? ''; paint(); }
  };
  paint();
  dialog.showModal();
  search.focus();
}

