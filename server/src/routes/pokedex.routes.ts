import { Router, type Response } from 'express';
import {
  getKantoPokemonList,
  getPokemonDetail,
  getPokemonEvolution,
  getPokedexCacheStats,
  PokedexError,
} from '../services/pokedex.services.js';
import type { TypeEra } from '../services/types.services.js';

const router = Router();

function parseEra(rawEra: unknown): TypeEra {
  return rawEra === 'gen1' ? 'gen1' : 'gen3';
}

function handleError(res: Response, error: unknown) {
  if (error instanceof PokedexError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  const message = error instanceof Error ? error.message : 'Error interno en el servicio de Pokédex.';
  res.status(500).json({ error: message });
}

// GET /api/pokedex?search=char&type=fire&era=gen3 -> Lista filtrable de los 151 de Kanto
router.get('/', async (req, res) => {
  try {
    const era = parseEra(req.query.era);
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const type = typeof req.query.type === 'string' ? req.query.type : undefined;

    const result = await getKantoPokemonList({ era, search, type });
    res.json(result);
  } catch (error) {
    handleError(res, error);
  }
});

// GET /api/pokedex/cache/status -> Diagnóstico rápido de la caché en memoria
router.get('/cache/status', (_req, res) => {
  res.json(getPokedexCacheStats());
});

// GET /api/pokedex/:idOrName/evolution -> Solo línea evolutiva (filtrada a Kanto)
router.get('/:idOrName/evolution', async (req, res) => {
  try {
    const result = await getPokemonEvolution(req.params.idOrName);
    res.json(result);
  } catch (error) {
    handleError(res, error);
  }
});

// GET /api/pokedex/:idOrName?era=gen3&game=rojo-fuego -> Ficha técnica completa + sprites + matchup + evoluciones + ubicación en el juego (si se indica)
router.get('/:idOrName', async (req, res) => {
  try {
    const era = parseEra(req.query.era);
    const game = typeof req.query.game === 'string' && req.query.game.trim()
      ? req.query.game.trim()
      : undefined;

    const result = await getPokemonDetail(req.params.idOrName, era, game);
    res.json(result);
  } catch (error) {
    handleError(res, error);
  }
});

export default router;