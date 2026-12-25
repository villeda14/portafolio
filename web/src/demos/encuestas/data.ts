import type { Encuesta, Participante } from './model';

/** Personas y datos 100 % ficticios. */
const NOMBRES = ['Ana Morales', 'Bruno Castillo', 'Carla Méndez', 'Diego Herrera', 'Elena Ruiz', 'Fabián Soto', 'Gloria Paredes', 'Héctor Lima',
  'Irene Cabrera', 'Joaquín Ortega', 'Karla Vega', 'Luis Barrios', 'Mónica Reyes', 'Nelson Aguilar', 'Olga Pineda', 'Pablo Duarte',
  'Rocío Salazar', 'Sergio Mejía', 'Tania Roca', 'Ulises Franco', 'Valeria Cruz', 'Walter Chávez', 'Ximena Lara', 'Yago Estrada'];
const AREAS = ['TI', 'Ventas', 'Operaciones'];
const PUESTOS = ['Programador', 'Analista', 'Coordinador', 'Asistente'];

export const PARTICIPANTES: Participante[] = NOMBRES.map((nombre, i) => ({
  id: i + 1,
  codigo: `EMP-${String(1000 + i * 7)}`,
  nombre,
  area: AREAS[i % 3],
  puesto: PUESTOS[(i * 5) % 4],
  // algunos sin correo, como pasa en la realidad
  correo: i % 6 === 5 ? '' : `${nombre.split(' ')[0].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')}@ejemplo.test`,
}));

export const SECRETO_DEMO = 'secreto-ficticio-de-la-demo';

export const ENCUESTA_EJEMPLO = (): Encuesta => ({
  titulo: 'Satisfacción con el trabajo remoto',
  version: 1,
  notaMinima: 0,
  grupos: [
    { id: 'g1', nombre: 'Experiencia', preguntas: [
      { id: 'p1', texto: 'Mi espacio de trabajo en casa es cómodo', tipo: 'likert', obligatoria: true, opciones: [], peso: 0 },
      { id: 'p2', texto: '¿Tuviste problemas técnicos esta semana?', tipo: 'opcion', obligatoria: true, opciones: ['Sí', 'No'], peso: 0 },
      { id: 'p3', texto: 'Describe el problema', tipo: 'texto', obligatoria: true, opciones: [], peso: 0, visibleSi: { preguntaId: 'p2', igual: 'Sí' } },
      { id: 'p4', texto: '¿Qué herramientas usas a diario?', tipo: 'casillas', obligatoria: false, opciones: ['Videollamadas', 'Chat', 'Correo', 'Tableros'], peso: 0 },
    ] },
    { id: 'g2', nombre: 'Recomendación', preguntas: [
      { id: 'p5', texto: '¿Qué tan probable es que recomiendes este esquema a un colega?', tipo: 'nps', obligatoria: true, opciones: [], peso: 0 },
      { id: 'p6', texto: 'Días por semana que prefieres trabajar desde casa', tipo: 'numero', obligatoria: false, opciones: [], peso: 0 },
    ] },
  ],
});
