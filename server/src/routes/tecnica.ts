import { Router } from 'express';
import { one, rows, run } from '../db';
import { requireAdmin } from '../middleware/auth';
import type { TecnicaItem } from '../types';

export const tecnicaRouter = Router();

tecnicaRouter.get('/', async (_req, res) => {
  res.json(await rows<TecnicaItem>('SELECT * FROM proyecto_tecnica ORDER BY proyecto_id, orden, id'));
});

tecnicaRouter.post('/', requireAdmin, async (req, res) => {
  const b = req.body as Partial<TecnicaItem>;
  if (!b.proyecto_id || !b.titulo?.trim() || !b.descripcion?.trim()) {
    res.status(400).json({ error: 'Proyecto, título y descripción son obligatorios' });
    return;
  }
  if (!(await one('SELECT id FROM proyectos WHERE id = ?', [b.proyecto_id]))) {
    res.status(400).json({ error: 'Proyecto inexistente' });
    return;
  }
  const next = await one<{ o: number }>('SELECT COALESCE(MAX(orden), 0) + 1 AS o FROM proyecto_tecnica WHERE proyecto_id = ?', [b.proyecto_id]);
  const r = await run(
    'INSERT INTO proyecto_tecnica (proyecto_id, titulo, categoria, descripcion, tecnologias, orden) VALUES (?,?,?,?,?,?)',
    [b.proyecto_id, b.titulo.trim(), b.categoria || null, b.descripcion.trim(), b.tecnologias || null, next?.o ?? 1],
  );
  res.status(201).json({ id: r.insertId });
});

tecnicaRouter.put('/:id', requireAdmin, async (req, res) => {
  const b = req.body as Partial<TecnicaItem>;
  await run(
    'UPDATE proyecto_tecnica SET titulo = COALESCE(?, titulo), categoria = ?, descripcion = COALESCE(?, descripcion), tecnologias = ? WHERE id = ?',
    [b.titulo?.trim() || null, b.categoria || null, b.descripcion?.trim() || null, b.tecnologias || null, req.params.id],
  );
  res.json({ ok: true });
});

tecnicaRouter.delete('/:id', requireAdmin, async (req, res) => {
  await run('DELETE FROM proyecto_tecnica WHERE id = ?', [req.params.id]);
  res.json({ ok: true });
});
