import { Router } from 'express';
import {
  getAvailableGuides,
  getGuideById,
  getGymsByGame,
  getRoutesByGame,
  findPokemonLocations,
  getExclusivesByGame,
  getTipsByGame,
  getLeagueByGame,
} from '../services/guides.services.js';

const router = Router();

// GET /api/guides -> Lista de juegos disponibles (selector de versión)
router.get('/', (_req, res) => {
  res.json({ guides: getAvailableGuides() });
});

// GET /api/guides/:gameId -> Guía completa
router.get('/:gameId', (req, res) => {
  try {
    res.json(getGuideById(req.params.gameId));
  } catch (error) {
    res.status(404).json({ error: error instanceof Error ? error.message : 'Guía no encontrada' });
  }
});

// GET /api/guides/:gameId/gyms -> Orden de gimnasios
router.get('/:gameId/gyms', (req, res) => {
  try {
    res.json(getGymsByGame(req.params.gameId));
  } catch (error) {
    res.status(404).json({ error: error instanceof Error ? error.message : 'Guía no encontrada' });
  }
});

// GET /api/guides/:gameId/routes -> Todas las rutas ordenadas
router.get('/:gameId/routes', (req, res) => {
  try {
    res.json(getRoutesByGame(req.params.gameId));
  } catch (error) {
    res.status(404).json({ error: error instanceof Error ? error.message : 'Guía no encontrada' });
  }
});

// GET /api/guides/:gameId/pokemon?search=pikachu -> Localizador de Pokémon
router.get('/:gameId/pokemon', (req, res) => {
  const search = req.query.search;
  if (typeof search !== 'string' || !search.trim()) {
    res.status(400).json({
      error: 'Parámetro "search" requerido. Ejemplo: /api/guides/rojo-fuego/pokemon?search=pikachu',
    });
    return;
  }

  try {
    res.json(findPokemonLocations(req.params.gameId, search));
  } catch (error) {
    res.status(404).json({ error: error instanceof Error ? error.message : 'Guía no encontrada' });
  }
});

// GET /api/guides/:gameId/exclusives -> Exclusivos de versión
router.get('/:gameId/exclusives', (req, res) => {
  try {
    res.json(getExclusivesByGame(req.params.gameId));
  } catch (error) {
    res.status(404).json({ error: error instanceof Error ? error.message : 'Guía no encontrada' });
  }
});

// GET /api/guides/:gameId/tips?category=legendarios -> Tips y secretos
router.get('/:gameId/tips', (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category : undefined;
  try {
    res.json(getTipsByGame(req.params.gameId, category));
  } catch (error) {
    res.status(404).json({ error: error instanceof Error ? error.message : 'Guía no encontrada' });
  }
});

// GET /api/guides/rojo-fuego/league?starter=charmander
router.get('/:gameId/league', (req, res) => {
  const starter = typeof req.query.starter === 'string' ? req.query.starter.toLowerCase() : undefined;
  try {
    res.json(getLeagueByGame(req.params.gameId, starter));
  } catch (error) {
    res.status(404).json({ error: error instanceof Error ? error.message : 'Guía no encontrada' });
  }
});

export default router;