import { Router } from 'express';

// imports de servicios
import {
  getAllTypes,
  calculateDefenseMatchup,
} from '../services/types.services.js';

import type { TypeEra } from '../interfaces/types.interface.js';

const router = Router();

function parseEra(rawEra: unknown): TypeEra {
  return rawEra === 'gen3' ? 'gen3' : 'modern';
}

// GET /api/types?era=gen3 (por defecto Rojo Fuego; usa ?era=gen1 para Rojo/Azul/Amarillo)
router.get('/', (req, res) => {
  const era = parseEra(req.query.era);
  res.json({ era, types: getAllTypes(era) });
});

// GET /api/types/matchup?types=psychic&era=gen1
router.get('/matchup', (req, res) => {
  const typesParam = req.query.types;
  const era = parseEra(req.query.era);

  if (typeof typesParam !== 'string' || !typesParam.trim()) {
    res.status(400).json({
      error: 'Parámetro "types" requerido. Ejemplo: /api/types/matchup?types=fire,flying&era=gen3',
    });
    return;
  }

  try {
    const result = calculateDefenseMatchup(typesParam.split(','), era);
    res.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error al calcular efectividad';
    res.status(400).json({ error: message });
  }
});

export default router;