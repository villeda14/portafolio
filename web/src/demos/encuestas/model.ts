/**
 * Lógica de la demo "Encuestas por correo" (sin DOM).
 * Recrea con datos ficticios el comportamiento de la aplicación real:
 * encuesta con grupos y preguntas, publicación a una audiencia, enlace firmado
 * por participante y validación del enlace en la página pública de respuesta.
 */

export type TipoPregunta = 'texto' | 'numero' | 'opcion' | 'casillas' | 'likert' | 'nps';
export type Valor = string | string[];
export type Respuestas = Record<string, Valor>;

export interface Pregunta {
  id: string;
  texto: string;
  tipo: TipoPregunta;
  obligatoria: boolean;
  opciones: string[];
  /** Puntos que aporta la pregunta (0 = no puntúa). */
  peso: number;
  /** Respuesta correcta, sólo en preguntas de opción (para encuestas tipo examen). */
  correcta?: string;
  /** La pregunta aparece sólo si otra pregunta tiene este valor. */
  visibleSi?: { preguntaId: string; igual: string } | null;
}

export interface Grupo { id: string; nombre: string; preguntas: Pregunta[] }
export interface Encuesta { titulo: string; version: number; notaMinima: number; grupos: Grupo[] }

export interface Participante {
  id: number; codigo: string; nombre: string; area: string; puesto: string; correo: string;
}

export type EstadoEnvio = 'pendiente' | 'respondida';
export interface Envio {
  respId: number; participanteId: number; token: string; correo: string;
  estado: EstadoEnvio; respuestas?: Respuestas; fechaResp?: string;
}

export interface Publicacion {
  id: number; version: number; fecha: string; desde: string; hasta: string; multiple: boolean;
  envios: Envio[];
}

/* ---------- preguntas ---------- */

export const preguntas = (e: Encuesta): Pregunta[] => e.grupos.flatMap((g) => g.preguntas);

export function esVisible(p: Pregunta, r: Respuestas): boolean {
  if (!p.visibleSi) return true;
  const v = r[p.visibleSi.preguntaId];
  return Array.isArray(v) ? v.includes(p.visibleSi.igual) : v === p.visibleSi.igual;
}

const vacia = (v: Valor | undefined) => v === undefined || (Array.isArray(v) ? v.length === 0 : v.trim() === '');

/** Errores que impiden enviar la respuesta (sólo se exigen las preguntas visibles). */
export function validarRespuestas(e: Encuesta, r: Respuestas): string[] {
  const errores: string[] = [];
  for (const p of preguntas(e)) {
    if (!esVisible(p, r)) continue;
    const v = r[p.id];
    if (vacia(v)) { if (p.obligatoria) errores.push(`Responde: "${p.texto}"`); continue; }
    if (p.tipo === 'numero' && Number.isNaN(Number(v))) errores.push(`"${p.texto}" debe ser un número.`);
    if (p.tipo === 'likert' && !(Number(v) >= 1 && Number(v) <= 5)) errores.push(`"${p.texto}": elige de 1 a 5.`);
    if (p.tipo === 'nps' && !(Number(v) >= 0 && Number(v) <= 10)) errores.push(`"${p.texto}": elige de 0 a 10.`);
  }
  return errores;
}

/** Reparte 100 puntos en partes iguales entre las preguntas con peso de un grupo (Auto-balancear). */
export function autoBalancear(g: Grupo): Grupo {
  const con = g.preguntas.filter((p) => p.peso > 0);
  if (!con.length) return g;
  const base = Math.floor(100 / con.length);
  let resto = 100 - base * con.length;
  return { ...g, preguntas: g.preguntas.map((p) => (p.peso > 0 ? { ...p, peso: base + (resto-- > 0 ? 1 : 0) } : p)) };
}

export const sumaPesos = (g: Grupo) => g.preguntas.reduce((s, p) => s + p.peso, 0);

/** Puntos obtenidos: suma el peso de las preguntas de opción respondidas con la opción correcta. */
export function puntuacion(e: Encuesta, r: Respuestas): number {
  return preguntas(e).reduce((s, p) => (p.correcta && esVisible(p, r) && r[p.id] === p.correcta ? s + p.peso : s), 0);
}

/* ---------- audiencia ---------- */

export interface Filtro { campo: 'area' | 'puesto'; valor: string }

export function aplicarFiltros(ps: Participante[], filtros: Filtro[]): Participante[] {
  return ps.filter((p) => filtros.every((f) => p[f.campo].toLowerCase() === f.valor.toLowerCase()));
}

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const correoValido = (c: string) => CORREO.test(c.trim());

export interface Conteos { seEnviara: number; noSeEnviara: number; total: number; cumplenFiltros: number }

export function contarAudiencia(ps: Participante[], filtros: Filtro[], seleccion: Set<number>, correos: Record<number, string>): Conteos {
  const cumplen = aplicarFiltros(ps, filtros);
  const envian = cumplen.filter((p) => seleccion.has(p.id) && correoValido(correos[p.id] ?? p.correo));
  return { seEnviara: envian.length, noSeEnviara: ps.length - envian.length, total: ps.length, cumplenFiltros: cumplen.length };
}

/* ---------- enlace firmado ---------- */

const compacta = (iso: string) => iso.replace(/[-:T.Z]/g, '').slice(0, 14);

/**
 * Token del enlace = SHA-256 de (id de respuesta | código del participante | versión | fecha de
 * publicación | secreto del servidor). No es un cifrado reversible: es una firma. El servidor
 * recalcula el hash al recibir el enlace y sólo coincide si nadie lo alteró.
 */
export async function firmar(secreto: string, respId: number, codigo: string, version: number, fechaPub: string): Promise<string> {
  const data = new TextEncoder().encode(`${respId}|${codigo}|${version}|${compacta(fechaPub)}|${secreto}`);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export type ResultadoEnlace =
  | { ok: true; envio: Envio; participante: Participante }
  | { ok: false; motivo: string };

/** Mismas comprobaciones que la página pública: firma, vigencia, fechas y respuestas repetidas. */
export async function validarEnlace(
  pub: Publicacion | null, participantes: Participante[], secreto: string, r: string, t: string, hoy: string,
): Promise<ResultadoEnlace> {
  const NO = (motivo: string): ResultadoEnlace => ({ ok: false, motivo });
  const id = Number(r);
  const token = t.trim().toLowerCase();
  if (!pub || !Number.isFinite(id) || !token) return NO('El enlace no es válido.');
  const envio = pub.envios.find((e) => e.respId === id);
  const participante = envio && participantes.find((p) => p.id === envio.participanteId);
  if (!envio || !participante) return NO('El enlace no es válido.');
  const esperado = await firmar(secreto, envio.respId, participante.codigo, pub.version, pub.fecha);
  if (esperado !== token) return NO('El enlace no es válido.');
  if (hoy < pub.desde) return NO(`Esta encuesta estará disponible a partir del ${pub.desde}.`);
  if (hoy > pub.hasta) return NO(`Esta encuesta cerró el ${pub.hasta}.`);
  if (envio.estado === 'respondida' && !pub.multiple) return NO('Ya respondiste esta encuesta. Gracias.');
  return { ok: true, envio, participante };
}

/* ---------- resultados ---------- */

export interface ResumenPregunta {
  pregunta: Pregunta;
  total: number;
  promedio?: number;
  nps?: number;
  conteos?: Record<string, number>;
  textos?: string[];
}

export function resultados(e: Encuesta, envios: Envio[]) {
  const respondidas = envios.filter((x) => x.estado === 'respondida' && x.respuestas);
  const resumen: ResumenPregunta[] = preguntas(e).map((p) => {
    const valores = respondidas.map((x) => x.respuestas![p.id]).filter((v): v is Valor => !vacia(v));
    const base: ResumenPregunta = { pregunta: p, total: valores.length };
    if (p.tipo === 'likert' || p.tipo === 'numero') {
      const nums = valores.map(Number).filter(Number.isFinite);
      base.promedio = nums.length ? Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 100) / 100 : undefined;
      if (p.tipo === 'likert') base.conteos = Object.fromEntries([1, 2, 3, 4, 5].map((n) => [String(n), nums.filter((x) => x === n).length]));
    } else if (p.tipo === 'nps') {
      const nums = valores.map(Number).filter(Number.isFinite);
      const prom = nums.filter((n) => n >= 9).length, det = nums.filter((n) => n <= 6).length;
      base.nps = nums.length ? Math.round(((prom - det) / nums.length) * 100) : undefined;
    } else if (p.tipo === 'opcion' || p.tipo === 'casillas') {
      const c: Record<string, number> = Object.fromEntries(p.opciones.map((o) => [o, 0]));
      for (const v of valores) for (const o of Array.isArray(v) ? v : [v]) c[o] = (c[o] ?? 0) + 1;
      base.conteos = c;
    } else {
      base.textos = valores.map(String);
    }
    return base;
  });
  return {
    enviadas: envios.length,
    respondidas: respondidas.length,
    tasa: envios.length ? Math.round((respondidas.length / envios.length) * 100) : 0,
    resumen,
  };
}
