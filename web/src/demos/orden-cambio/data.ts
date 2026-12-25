import type { Contrato, Linea, Orden } from './model';

/** Datos 100 % ficticios para la demo. */

export interface Renglon { codigo: string; nombre: string }

export const CONTRATOS: Contrato[] = [
  { id: 'c1', nombre: 'Edificio Mirador (demo)', proyecto: 'Torre residencial', moneda: 'GTQ', montoOriginal: 0, montoPrevias: 85000 },
  { id: 'c2', nombre: 'Red de fibra Zona Norte (demo)', proyecto: 'Telecomunicaciones', moneda: 'USD', montoOriginal: 0, montoPrevias: 0 },
];

export const RENGLONES: Record<string, Renglon[]> = {
  c1: [{ codigo: '1', nombre: 'Obra gris' }, { codigo: '2', nombre: 'Acabados' }, { codigo: '3', nombre: 'Instalaciones' }],
  c2: [{ codigo: '1', nombre: 'Canalización' }, { codigo: '2', nombre: 'Tendido y empalmes' }],
};

/** Presupuesto autorizado de cada contrato (base contra la que se calcula el diferencial). */
const act = (renglon: string, codigo: string, descripcion: string, unidad: string, cantidad: number, costoUnitario: number, indirectoPct: number): Linea => ({
  id: `p-${codigo}`, renglon, codigo, descripcion, unidad, cantidad, costoUnitario, indirectoPct,
});

export const PRESUPUESTO: Record<string, Linea[]> = {
  c1: [
    act('1', '1.1', 'Excavación y relleno', 'm³', 450, 85, 12),
    act('1', '1.2', 'Cimentación de concreto', 'm³', 120, 1450, 12),
    act('1', '1.3', 'Estructura metálica', 'm²', 800, 980, 12),
    act('2', '2.1', 'Piso porcelanato', 'm²', 600, 210, 12),
    act('2', '2.2', 'Pintura interior', 'm²', 1500, 38, 10),
    act('3', '3.1', 'Instalación eléctrica', 'global', 1, 95000, 15),
    act('3', '3.2', 'Instalación hidráulica', 'global', 1, 64000, 15),
  ],
  c2: [
    act('1', '1.1', 'Zanjeo y ducto', 'm', 3200, 14, 10),
    act('1', '1.2', 'Cajas de registro', 'u', 80, 120, 10),
    act('2', '2.1', 'Cable de fibra 24 hilos', 'm', 3400, 6.5, 8),
    act('2', '2.2', 'Fusión de empalmes', 'u', 160, 22, 8),
  ],
};

export const montoOriginalDe = (contratoId: string): number =>
  Math.round(PRESUPUESTO[contratoId].reduce((s, l) => s + l.cantidad * l.costoUnitario * (1 + l.indirectoPct / 100), 0) * 100) / 100;

export const contratosConMonto = (): Contrato[] => CONTRATOS.map((c) => ({ ...c, montoOriginal: montoOriginalDe(c.id) }));

export const ordenVacia = (contratoId: string): Orden => ({
  contratoId, titulo: '', descripcion: '', responsable: '', impacto: 'ninguno', dias: 0, lineas: [], estado: 'borrador', historial: [],
});

/** Orden de ejemplo para arrancar con algo que ver. */
export function ordenEjemplo(contratoId: string): Orden {
  const base = ordenVacia(contratoId);
  if (contratoId !== 'c1') return base;
  const exist = PRESUPUESTO.c1[1];
  return {
    ...base,
    titulo: 'Ampliación de cimentación por estudio de suelos',
    descripcion: 'El estudio geotécnico recomienda mayor volumen de concreto y agrega una cisterna no prevista.',
    responsable: 'Ing. Ana Morales',
    impacto: 'aumenta',
    dias: 12,
    lineas: [
      { ...exist, id: 'l-1', cantidad: 138, autorizado: { cantidad: exist.cantidad, precioUnitario: exist.costoUnitario * (1 + exist.indirectoPct / 100) } },
      { id: 'l-2', renglon: '1', codigo: '1.4', descripcion: 'Cisterna de concreto', unidad: 'global', cantidad: 1, costoUnitario: 48000, indirectoPct: 12 },
    ],
  };
}
