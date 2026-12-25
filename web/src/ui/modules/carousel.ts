import { qsa } from '../../utils/dom';

/** Controles del carrusel horizontal (scroll-snap): flechas, estado y contador. */
export function initCarousels(): void {
  qsa('.carousel').forEach((root) => {
    const track = root.querySelector<HTMLElement>('.track');
    const prev = root.querySelector<HTMLButtonElement>('.car-btn.prev');
    const next = root.querySelector<HTMLButtonElement>('.car-btn.next');
    const count = document.getElementById(`c-${root.dataset.carousel}`);
    if (!track || !prev || !next) return;

    const cards = () => [...track.children] as HTMLElement[];
    const update = () => {
      const max = track.scrollWidth - track.clientWidth;
      prev.disabled = track.scrollLeft <= 4;
      next.disabled = track.scrollLeft >= max - 4;
      root.classList.toggle('no-scroll', max <= 4);
      const list = cards();
      if (count && list.length) {
        const first = list.findIndex((c) => c.offsetLeft + c.offsetWidth / 2 > track.scrollLeft) + 1;
        count.textContent = `${Math.max(first, 1)}–${Math.min(list.length, Math.max(first, 1) + Math.round(track.clientWidth / (list[0].offsetWidth + (parseFloat(getComputedStyle(track).columnGap) || 0))) - 1)} de ${list.length}`;
      }
    };
    const page = (dir: 1 | -1) => track.scrollBy({ left: dir * track.clientWidth * 0.85, behavior: 'smooth' });
    prev.onclick = () => page(-1);
    next.onclick = () => page(1);
    track.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
    addEventListener('resize', update);
    track.scrollTo({ left: 0 });
    update();
  });
}
