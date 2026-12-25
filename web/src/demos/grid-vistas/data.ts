import type { Estado, Fila } from './model';

/** Datos 100 % ficticios y deterministas (misma tabla en cada visita). */

const PROVEEDORES = [
  'Distribuidora Alfa', 'Suministros del Norte', 'Servicios Integrales Beta', 'Papelería Central', 'Tecnología Delta',
  'Ferretería El Roble', 'Transportes Rápidos', 'Limpieza Total', 'Muebles y Diseño', 'Redes y Cableado S.A.', 'Alimentos Frescos', 'Consultores Omega',
];
const DESCRIPCIONES = [
  'Resmas de papel y útiles', 'Mantenimiento de equipo de cómputo', 'Cableado estructurado oficina 2', 'Servicio de limpieza mensual',
  'Licencias de software', 'Sillas ergonómicas', 'Flete de mercadería', 'Capacitación al personal', 'Refacciones de aire acondicionado',
  'Toner y cartuchos', 'Material de ferretería', 'Refrigerios de reunión', 'Renta de equipo de proyección', 'Auditoría de seguridad',
];
const DEPTOS = ['Compras', 'Finanzas', 'Tecnología', 'Operaciones', 'Recursos Humanos', 'Mercadeo'];
const RESPONSABLES = ['Ana Morales', 'Carlos Méndez', 'Daniela Orozco', 'Eduardo Ramírez', 'Fernanda Castillo', 'Gustavo Pérez', 'Helena Barrios', 'Iván Cifuentes'];

/** Generador pseudoaleatorio con semilla (mulberry32). */
function semilla(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ESTADOS: Estado[] = ['Pendiente', 'Pendiente', 'Pendiente', 'Pendiente', 'Aprobada', 'Aprobada', 'Aprobada', 'Rechazada', 'Pagada', 'Pagada', 'Pagada'];

export function generarFilas(cantidad = 48): Fila[] {
  const rnd = semilla(2026);
  const elegir = <T,>(xs: T[]): T => xs[Math.floor(rnd() * xs.length)];
  const base = Date.UTC(2026, 10, 30);
  return Array.from({ length: cantidad }, (_, i) => {
    const dias = Math.floor(rnd() * 120);
    return {
      id: 1001 + i,
      fecha: new Date(base - dias * 86400000).toISOString().slice(0, 10),
      proveedor: elegir(PROVEEDORES),
      descripcion: elegir(DESCRIPCIONES),
      depto: elegir(DEPTOS),
      monto: Math.round((250 + rnd() * rnd() * 24000) * 100) / 100,
      estado: elegir(ESTADOS),
      responsable: elegir(RESPONSABLES),
    };
  });
}

export const NOMBRES_OTROS_USUARIOS = ['Marta', 'Luis', 'Sofía', 'Andrés'];
