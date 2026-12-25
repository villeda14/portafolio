import type { CentroCosto, Empleado } from './model';

/** Datos 100 % ficticios para la demo. */

export const EMPRESA = 'COMERCIAL DEMO, S.A.';

export const CENTROS: CentroCosto[] = [
  { cc: '4010013', nombre: 'Administración', autorizador: 'Rosa Villatoro', activo: true },
  { cc: '4010021', nombre: 'Finanzas', autorizador: 'Marco Lemus', activo: true },
  { cc: '4010034', nombre: 'Recursos Humanos', autorizador: 'Patricia Solís', activo: true },
  { cc: '4010045', nombre: 'Tecnología', autorizador: 'Jorge Arriaga', activo: true },
];

const emp = (id: number, nombre: string, puesto: string, cc: string, salarioMensual: number, incentivo: number, extra: Partial<Empleado> = {}): Empleado => ({
  id, nombre, puesto, cc, salarioMensual, incentivo, ausencias: 0, horasExtras: 0, horasPendientes: false, otrosDevengados: 0, otrosDescuentos: 0, ...extra,
});

export const EMPLEADOS = (): Empleado[] => [
  emp(1, 'Ana Lucía Morales', 'Gerente administrativa', '4010013', 16500, 1200),
  emp(2, 'Carlos Méndez', 'Asistente administrativo', '4010013', 6200, 500, { horasExtras: 6 }),
  emp(3, 'Daniela Orozco', 'Recepcionista', '4010013', 5400, 400),
  emp(4, 'Eduardo Ramírez', 'Contador general', '4010021', 12800, 900, { otrosDevengados: 350 }),
  emp(5, 'Fernanda Castillo', 'Analista de tesorería', '4010021', 8900, 650, { otrosDescuentos: 400 }),
  emp(6, 'Gustavo Pérez', 'Auxiliar contable', '4010021', 5800, 450, { ausencias: 2 }),
  emp(7, 'Helena Barrios', 'Jefa de recursos humanos', '4010034', 14200, 1000),
  emp(8, 'Iván Cifuentes', 'Reclutador', '4010034', 7300, 500, { horasExtras: 4 }),
  emp(9, 'Julia Estrada', 'Analista de nómina', '4010034', 8100, 600),
  emp(10, 'Kevin Samayoa', 'Soporte técnico', '4010045', 6600, 500, { horasExtras: 10 }),
  emp(11, 'Lorena Aguilar', 'Desarrolladora', '4010045', 11500, 850),
  emp(12, 'Mario Quiñónez', 'Administrador de redes', '4010045', 13400, 950, { otrosDescuentos: 900 }),
];

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** Periodo del mes de `hoy`: código, título y fechas, como en la cabecera de la planilla real. */
export function periodoDe(hoy: Date) {
  const y = hoy.getFullYear(), m = hoy.getMonth();
  const ultimo = new Date(y, m + 1, 0).getDate();
  const mm = String(m + 1).padStart(2, '0');
  return {
    codigo: `PLADEMO${y}M${m + 1}`,
    titulo: `Pago # ${m + 1} De ${EMPRESA} Del 01/${mm}/${y} Al ${ultimo}/${mm}/${y}`,
    mes: MESES[m],
    anio: y,
  };
}
