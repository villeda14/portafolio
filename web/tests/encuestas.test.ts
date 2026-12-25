import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  aplicarFiltros, autoBalancear, contarAudiencia, esVisible, firmar, puntuacion, resultados, validarEnlace, validarRespuestas,
  type Encuesta, type Envio, type Participante, type Pregunta, type Publicacion,
} from '../src/demos/encuestas/model';

const q = (over: Partial<Pregunta>): Pregunta => ({ id: 'q', texto: 'T', tipo: 'texto', obligatoria: false, opciones: [], peso: 0, ...over });
const enc: Encuesta = {
  titulo: 'E', version: 1, notaMinima: 60,
  grupos: [{ id: 'g', nombre: 'G', preguntas: [
    q({ id: 'a', tipo: 'opcion', opciones: ['Sí', 'No'], obligatoria: true, peso: 50, correcta: 'Sí' }),
    q({ id: 'b', tipo: 'texto', obligatoria: true, visibleSi: { preguntaId: 'a', igual: 'No' } }),
    q({ id: 'c', tipo: 'nps', obligatoria: true, peso: 50 }),
  ] }],
};

test('las preguntas condicionales sólo se exigen cuando son visibles', () => {
  assert.equal(esVisible(enc.grupos[0].preguntas[1], { a: 'Sí' }), false);
  assert.deepEqual(validarRespuestas(enc, { a: 'Sí', c: '9' }), []);
  assert.equal(validarRespuestas(enc, { a: 'No', c: '9' }).length, 1);
});

test('valida rangos de NPS y obligatorias', () => {
  assert.ok(validarRespuestas(enc, { a: 'Sí', c: '11' }).some((e) => /0 a 10/.test(e)));
  assert.ok(validarRespuestas(enc, {}).length >= 2);
});

test('auto-balancear reparte 100 puntos y la puntuación suma las correctas', () => {
  const g = autoBalancear({ id: 'g', nombre: 'G', preguntas: [q({ id: 'x', peso: 1 }), q({ id: 'y', peso: 1 }), q({ id: 'z', peso: 1 })] });
  assert.equal(g.preguntas.reduce((s, p) => s + p.peso, 0), 100);
  assert.equal(puntuacion(enc, { a: 'Sí', c: '10' }), 50);
  assert.equal(puntuacion(enc, { a: 'No', b: 'x', c: '10' }), 0);
});

const ps: Participante[] = [
  { id: 1, codigo: 'E1', nombre: 'Ana', area: 'TI', puesto: 'Programador', correo: 'ana@ejemplo.test' },
  { id: 2, codigo: 'E2', nombre: 'Beto', area: 'TI', puesto: 'Analista', correo: '' },
  { id: 3, codigo: 'E3', nombre: 'Cami', area: 'Ventas', puesto: 'Programador', correo: 'cami@ejemplo.test' },
];

test('la audiencia se filtra y se cuentan los envíos válidos (sin correo no se envía)', () => {
  assert.equal(aplicarFiltros(ps, [{ campo: 'puesto', valor: 'programador' }]).length, 2);
  const c = contarAudiencia(ps, [{ campo: 'area', valor: 'TI' }], new Set([1, 2, 3]), {});
  assert.deepEqual(c, { seEnviara: 1, noSeEnviara: 2, total: 3, cumplenFiltros: 2 });
});

const SECRETO = 'secreto-de-prueba';
const FECHA = '2026-11-17T10:00:00.000Z';

async function publicacion(): Promise<Publicacion> {
  const envios: Envio[] = [];
  for (const p of ps) envios.push({ respId: 100 + p.id, participanteId: p.id, token: await firmar(SECRETO, 100 + p.id, p.codigo, 1, FECHA), correo: p.correo, estado: 'pendiente' });
  return { id: 1, version: 1, fecha: FECHA, desde: '2026-11-17', hasta: '2026-12-31', multiple: false, envios };
}

test('el enlace firmado se valida e identifica al participante', async () => {
  const pub = await publicacion();
  const e = pub.envios[0];
  const r = await validarEnlace(pub, ps, SECRETO, String(e.respId), e.token, '2026-11-20');
  assert.ok(r.ok && r.participante.nombre === 'Ana');
});

test('un enlace alterado, de otro participante o con otro secreto no es válido', async () => {
  const pub = await publicacion();
  const [a, b] = pub.envios;
  assert.equal((await validarEnlace(pub, ps, SECRETO, String(a.respId), b.token, '2026-11-20')).ok, false);
  assert.equal((await validarEnlace(pub, ps, SECRETO, String(a.respId), a.token.replace(/.$/, '0'), '2026-11-20')).ok, false);
  assert.equal((await validarEnlace(pub, ps, 'otro', String(a.respId), a.token, '2026-11-20')).ok, false);
});

test('respeta fechas de vigencia y respuestas repetidas', async () => {
  const pub = await publicacion();
  const e = pub.envios[0];
  const motivo = async (hoy: string) => { const r = await validarEnlace(pub, ps, SECRETO, String(e.respId), e.token, hoy); return r.ok ? 'ok' : r.motivo; };
  assert.match(await motivo('2026-11-01'), /disponible a partir/);
  assert.match(await motivo('2027-01-05'), /cerró/);
  e.estado = 'respondida';
  assert.match(await motivo('2026-11-20'), /Ya respondiste/);
  pub.multiple = true;
  assert.equal(await motivo('2026-11-20'), 'ok');
});

test('los resultados calculan tasa de respuesta, NPS y conteos', () => {
  const envios: Envio[] = [
    { respId: 1, participanteId: 1, token: '', correo: '', estado: 'respondida', respuestas: { a: 'Sí', c: '10' } },
    { respId: 2, participanteId: 2, token: '', correo: '', estado: 'respondida', respuestas: { a: 'No', b: 'x', c: '3' } },
    { respId: 3, participanteId: 3, token: '', correo: '', estado: 'pendiente' },
    { respId: 4, participanteId: 4, token: '', correo: '', estado: 'pendiente' },
  ];
  const r = resultados(enc, envios);
  assert.equal(r.tasa, 50);
  assert.equal(r.resumen[0].conteos?.['Sí'], 1);
  assert.equal(r.resumen[2].nps, 0); // 1 promotor, 1 detractor
});
