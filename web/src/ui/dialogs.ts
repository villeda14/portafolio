import { byId, qsa, reduceMotion } from '../utils/dom';

/** Las miniaturas en video se reproducen (mudas y en bucle) sólo mientras están a la vista. */
function initThumbnailVideos(): void {
  if (reduceMotion()) return;
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) { const v = e.target as HTMLVideoElement; if (e.isIntersecting) void v.play().catch(() => undefined); else v.pause(); }
  }, { threshold: 0.5 });
  const scan = () => qsa<HTMLVideoElement>('video[data-hover-play]').forEach((v) => { if (!v.dataset.watched) { v.dataset.watched = '1'; io.observe(v); } });
  new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
  scan();
}

/** Cierre genérico de <dialog> (botón ✕ y clic en el fondo) y miniaturas en video. */
export function initDialogs(): void {
  initThumbnailVideos();
  qsa('[data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog')?.close()));
  qsa<HTMLDialogElement>('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));
}
