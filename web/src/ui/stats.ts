import { demos } from '../demos/registry';
import { qsa, reduceMotion } from '../utils/dom';

/** Anima las cifras de la portada al entrar en pantalla. El número de demos se toma del registro. */
export function initStats(): void {
  const demosEl = document.querySelector<HTMLElement>('[data-count-demos]');
  if (demosEl) demosEl.dataset.count = String(Object.keys(demos).length);
  const nodes = qsa<HTMLElement>('[data-count]');
  const poner = (el: HTMLElement, n: number) => { el.textContent = String(Math.round(n)); };
  if (reduceMotion()) { nodes.forEach((el) => poner(el, Number(el.dataset.count))); return; }
  const obs = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      obs.unobserve(e.target);
      const el = e.target as HTMLElement, fin = Number(el.dataset.count), t0 = performance.now(), dur = 1100;
      const paso = (t: number) => {
        const k = Math.min(1, (t - t0) / dur);
        poner(el, fin * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(paso);
      };
      requestAnimationFrame(paso);
    }
  }, { threshold: 0.4 });
  nodes.forEach((el) => obs.observe(el));
}
