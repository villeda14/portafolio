import { esc } from '../../utils/html';
import { PRESUPUESTO, RENGLONES, contratosConMonto, ordenEjemplo, ordenVacia } from './data';
import { DOCS_HTML } from './docs';
import {
  ESTADO_LABEL, accionesDisponibles, aplicarAutorizacion, calculoDeLinea, diferencial, esEditable, montoOrden,
  nuevoMontoContractual, precioUnitario, recalcular, siguienteCodigo, transicionar,
  type Accion, type Calculo, type Contrato, type Linea, type Orden, type Origen,
} from './model';

const STORAGE = 'demo-orden-cambio-v1';
const ACCION_LABEL: Record<Accion, string> = { iniciar: 'Iniciar', avanzar: 'Avanzar', aceptar: 'Aceptar', rechazar: 'Rechazar', cancelar: 'Cancelar' };
const ACCION_ICON: Record<Accion, string> = { iniciar: 'play', avanzar: 'forward', aceptar: 'check', rechazar: 'xmark', cancelar: 'ban' };

interface Saved { orden: Orden; contratos: Contrato[]; savedAt: string }

/** Monta la demo dentro de `root` y devuelve una función para desmontarla. */
export function mountOrdenCambio(root: HTMLElement): () => void {
  let contratos = contratosConMonto();
  let orden: Orden = ordenEjemplo('c1');
  let tab: 'demo' | 'doc' = 'demo';
  let modal: null | { tipo: 'actividad'; lineaId: string | null; renglon: string; calc: Calculo; data: Pick<Linea, 'descripcion' | 'unidad' | 'codigo'> } | { tipo: 'existente' } = null;
  let drawer = false;
  let mensajes: string[] = [];
  let guardado = '';

  /* ----- persistencia (borrador autoguardado) ----- */
  try {
    const raw = localStorage.getItem(STORAGE);
    if (raw) { const s = JSON.parse(raw) as Saved; orden = s.orden; contratos = s.contratos; guardado = s.savedAt; }
  } catch { /* sin almacenamiento: la demo funciona igual */ }

  const contrato = () => contratos.find((c) => c.id === orden.contratoId)!;
  const moneda = (n: number) => new Intl.NumberFormat('es-GT', { style: 'currency', currency: contrato().moneda, maximumFractionDigits: 2 }).format(n);

  function guardar() {
    guardado = new Date().toLocaleTimeString('es-GT', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    try { localStorage.setItem(STORAGE, JSON.stringify({ orden, contratos, savedAt: guardado } satisfies Saved)); } catch { /* ignorar */ }
  }

  /* ----- vista ----- */
  const num = (v: number) => (Number.isFinite(v) ? String(Math.round(v * 100) / 100) : '0');
  const editable = () => esEditable(orden.estado);

  function resumen(): string {
    const c = contrato(), monto = montoOrden(orden.lineas);
    return `<div class="oc-card"><h4>Impacto monetario</h4><dl>
      <dt>Monto original del contrato</dt><dd>${moneda(c.montoOriginal)}</dd>
      <dt>Órdenes de cambio previas</dt><dd>${moneda(c.montoPrevias)}</dd>
      <dt>Monto de esta orden</dt><dd class="${monto < 0 ? 'neg' : 'pos'}">${moneda(monto)}</dd>
      <dt class="tot">Nuevo monto contractual</dt><dd class="tot">${moneda(nuevoMontoContractual(c, orden.lineas))}</dd></dl></div>`;
  }

  function encabezado(): string {
    const ro = editable() ? '' : 'disabled';
    return `<div class="oc-card"><h4>General</h4><div class="oc-form">
      <label>Contrato<select data-f="contrato" ${ro}>${contratos.map((c) => `<option value="${c.id}" ${c.id === orden.contratoId ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></label>
      <label>Proyecto<input value="${esc(contrato().proyecto)}" disabled></label>
      <label class="full">Título<input data-f="titulo" value="${esc(orden.titulo)}" ${ro} placeholder="Ej. Ampliación de cimentación"></label>
      <label class="full">Descripción del cambio<textarea data-f="descripcion" rows="3" ${ro}>${esc(orden.descripcion)}</textarea></label>
      <label>Responsable autorizador<input data-f="responsable" value="${esc(orden.responsable)}" ${ro}></label>
      <label>Impacto en tiempo<select data-f="impacto" ${ro}>${(['ninguno', 'aumenta', 'reduce'] as const).map((v) => `<option value="${v}" ${v === orden.impacto ? 'selected' : ''}>${{ ninguno: 'Sin impacto', aumenta: 'Aumenta el plazo', reduce: 'Reduce el plazo' }[v]}</option>`).join('')}</select></label>
      ${orden.impacto !== 'ninguno' ? `<label>Cantidad de días<input type="number" min="1" data-f="dias" value="${orden.dias || ''}" ${ro}></label>
        <p class="oc-hint full">${orden.impacto === 'aumenta' ? 'El plazo del contrato se extenderá' : 'El plazo del contrato se reducirá'} ${orden.dias || '…'} día(s).</p>` : ''}
    </div></div>`;
  }

  function tabla(): string {
    const ro = !editable();
    const rows = RENGLONES[orden.contratoId].map((r) => {
      const ls = orden.lineas.filter((l) => l.renglon === r.codigo);
      if (!ls.length) return '';
      return `<tr class="grp"><td colspan="8">${esc(r.codigo)} · ${esc(r.nombre)}</td></tr>` + ls.map((l) => {
        const d = diferencial(l), i = orden.lineas.indexOf(l);
        return `<tr><td>${esc(l.codigo)}</td><td>${esc(l.descripcion)}<small>${esc(l.unidad)}${l.autorizado ? '' : ' · nueva'}</small></td>
          <td class="n">${l.autorizado ? num(l.autorizado.cantidad) : '—'}</td>
          <td class="n"><input class="cell" type="number" min="0" step="any" data-q="${l.id}" value="${num(l.cantidad)}" ${ro ? 'disabled' : ''}></td>
          <td class="n">${moneda(precioUnitario(l))}</td>
          <td class="n ${d < 0 ? 'neg' : d > 0 ? 'pos' : ''}">${moneda(d)}</td>
          <td class="acts">${ro ? '' : `<button data-edit="${l.id}" aria-label="Editar actividad"><i class="fa-solid fa-pen"></i></button><button data-up="${i}" aria-label="Subir"><i class="fa-solid fa-arrow-up"></i></button><button data-down="${i}" aria-label="Bajar"><i class="fa-solid fa-arrow-down"></i></button><button data-del="${l.id}" aria-label="Quitar" class="danger"><i class="fa-solid fa-trash"></i></button>`}</td></tr>`;
      }).join('');
    }).join('');
    return `<div class="oc-card"><div class="oc-head"><h4>Renglones y actividades</h4>${ro ? '' : `<div class="oc-btns"><button class="oc-btn" data-act="existente"><i class="fa-solid fa-list-check"></i> Agregar existente</button><button class="oc-btn primary" data-act="nueva"><i class="fa-solid fa-plus"></i> Nueva actividad</button></div>`}</div>
      ${orden.lineas.length ? `<div class="oc-scroll"><table class="oc-table"><thead><tr><th>Código</th><th>Actividad</th><th class="n">Cant. autor.</th><th class="n">Cant. orden</th><th class="n">Precio unit.</th><th class="n">Diferencial</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`
        : `<p class="oc-empty">La orden no tiene actividades. Agrega una existente o crea una nueva.</p>`}</div>`;
  }

  function flujo(): string {
    const acciones = accionesDisponibles(orden.estado);
    return `<div class="oc-card oc-flowbar"><div class="oc-state s-${orden.estado}">${ESTADO_LABEL[orden.estado]}</div>
      <div class="oc-pasos">${(['borrador', 'pendiente', 'visto_bueno', 'autorizado'] as const).map((e) => `<span class="${orden.estado === e ? 'now' : ''}">${ESTADO_LABEL[e]}</span>`).join('<i></i>')}</div>
      ${acciones.length ? `<input data-f="comentario" class="oc-comment" placeholder="Comentario (obligatorio al rechazar)" aria-label="Comentario">
      <div class="oc-btns">${acciones.map((a) => `<button class="oc-btn ${a === 'aceptar' || a === 'iniciar' || a === 'avanzar' ? 'primary' : a === 'rechazar' ? 'danger' : ''}" data-wf="${a}"><i class="fa-solid fa-${ACCION_ICON[a]}"></i> ${ACCION_LABEL[a]}</button>`).join('')}</div>`
      : `<p class="oc-hint">Orden en modo consulta: ya no admite cambios.</p>`}
      ${mensajes.length ? `<ul class="oc-errors" role="alert">${mensajes.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}</div>`;
  }

  function historial(): string {
    if (!orden.historial.length) return '';
    return `<div class="oc-card"><h4>Historial</h4><ol class="oc-log">${orden.historial.map((e) => `<li><b>${esc(ACCION_LABEL[e.accion as Accion])}</b> → ${ESTADO_LABEL[e.estado]} <small>${new Date(e.fecha).toLocaleString('es-GT')}</small>${e.comentario ? `<em>"${esc(e.comentario)}"</em>` : ''}</li>`).join('')}</ol></div>`;
  }

  function modalHtml(): string {
    if (!modal) return '';
    if (modal.tipo === 'existente') {
      const usados = new Set(orden.lineas.map((l) => l.codigo));
      const libres = PRESUPUESTO[orden.contratoId].filter((a) => !usados.has(a.codigo));
      return `<div class="oc-modal" role="dialog" aria-modal="true"><div class="oc-box"><div class="oc-head"><h4>Agregar actividades existentes</h4><button data-act="cerrar" aria-label="Cerrar"><i class="fa-solid fa-xmark"></i></button></div>
        ${libres.length ? `<p class="oc-hint">Selecciona las actividades autorizadas que quieres modificar con esta orden.</p><div class="oc-pick">${libres.map((a) => `<label><input type="checkbox" value="${a.codigo}"> <b>${esc(a.codigo)}</b> ${esc(a.descripcion)} <small>${num(a.cantidad)} ${esc(a.unidad)}</small></label>`).join('')}</div>
        <div class="oc-btns"><button class="oc-btn" data-act="cerrar">Cancelar</button><button class="oc-btn primary" data-act="agregar-existentes">Agregar</button></div>` : '<p class="oc-empty">Todas las actividades del presupuesto ya están en la orden.</p>'}</div></div>`;
    }
    const m = modal, c = m.calc, ren = RENGLONES[orden.contratoId];
    const f = (o: Origen, label: string, v: number, extra = '') => `<label>${label}<input type="number" step="any" data-calc="${o}" value="${num(v)}" ${extra}></label>`;
    return `<div class="oc-modal" role="dialog" aria-modal="true"><div class="oc-box"><div class="oc-head"><h4>${m.lineaId ? 'Editar' : 'Nueva'} actividad</h4><button data-act="cerrar" aria-label="Cerrar"><i class="fa-solid fa-xmark"></i></button></div>
      <div class="oc-form">
        <label>Renglón<select data-m="renglon" ${m.lineaId ? 'disabled' : ''}>${ren.map((r) => `<option value="${r.codigo}" ${r.codigo === m.renglon ? 'selected' : ''}>${esc(r.codigo)} · ${esc(r.nombre)}</option>`).join('')}</select></label>
        <label>Unidad<input data-m="unidad" value="${esc(m.data.unidad)}"></label>
        <label class="full">Descripción<input data-m="descripcion" value="${esc(m.data.descripcion)}" placeholder="Ej. Cisterna de concreto"></label>
        ${f('CANTIDAD', 'Cantidad', c.cantidad)}${f('COSTO_U', 'Costo unitario', c.costoU)}${f('COSTO_T', 'Costo total', c.costoT)}
        ${f('IND_P', '% indirecto', c.indPct)}${f('IND_M', 'Monto indirecto', c.indMonto)}
        ${f('PRECIO_U', 'Precio unitario', c.precioU)}${f('PRECIO_T', 'Precio total', c.precioT)}
      </div><p class="oc-hint">Cambia cualquier campo y los demás se recalculan (costo ↔ precio según el % de indirectos).</p>
      <div class="oc-btns"><button class="oc-btn" data-act="cerrar">Cancelar</button><button class="oc-btn primary" data-act="guardar-actividad">${m.lineaId ? 'Actualizar' : 'Agregar'}</button></div></div></div>`;
  }

  function drawerHtml(): string {
    if (!drawer) return '';
    const c = contrato();
    const row = (k: string, v: string) => `<dt>${k}</dt><dd>${v || '—'}</dd>`;
    return `<aside class="oc-drawer" aria-label="Información de la orden"><div class="oc-head"><h4>Información</h4><button data-act="cerrar-drawer" aria-label="Cerrar"><i class="fa-solid fa-xmark"></i></button></div><dl>
      ${row('Título', esc(orden.titulo))}${row('Contrato', esc(c.nombre))}${row('Proyecto', esc(c.proyecto))}${row('Estado', ESTADO_LABEL[orden.estado])}
      ${row('Responsable', esc(orden.responsable))}${row('Descripción', esc(orden.descripcion))}
      ${row('Impacto en tiempo', orden.impacto === 'ninguno' ? 'Sin impacto' : `${orden.impacto === 'aumenta' ? '+' : '−'}${orden.dias} día(s)`)}
      ${row('Monto original', moneda(c.montoOriginal))}${row('Órdenes previas', moneda(c.montoPrevias))}${row('Monto de esta orden', moneda(montoOrden(orden.lineas)))}${row('Nuevo monto contractual', moneda(nuevoMontoContractual(c, orden.lineas)))}
      ${row('Actividades', String(orden.lineas.length))}</dl></aside>`;
  }

  function render() {
    const focus = (document.activeElement as HTMLElement | null)?.dataset;
    root.innerHTML = `<div class="oc">
      <div class="oc-tabs" role="tablist"><button role="tab" aria-selected="${tab === 'demo'}" data-tab="demo">Demo interactiva</button><button role="tab" aria-selected="${tab === 'doc'}" data-tab="doc">Cómo funciona</button></div>
      ${tab === 'doc' ? `<div class="oc-doc">${DOCS_HTML}</div>` : `
      <div class="oc-bar"><span class="oc-hint">${guardado ? `<i class="fa-solid fa-floppy-disk"></i> Borrador guardado ${guardado}` : 'Sin cambios guardados'}</span>
        <div class="oc-btns"><button class="oc-btn" data-act="info"><i class="fa-regular fa-id-card"></i> Información</button><button class="oc-btn" data-act="ejemplo"><i class="fa-solid fa-wand-magic-sparkles"></i> Cargar ejemplo</button><button class="oc-btn danger" data-act="reiniciar"><i class="fa-solid fa-rotate-left"></i> Descartar borrador</button></div></div>
      ${flujo()}
      <div class="oc-cols"><div>${encabezado()}</div><div>${resumen()}</div></div>
      ${tabla()}${historial()}`}
      ${modalHtml()}${drawerHtml()}</div>`;
    if (focus?.f || focus?.q) root.querySelector<HTMLElement>(`[data-f="${focus.f}"],[data-q="${focus.q}"]`)?.focus();
  }

  /* ----- eventos ----- */
  const cambiar = (fn: () => void) => { fn(); mensajes = []; guardar(); render(); };

  root.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
    if (modal?.tipo === 'actividad') {
      if (t.dataset.calc) {
        const origen = t.dataset.calc as Origen;
        const map: Record<Origen, keyof Calculo> = { CANTIDAD: 'cantidad', COSTO_U: 'costoU', COSTO_T: 'costoT', IND_P: 'indPct', IND_M: 'indMonto', PRECIO_U: 'precioU', PRECIO_T: 'precioT' };
        modal.calc = recalcular(origen, { ...modal.calc, [map[origen]]: parseFloat(t.value) || 0 });
        render(); return;
      }
      if (t.dataset.m) {
        if (t.dataset.m === 'renglon') modal.renglon = t.value;
        else (modal.data as Record<string, string>)[t.dataset.m] = t.value;
        if (t.dataset.m === 'renglon') render();
        return;
      }
    }
    if (t.dataset.q) { cambiar(() => { const l = orden.lineas.find((x) => x.id === t.dataset.q); if (l) l.cantidad = Math.max(0, parseFloat(t.value) || 0); }); return; }
    const f = t.dataset.f;
    if (!f || f === 'comentario') return;
    cambiar(() => {
      if (f === 'contrato') { orden = { ...ordenVacia(t.value), titulo: orden.titulo, descripcion: orden.descripcion, responsable: orden.responsable }; }
      else if (f === 'dias') orden.dias = parseInt(t.value, 10) || 0;
      else (orden as unknown as Record<string, string>)[f] = t.value;
    });
  });

  root.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!b) return;
    const d = b.dataset;
    if (d.tab) { tab = d.tab as typeof tab; render(); return; }
    if (d.wf) {
      const comentario = root.querySelector<HTMLInputElement>('[data-f="comentario"]')?.value ?? '';
      const r = transicionar(orden, d.wf as Accion, comentario);
      mensajes = r.errores;
      if (!r.errores.length) {
        orden = r.orden;
        if (orden.estado === 'autorizado') {
          const nuevo = aplicarAutorizacion(contrato(), orden);
          contratos = contratos.map((c) => (c.id === nuevo.id ? nuevo : c));
          mensajes = [];
        }
        guardar();
      }
      render(); return;
    }
    if (d.edit) {
      const l = orden.lineas.find((x) => x.id === d.edit)!;
      modal = { tipo: 'actividad', lineaId: l.id, renglon: l.renglon, calc: calculoDeLinea(l), data: { descripcion: l.descripcion, unidad: l.unidad, codigo: l.codigo } }; render(); return;
    }
    if (d.del) { cambiar(() => { orden.lineas = orden.lineas.filter((l) => l.id !== d.del); }); return; }
    if (d.up !== undefined || d.down !== undefined) {
      const i = Number(d.up ?? d.down), j = d.up !== undefined ? i - 1 : i + 1;
      if (j >= 0 && j < orden.lineas.length) cambiar(() => { [orden.lineas[i], orden.lineas[j]] = [orden.lineas[j], orden.lineas[i]]; });
      return;
    }
    switch (d.act) {
      case 'nueva': modal = { tipo: 'actividad', lineaId: null, renglon: RENGLONES[orden.contratoId][0].codigo, calc: recalcular('COSTO_U', { cantidad: 1, costoU: 0, costoT: 0, indPct: 10, indMonto: 0, precioU: 0, precioT: 0 }), data: { descripcion: '', unidad: 'u', codigo: '' } }; render(); break;
      case 'existente': modal = { tipo: 'existente' }; render(); break;
      case 'cerrar': modal = null; render(); break;
      case 'info': drawer = true; render(); break;
      case 'cerrar-drawer': drawer = false; render(); break;
      case 'agregar-existentes': {
        const codigos = [...root.querySelectorAll<HTMLInputElement>('.oc-pick input:checked')].map((i) => i.value);
        cambiar(() => {
          for (const a of PRESUPUESTO[orden.contratoId].filter((x) => codigos.includes(x.codigo))) {
            orden.lineas.push({ ...a, id: `l-${a.codigo}-${Date.now()}`, autorizado: { cantidad: a.cantidad, precioUnitario: precioUnitario(a) } });
          }
          modal = null;
        }); break;
      }
      case 'guardar-actividad': {
        if (modal?.tipo !== 'actividad') break;
        const m = modal;
        if (!m.data.descripcion.trim()) { alert('Escribe una descripción.'); break; }
        cambiar(() => {
          const campos = { cantidad: m.calc.cantidad, costoUnitario: m.calc.costoU, indirectoPct: m.calc.indPct, descripcion: m.data.descripcion.trim(), unidad: m.data.unidad || 'u' };
          if (m.lineaId) Object.assign(orden.lineas.find((l) => l.id === m.lineaId)!, campos);
          else {
            const usados = [...PRESUPUESTO[orden.contratoId].map((x) => x.codigo), ...orden.lineas.map((l) => l.codigo)];
            orden.lineas.push({ id: `l-${Date.now()}`, renglon: m.renglon, codigo: siguienteCodigo(m.renglon, usados), ...campos });
          }
          modal = null;
        }); break;
      }
      case 'ejemplo': cambiar(() => { orden = ordenEjemplo('c1'); contratos = contratosConMonto(); }); break;
      case 'reiniciar':
        orden = ordenVacia('c1'); contratos = contratosConMonto(); mensajes = []; guardado = '';
        try { localStorage.removeItem(STORAGE); } catch { /* ignorar */ }
        render(); break;
    }
  });

  root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && (modal || drawer)) { modal = null; drawer = false; render(); } });
  render();
  return () => { root.innerHTML = ''; };
}
