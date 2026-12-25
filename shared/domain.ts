/** Tipos del dominio del portafolio, compartidos por la API y el sitio. */

export type TipoModulo = 'tarjetas' | 'notas' | 'linea';

export interface Modulo {
  id: number;
  slug: string;
  nombre: string;
  descripcion: string | null;
  tipo: TipoModulo;
  orden: number;
}

export interface Proyecto {
  id: number;
  seccion: string;
  titulo: string;
  descripcion: string;
  tecnologias: string | null;
  categoria: string | null;
  fecha: string | null;
  enlace: string | null;
  imagen: string | null;
  archivo: string | null;
  archivo_nombre: string | null;
  /** Ruta del JSON con la topología extraída del .pkt (si lo hay). */
  topologia: string | null;
  /** Clave de una demo interactiva registrada en web/src/demos (ej. "orden-cambio"). */
  demo: string | null;
  /** "Lo que me llevo": aprendizajes y sentimientos sobre el proyecto (texto libre). */
  aprendizaje: string | null;
}

/** Una capacidad del área técnica de UN proyecto (p. ej. "Procesos AJAX"). */
export interface TecnicaItem {
  id: number;
  proyecto_id: number;
  titulo: string;
  categoria: string | null;
  descripcion: string;
  tecnologias: string | null;
  orden: number;
}

export const TIPOS_MODULO: readonly TipoModulo[] = ['tarjetas', 'notas', 'linea'];
