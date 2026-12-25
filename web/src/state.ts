import type { Modulo, Proyecto, TecnicaItem } from './types';

/** Estado global de la página (una sola fuente de verdad). */
export const state = {
  modulos: [] as Modulo[],
  items: [] as Proyecto[],
  /** Capacidades del área técnica de cada proyecto. */
  tecnica: [] as TecnicaItem[],
  /** true cuando la API está disponible (modo administrador local). */
  modoApi: false,
  /** Filtro de categoría activo por módulo (slug → categoría). */
  filtros: {} as Record<string, string>,
};


/** Elementos de un módulo (con demo primero, luego lo más nuevo). */
export const itemsOf = (slug: string) => state.items
  .filter((p) => p.seccion === slug)
  // primero los proyectos con demo interactiva y luego lo más nuevo
  .sort((a, b) => Number(!!b.demo) - Number(!!a.demo) || b.id - a.id);
export const moduloOf = (slug: string) => state.modulos.find((m) => m.slug === slug);

/** Capacidades técnicas de un proyecto, en el orden en que se cargaron. */
export const tecnicaOf = (proyectoId: number) => state.tecnica.filter((t) => t.proyecto_id === proyectoId);
