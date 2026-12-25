import { esc } from '../../utils/html';
import { ENCUESTA_EJEMPLO, PARTICIPANTES, SECRETO_DEMO } from './data';
import { DOCS_HTML } from './docs';
import {
  aplicarFiltros, autoBalancear, contarAudiencia, correoValido, esVisible, firmar, preguntas, puntuacion, resultados,
  sumaPesos, validarEnlace, validarRespuestas,
  type Encuesta, type Envio, type Filtro, type Grupo, type Pregunta, type Publicacion, type Respuestas, type TipoPregunta,
} from './model';

const STORAGE = 'demo-encuestas-v1';
const TIPOS: Record<TipoPregunta, string> = { texto: 'Texto', numero: 'Número', opcion: 'Opción única', casillas: 'Casillas', likert: 'Escala 1–5', nps: 'NPS 0–10' };
const URL_BASE = 'https://encuestas.ejemplo.test/responder';

type Tab = 'editor' | 'publicar' | 'correos' | 'resultados' | 'doc';
interface Saved { enc: Encuesta; pub: Publicacion | null; sel: number[]; correos: Record<number, string>; filtros: Filtro[]; desde: string; hasta: string; multiple: boolean; log: string[] }

const hoyISO = () => new Date().toISOString().slice(0, 10);
const enDias = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const uid = () => Math.random().toString(36).slice(2, 8);

/** Monta la demo dentro de `root` y devuelve una función para desmontarla. */
export function mountEncuestas(root: HTMLElement): () => void {
  let enc = ENCUESTA_EJEMPLO();
  let pub: Publicacion | null = null;
  let sel = new Set<number>(PARTICIPANTES.map((p) => p.id));
  let correos: Record<number, string> = {};
  let filtros: Filtro[] = [];
  let desde = hoyISO(), hasta = enDias(14), multiple = false;
  let log: string[] = [];
  let tab: Tab = 'editor';
  let live: null | { respuestas: Respuestas; mensajes: string[]; fin: boolean } = null;
  let browser: null | { r: string; t: string; estado: 'pendiente' | 'ok' | 'error'; motivo: string; envio?: Envio; respuestas: Respuestas; mensajes: string[]; fin: boolean } = null;
  let detalle: number | null = null;
  let mensaje = '';

  try {
    const raw = localStorage.getItem(STORAGE);
    if (raw) { const s = JSON.parse(raw) as Saved; enc = s.enc; pub = s.pub; sel = new Set(s.sel); correos = s.correos; filtros = s.filtros; desde = s.desde; hasta = s.hasta; multiple = s.multiple; log = s.log; }
  } catch { /* sin almacenamiento */ }

  const guardar = () => { try { localStorage.setItem(STORAGE, JSON.stringify({ enc, pub, sel: [...sel], correos, filtros, desde, hasta, multiple, log } satisfies Saved)); } catch { /* ignorar */ } };
  const correoDe = (id: number) => correos[id] ?? PARTICIPANTES.find((p) => p.id === id)!.correo;
  const persona = (id: number) => PARTICIPANTES.find((p) => p.id === id)!;
  const hoy = () => hoyISO();

  /* ---------- formulario de respuesta (test en vivo y página pública) ---------- */
  function campo(p: Pregunta, r: Respuestas): string {
    const v = r[p.id];
    const name = `data-r="${p.id}"`;
    switch (p.tipo) {
      case 'texto': return `<textarea ${name} rows="2" placeholder="Tu respuesta">${esc(typeof v === 'string' ? v : '')}</textarea>`;
      case 'numero': return `<input ${name} type="number" value="${esc(typeof v === 'string' ? v : '')}" placeholder="Ingresa un número">`;
      case 'opcion': return `<div class="en-opts">${p.opciones.map((o) => `<label><input type="radio" name="${p.id}" ${name} value="${esc(o)}" ${v === o ? 'checked' : ''}> ${esc(o)}</label>`).join('')}</div>`;
      case 'casillas': return `<div class="en-opts">${p.opciones.map((o) => `<label><input type="checkbox" ${name} value="${esc(o)}" ${Array.isArray(v) && v.includes(o) ? 'checked' : ''}> ${esc(o)}</label>`).join('')}</div>`;
      case 'likert': return `<div class="en-scale">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-pick="${p.id}:${n}" class="${v === String(n) ? 'on' : ''}">${n}</button>`).join('')}</div><div class="en-ends"><span>Muy en desacuerdo</span><span>Muy de acuerdo</span></div>`;
      case 'nps': return `<div class="en-scale nps">${Array.from({ length: 11 }, (_, n) => `<button type="button" data-pick="${p.id}:${n}" class="${v === String(n) ? 'on' : ''}">${n}</button>`).join('')}</div><div class="en-ends"><span>Nada probable</span><span>Muy probable</span></div>`;
    }
  }

  function formulario(r: Respuestas, mensajes: string[]): string {
    let n = 0;
    return enc.grupos.map((g) => {
      const visibles = g.preguntas.filter((p) => esVisible(p, r));
      if (!visibles.length) return '';
      return `<div class="en-group"><h5>${esc(g.nombre)}</h5>${visibles.map((p) => `<div class="en-q"><b>${++n}. ${esc(p.texto)}${p.obligatoria ? ' <span class="req">*</span>' : ''}</b>${campo(p, r)}</div>`).join('')}</div>`;
    }).join('') + (mensajes.length ? `<ul class="oc-errors" role="alert">${mensajes.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : '');
  }

  function leerCampo(t: HTMLInputElement | HTMLTextAreaElement, r: Respuestas): boolean {
    const id = t.dataset.r;
    if (!id) return false;
    if (t.type === 'checkbox') {
      const cur = Array.isArray(r[id]) ? [...(r[id] as string[])] : [];
      r[id] = (t as HTMLInputElement).checked ? [...cur, t.value] : cur.filter((x) => x !== t.value);
    } else r[id] = t.value;
    return true;
  }

  /* ---------- pestañas ---------- */
  function editorHtml(): string {
    const todas = preguntas(enc);
    const grupos = enc.grupos.map((g) => `<div class="oc-card en-grp"><div class="oc-head"><input class="en-title" data-g="${g.id}" data-k="nombre" value="${esc(g.nombre)}" aria-label="Nombre del grupo">
      <div class="oc-btns"><span class="oc-hint">Σ ${sumaPesos(g)} pts</span><button class="oc-btn" data-bal="${g.id}">Auto-balancear</button><button class="oc-btn" data-addq="${g.id}"><i class="fa-solid fa-plus"></i> Pregunta</button><button class="oc-btn danger" data-delg="${g.id}" aria-label="Eliminar grupo"><i class="fa-solid fa-trash"></i></button></div></div>
      ${g.preguntas.map((p) => `<div class="en-qrow"><div class="en-qmain"><input data-q="${p.id}" data-k="texto" value="${esc(p.texto)}" aria-label="Texto de la pregunta">
        <select data-q="${p.id}" data-k="tipo" aria-label="Tipo">${(Object.keys(TIPOS) as TipoPregunta[]).map((t) => `<option value="${t}" ${t === p.tipo ? 'selected' : ''}>${TIPOS[t]}</option>`).join('')}</select>
        <label class="en-chk"><input type="checkbox" data-q="${p.id}" data-k="obligatoria" ${p.obligatoria ? 'checked' : ''}> Obligatoria</label>
        <input class="en-peso" type="number" min="0" data-q="${p.id}" data-k="peso" value="${p.peso}" aria-label="Peso en puntos" title="Peso (puntos)">
        <button class="oc-btn danger" data-delq="${p.id}" aria-label="Eliminar pregunta"><i class="fa-solid fa-trash"></i></button></div>
        ${p.tipo === 'opcion' || p.tipo === 'casillas' ? `<textarea rows="2" data-q="${p.id}" data-k="opciones" placeholder="Una opción por línea">${esc(p.opciones.join('\n'))}</textarea>` : ''}
        ${p.tipo === 'opcion' && p.peso > 0 ? `<select data-q="${p.id}" data-k="correcta" aria-label="Respuesta correcta"><option value="">Respuesta correcta (opcional)</option>${p.opciones.map((o) => `<option ${p.correcta === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>` : ''}
        <div class="en-cond"><i class="fa-solid fa-code-branch"></i> Aparece si:
          <select data-q="${p.id}" data-k="visPregunta" aria-label="Pregunta condicionante"><option value="">Siempre visible</option>${todas.filter((x) => x.id !== p.id && (x.tipo === 'opcion' || x.tipo === 'casillas')).map((x) => `<option value="${x.id}" ${p.visibleSi?.preguntaId === x.id ? 'selected' : ''}>${esc(x.texto.slice(0, 40))}</option>`).join('')}</select>
          ${p.visibleSi ? `<select data-q="${p.id}" data-k="visValor" aria-label="Valor">${(todas.find((x) => x.id === p.visibleSi!.preguntaId)?.opciones ?? []).map((o) => `<option ${p.visibleSi!.igual === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>` : ''}</div></div>`).join('') || '<p class="oc-empty">Sin preguntas.</p>'}</div>`).join('');
    return `<div class="oc-bar"><input class="en-title big" data-enc="titulo" value="${esc(enc.titulo)}" aria-label="Título de la encuesta"><div class="oc-btns"><button class="oc-btn" data-act="addg"><i class="fa-solid fa-plus"></i> Grupo</button><button class="oc-btn primary" data-act="live"><i class="fa-solid fa-play"></i> Test en vivo</button></div></div>${grupos}`;
  }

  function publicarHtml(): string {
    const cumplen = aplicarFiltros(PARTICIPANTES, filtros);
    const c = contarAudiencia(PARTICIPANTES, filtros, sel, correos);
    const valores = (campo: 'area' | 'puesto') => [...new Set(PARTICIPANTES.map((p) => p[campo]))].sort();
    return `<div class="oc-card"><div class="en-stats"><div><b class="pos">${c.seEnviara}</b><span>Se enviará a</span></div><div><b class="neg">${c.noSeEnviara}</b><span>No se enviará</span></div><div><b>${c.total}</b><span>Total</span></div><div><b>${c.cumplenFiltros}</b><span>Cumplen filtros</span></div></div></div>
      <div class="oc-card"><h4>Audiencia</h4><div class="oc-btns en-filter"><select id="f-campo" aria-label="Campo"><option value="area">Área</option><option value="puesto">Puesto</option></select><select id="f-valor" aria-label="Valor"><optgroup label="Área">${valores('area').map((v) => `<option data-c="area">${esc(v)}</option>`).join('')}</optgroup><optgroup label="Puesto">${valores('puesto').map((v) => `<option data-c="puesto">${esc(v)}</option>`).join('')}</optgroup></select><button class="oc-btn" data-act="addf">Aplicar filtro</button></div>
        ${filtros.length ? `<div class="en-chips">${filtros.map((f, i) => `<span>${f.campo === 'area' ? 'Área' : 'Puesto'} = ${esc(f.valor)} <button data-delf="${i}" aria-label="Quitar filtro">×</button></span>`).join('')}</div>` : ''}
        <div class="oc-scroll"><table class="oc-table"><thead><tr><th><input type="checkbox" data-act="selall" ${cumplen.every((p) => sel.has(p.id)) ? 'checked' : ''} aria-label="Seleccionar todos"></th><th>Nombre</th><th>Área / Puesto</th><th>Correo</th><th>Estado</th></tr></thead><tbody>${cumplen.map((p) => {
          const mail = correoDe(p.id), ok = correoValido(mail), va = sel.has(p.id) && ok;
          return `<tr><td><input type="checkbox" data-sel="${p.id}" ${sel.has(p.id) ? 'checked' : ''} aria-label="Seleccionar ${esc(p.nombre)}"></td><td>${esc(p.nombre)}<small>${esc(p.codigo)}</small></td><td>${esc(p.area)}<small>${esc(p.puesto)}</small></td>
          <td><input class="cell mail ${ok ? '' : 'bad'}" data-mail="${p.id}" value="${esc(mail)}" placeholder="Sin correo · clic para escribirlo" aria-label="Correo de ${esc(p.nombre)}"></td><td><span class="en-badge ${va ? 'ok' : 'no'}">${va ? 'Se publicará' : 'No se enviará'}</span></td></tr>`;
        }).join('')}</tbody></table></div></div>
      <div class="oc-card"><h4>Publicación</h4><div class="oc-form"><label>Disponible desde<input type="date" id="p-desde" value="${desde}"></label><label>Hasta<input type="date" id="p-hasta" value="${hasta}"></label>
        <label class="en-chk full"><input type="checkbox" id="p-mult" ${multiple ? 'checked' : ''}> Permitir varias respuestas por persona</label></div>
        <div class="oc-btns" style="margin-top:var(--s4)"><button class="oc-btn primary" data-act="publicar" ${c.seEnviara ? '' : 'disabled'}><i class="fa-solid fa-paper-plane"></i> Publicar y enviar correos</button></div>${mensaje ? `<p class="oc-hint" role="status" style="margin-top:var(--s3)">${esc(mensaje)}</p>` : ''}</div>`;
  }

  function correosHtml(): string {
    if (!pub) return '<p class="oc-empty">Aún no has publicado la encuesta. Ve al paso 2.</p>';
    return `<div class="oc-bar"><span class="oc-hint">Publicación #${pub.id} · versión ${pub.version} · ${pub.envios.length} correos en cola (simulados)</span><div class="oc-btns"><button class="oc-btn" data-act="reenviar"><i class="fa-solid fa-rotate"></i> Reenviar a pendientes</button></div></div>
      ${log.length ? `<div class="oc-card"><h4>Registro de envíos</h4><ul class="en-log">${log.slice(-4).map((l) => `<li>${esc(l)}</li>`).join('')}</ul></div>` : ''}
      <div class="en-inbox">${pub.envios.map((e) => {
        const p = persona(e.participanteId);
        return `<div class="en-mail"><div><b>Para: ${esc(e.correo)}</b><small>Asunto: Te invitamos a responder "${esc(enc.titulo)}"</small></div>
          <p>Hola ${esc(p.nombre.split(' ')[0])}, tu opinión es importante. Responde con tu enlace personal:</p><code>${URL_BASE}?r=${e.respId}&amp;t=${e.token.slice(0, 16)}…</code>
          <div class="oc-btns"><span class="en-badge ${e.estado === 'respondida' ? 'ok' : 'no'}">${e.estado === 'respondida' ? 'Respondida' : 'Pendiente'}</span><button class="oc-btn" data-open="${e.respId}"><i class="fa-solid fa-arrow-up-right-from-square"></i> Abrir enlace</button></div></div>`;
      }).join('')}</div>`;
  }

  function resultadosHtml(): string {
    if (!pub) return '<p class="oc-empty">Publica la encuesta para ver resultados.</p>';
    const r = resultados(enc, pub.envios);
    const barras = (c: Record<string, number>, total: number) => Object.entries(c).map(([k, v]) => `<div class="en-bar"><span>${esc(k)}</span><i style="--w:${total ? Math.round((v / total) * 100) : 0}%"></i><b>${v}</b></div>`).join('');
    return `<div class="oc-bar"><span class="oc-hint">Datos de la publicación vigente</span><button class="oc-btn" data-act="simular"><i class="fa-solid fa-wand-magic-sparkles"></i> Simular respuestas</button></div>
      <div class="oc-card"><div class="en-stats"><div><b>${r.enviadas}</b><span>Enviadas</span></div><div><b class="pos">${r.respondidas}</b><span>Respondidas</span></div><div><b>${r.tasa}%</b><span>Tasa de respuesta</span></div></div></div>
      ${r.resumen.map((x) => `<div class="oc-card"><h4>${esc(x.pregunta.texto)}</h4>${!x.total ? '<p class="oc-hint">Sin respuestas.</p>' :
        x.nps !== undefined ? `<p class="en-nps">NPS <b class="${x.nps >= 0 ? 'pos' : 'neg'}">${x.nps}</b></p>` :
        x.conteos ? `${x.promedio !== undefined ? `<p class="oc-hint">Promedio ${x.promedio}</p>` : ''}${barras(x.conteos, x.total)}` :
        x.promedio !== undefined ? `<p class="en-nps">Promedio <b>${x.promedio}</b></p>` : `<ul class="en-log">${(x.textos ?? []).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`}</div>`).join('')}
      <div class="oc-card"><h4>Respuestas por participante</h4><div class="oc-scroll"><table class="oc-table"><thead><tr><th>Participante</th><th>Estado</th><th></th></tr></thead><tbody>${pub.envios.map((e) => `<tr><td>${esc(persona(e.participanteId).nombre)}<small>${esc(persona(e.participanteId).codigo)}</small></td><td><span class="en-badge ${e.estado === 'respondida' ? 'ok' : 'no'}">${e.estado === 'respondida' ? 'Respondida' : 'Pendiente'}</span></td><td class="acts">${e.estado === 'respondida' ? `<button data-det="${e.respId}" aria-label="Ver respuesta"><i class="fa-regular fa-eye"></i></button>` : ''}</td></tr>`).join('')}</tbody></table></div></div>`;
  }

  /* ---------- overlays ---------- */
  function liveHtml(): string {
    if (!live) return '';
    const pts = puntuacion(enc, live.respuestas);
    return `<div class="oc-modal"><div class="oc-box en-paper"><div class="en-top"><small>Test en vivo</small><h4>${esc(enc.titulo)}</h4></div>
      ${live.fin ? `<p class="en-thanks"><i class="fa-solid fa-circle-check"></i> Prueba completada. Nada se guardó.${preguntas(enc).some((p) => p.correcta) ? `<br>Puntuación: ${pts} pts` : ''}</p>` : formulario(live.respuestas, live.mensajes)}
      <div class="oc-btns"><button class="oc-btn" data-act="cerrar-live">Cerrar</button>${live.fin ? '' : '<button class="oc-btn primary" data-act="fin-live"><i class="fa-solid fa-check"></i> Finalizar</button>'}</div></div></div>`;
  }

  function browserHtml(): string {
    if (!browser) return '';
    const b = browser;
    let cuerpo = '';
    if (b.estado === 'pendiente') cuerpo = '<p class="oc-hint">Validando enlace…</p>';
    else if (b.estado === 'error') cuerpo = `<div class="en-bad"><i class="fa-solid fa-triangle-exclamation"></i> ${esc(b.motivo)}</div>`;
    else {
      const p = persona(b.envio!.participanteId);
      cuerpo = b.fin ? '<p class="en-thanks"><i class="fa-solid fa-circle-check"></i> ¡Gracias! Tu respuesta quedó registrada.</p>'
        : `<p class="en-who"><i class="fa-solid fa-user-check"></i> Enlace válido · respondes como <b>${esc(p.nombre)}</b> (${esc(p.codigo)})</p><div class="en-top"><h4>${esc(enc.titulo)}</h4></div>${formulario(b.respuestas, b.mensajes)}<div class="oc-btns"><button class="oc-btn primary" data-act="enviar-resp"><i class="fa-solid fa-paper-plane"></i> Enviar respuesta</button></div>`;
    }
    return `<div class="oc-modal"><div class="oc-box en-browser"><div class="oc-head"><h4>Navegador del participante</h4><button data-act="cerrar-browser" aria-label="Cerrar"><i class="fa-solid fa-xmark"></i></button></div>
      <div class="en-url"><span>${URL_BASE}?</span><label>r=<input id="b-r" value="${esc(b.r)}" aria-label="Parámetro r"></label><label>t=<input id="b-t" class="long" value="${esc(b.t)}" aria-label="Parámetro t"></label><button class="oc-btn" data-act="ir">Ir</button></div>
      <p class="oc-hint">Prueba la seguridad: cambia un carácter del token o el id y pulsa Ir.</p><div class="en-page">${cuerpo}</div></div></div>`;
  }

  function detalleHtml(): string {
    if (detalle === null || !pub) return '';
    const e = pub.envios.find((x) => x.respId === detalle)!;
    const p = persona(e.participanteId);
    return `<div class="oc-modal"><div class="oc-box"><div class="oc-head"><h4>Respuesta de ${esc(p.nombre)}</h4><button data-act="cerrar-det" aria-label="Cerrar"><i class="fa-solid fa-xmark"></i></button></div>
      <dl>${preguntas(enc).filter((q) => e.respuestas?.[q.id] !== undefined).map((q) => `<dt>${esc(q.texto)}</dt><dd>${esc(Array.isArray(e.respuestas![q.id]) ? (e.respuestas![q.id] as string[]).join(', ') : e.respuestas![q.id])}</dd>`).join('')}</dl></div></div>`;
  }

  function render() {
    const foco = (document.activeElement as HTMLElement | null)?.id;
    const tabs: [Tab, string][] = [['editor', '1 · Diseñar'], ['publicar', '2 · Publicar'], ['correos', '3 · Correos'], ['resultados', '4 · Resultados'], ['doc', 'Cómo funciona']];
    root.innerHTML = `<div class="oc enc"><div class="oc-tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${tab === k}" data-tab="${k}">${l}</button>`).join('')}</div>
      ${tab === 'editor' ? editorHtml() : tab === 'publicar' ? publicarHtml() : tab === 'correos' ? correosHtml() : tab === 'resultados' ? resultadosHtml() : `<div class="oc-doc">${DOCS_HTML}</div>`}
      ${liveHtml()}${browserHtml()}${detalleHtml()}<div class="oc-bar" style="margin-top:var(--s4)"><span class="oc-hint">Datos ficticios · se guardan sólo en tu navegador</span><button class="oc-btn danger" data-act="reiniciar"><i class="fa-solid fa-rotate-left"></i> Reiniciar demo</button></div></div>`;
    if (foco) document.getElementById(foco)?.focus();
  }

  /* ---------- acciones ---------- */
  const cambia = (fn: () => void) => { fn(); guardar(); render(); };
  const findQ = (id: string) => preguntas(enc).find((p) => p.id === id)!;

  async function abrirEnlace(r: string, t: string) {
    browser = { r, t, estado: 'pendiente', motivo: '', respuestas: browser?.respuestas ?? {}, mensajes: [], fin: false };
    render();
    const res = await validarEnlace(pub, PARTICIPANTES, SECRETO_DEMO, r, t, hoy());
    if (!browser) return;
    browser = res.ok ? { ...browser, estado: 'ok', envio: res.envio, respuestas: res.envio.respuestas ?? {} } : { ...browser, estado: 'error', motivo: res.motivo };
    render();
  }

  root.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement | HTMLTextAreaElement;
    if (live && t.closest('.en-paper') && t.dataset.r) { if (t.type !== 'radio' && t.type !== 'checkbox') leerCampo(t, live.respuestas); }
    if (browser?.estado === 'ok' && t.closest('.en-page') && t.dataset.r && t.type !== 'radio' && t.type !== 'checkbox') leerCampo(t, browser.respuestas);
    if (t.id === 'b-r' && browser) browser.r = t.value;
    if (t.id === 'b-t' && browser) browser.t = t.value;
  });

  root.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
    const d = t.dataset;
    if (d.r) {
      if (live && t.closest('.en-paper')) { leerCampo(t as HTMLInputElement, live.respuestas); render(); }
      else if (browser?.estado === 'ok') { leerCampo(t as HTMLInputElement, browser.respuestas); render(); }
      return;
    }
    if (d.enc) { cambia(() => { enc.titulo = t.value; }); return; }
    if (d.g && d.k === 'nombre') { cambia(() => { enc.grupos.find((g) => g.id === d.g)!.nombre = t.value; }); return; }
    if (d.q) {
      cambia(() => {
        const p = findQ(d.q!);
        switch (d.k) {
          case 'texto': p.texto = t.value; break;
          case 'tipo': p.tipo = t.value as TipoPregunta; if ((p.tipo === 'opcion' || p.tipo === 'casillas') && !p.opciones.length) p.opciones = ['Opción 1', 'Opción 2']; break;
          case 'obligatoria': p.obligatoria = (t as HTMLInputElement).checked; break;
          case 'peso': p.peso = Math.max(0, parseInt(t.value, 10) || 0); break;
          case 'opciones': p.opciones = t.value.split('\n').map((x) => x.trim()).filter(Boolean); break;
          case 'correcta': p.correcta = t.value || undefined; break;
          case 'visPregunta': { const o = t.value ? findQ(t.value) : null; p.visibleSi = o ? { preguntaId: o.id, igual: o.opciones[0] ?? '' } : null; break; }
          case 'visValor': if (p.visibleSi) p.visibleSi.igual = t.value; break;
        }
      });
      return;
    }
    if (d.mail) { cambia(() => { correos[Number(d.mail)] = t.value.trim(); if (correoValido(t.value)) sel.add(Number(d.mail)); }); return; }
    if (d.sel) { cambia(() => { (t as HTMLInputElement).checked ? sel.add(Number(d.sel)) : sel.delete(Number(d.sel)); }); return; }
    if (t.id === 'p-desde') { desde = t.value; guardar(); return; }
    if (t.id === 'p-hasta') { hasta = t.value; guardar(); return; }
    if (t.id === 'p-mult') { multiple = (t as HTMLInputElement).checked; guardar(); return; }
    if (d.act === 'selall') { cambia(() => { for (const p of aplicarFiltros(PARTICIPANTES, filtros)) (t as HTMLInputElement).checked ? sel.add(p.id) : sel.delete(p.id); }); }
  });

  root.addEventListener('click', async (e) => {
    const el = e.target as HTMLElement;
    const pick = el.closest<HTMLElement>('[data-pick]');
    if (pick) {
      const [id, v] = pick.dataset.pick!.split(':');
      if (live) live.respuestas[id] = v; else if (browser?.estado === 'ok') browser.respuestas[id] = v;
      render(); return;
    }
    const b = el.closest<HTMLElement>('button');
    if (!b) return;
    const d = b.dataset;
    if (d.tab) { tab = d.tab as Tab; mensaje = ''; render(); return; }
    if (d.bal) { cambia(() => { enc.grupos = enc.grupos.map((g) => (g.id === d.bal ? autoBalancear(g) : g)); }); return; }
    if (d.addq) { cambia(() => { enc.grupos.find((g) => g.id === d.addq)!.preguntas.push({ id: `p${uid()}`, texto: 'Nueva pregunta', tipo: 'texto', obligatoria: false, opciones: [], peso: 0 }); }); return; }
    if (d.delq) { cambia(() => { for (const g of enc.grupos) g.preguntas = g.preguntas.filter((p) => p.id !== d.delq); for (const p of preguntas(enc)) if (p.visibleSi?.preguntaId === d.delq) p.visibleSi = null; }); return; }
    if (d.delg) { cambia(() => { enc.grupos = enc.grupos.filter((g) => g.id !== d.delg); }); return; }
    if (d.delf !== undefined) { cambia(() => { filtros.splice(Number(d.delf), 1); }); return; }
    if (d.open) { const en = pub!.envios.find((x) => x.respId === Number(d.open))!; browser = null; await abrirEnlace(String(en.respId), en.token); return; }
    if (d.det) { detalle = Number(d.det); render(); return; }
    switch (d.act) {
      case 'addg': cambia(() => { enc.grupos.push({ id: `g${uid()}`, nombre: 'Nuevo grupo', preguntas: [] } satisfies Grupo); }); break;
      case 'live': live = { respuestas: {}, mensajes: [], fin: false }; render(); break;
      case 'fin-live': if (live) { live.mensajes = validarRespuestas(enc, live.respuestas); live.fin = live.mensajes.length === 0; render(); } break;
      case 'cerrar-live': live = null; render(); break;
      case 'addf': {
        const sel2 = root.querySelector<HTMLSelectElement>('#f-valor')!;
        const campo = sel2.selectedOptions[0]?.dataset.c as 'area' | 'puesto';
        cambia(() => { filtros.push({ campo, valor: sel2.value }); }); break;
      }
      case 'publicar': {
        const fecha = new Date().toISOString();
        const id = (pub?.id ?? 0) + 1;
        const destino = aplicarFiltros(PARTICIPANTES, filtros).filter((p) => sel.has(p.id) && correoValido(correoDe(p.id)));
        const envios: Envio[] = [];
        for (const [i, p] of destino.entries()) {
          const respId = id * 1000 + i + 1;
          envios.push({ respId, participanteId: p.id, correo: correoDe(p.id), estado: 'pendiente', token: await firmar(SECRETO_DEMO, respId, p.codigo, enc.version, fecha) });
        }
        pub = { id, version: enc.version, fecha, desde, hasta, multiple, envios };
        log = [...log, `Publicación #${id}: ${envios.length} correos encolados, ${PARTICIPANTES.length - envios.length} omitidos (sin correo, sin seleccionar o fuera del filtro). Los enlaces de publicaciones anteriores dejan de funcionar.`];
        tab = 'correos'; guardar(); render(); break;
      }
      case 'reenviar': { const n = pub?.envios.filter((x) => x.estado === 'pendiente').length ?? 0; log = [...log, `Reenvío a ${n} participantes pendientes.`]; guardar(); render(); break; }
      case 'ir': if (browser) { const r = root.querySelector<HTMLInputElement>('#b-r')!.value, t = root.querySelector<HTMLInputElement>('#b-t')!.value; await abrirEnlace(r, t); } break;
      case 'enviar-resp': {
        if (browser?.estado !== 'ok' || !browser.envio || !pub) break;
        browser.mensajes = validarRespuestas(enc, browser.respuestas);
        if (!browser.mensajes.length) {
          const en = pub.envios.find((x) => x.respId === browser!.envio!.respId)!;
          en.estado = 'respondida'; en.respuestas = browser.respuestas; en.fechaResp = new Date().toISOString();
          browser.fin = true; guardar();
        }
        render(); break;
      }
      case 'cerrar-browser': browser = null; render(); break;
      case 'cerrar-det': detalle = null; render(); break;
      case 'simular': {
        if (!pub) break;
        const pend = pub.envios.filter((x) => x.estado === 'pendiente').slice(0, Math.ceil(pub.envios.length * 0.6));
        for (const en of pend) {
          const r: Respuestas = {};
          for (const p of preguntas(enc)) {
            if (p.tipo === 'likert') r[p.id] = String(1 + Math.floor(Math.random() * 5));
            else if (p.tipo === 'nps') r[p.id] = String(Math.floor(Math.random() * 11));
            else if (p.tipo === 'numero') r[p.id] = String(1 + Math.floor(Math.random() * 5));
            else if (p.tipo === 'opcion') r[p.id] = p.opciones[Math.floor(Math.random() * p.opciones.length)] ?? '';
            else if (p.tipo === 'casillas') r[p.id] = p.opciones.filter(() => Math.random() > 0.5);
            else r[p.id] = 'Comentario de ejemplo';
          }
          for (const p of preguntas(enc)) if (!esVisible(p, r)) delete r[p.id];
          en.estado = 'respondida'; en.respuestas = r; en.fechaResp = new Date().toISOString();
        }
        guardar(); render(); break;
      }
      case 'reiniciar':
        enc = ENCUESTA_EJEMPLO(); pub = null; sel = new Set(PARTICIPANTES.map((p) => p.id)); correos = {}; filtros = []; log = []; live = null; browser = null; detalle = null; tab = 'editor';
        try { localStorage.removeItem(STORAGE); } catch { /* ignorar */ }
        render(); break;
    }
  });

  root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && (live || browser || detalle !== null)) { live = null; browser = null; detalle = null; render(); } });
  render();
  return () => { root.innerHTML = ''; };
}
