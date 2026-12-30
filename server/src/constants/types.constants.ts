import type {
    TypeEra
} from '../interfaces/types.interface.js';

export const ERA_MAX_GEN: Record<TypeEra, number> = {
  gen1: 1, // Rojo, Azul, Amarillo (15 tipos)
  gen3: 3, // Rojo Fuego, Verde Hoja (17 tipos)
  modern: 9, // Espada, Escudo (18 tipos)
};

// Reglas específicas de efectividad por era (formato: "atacante->defensor": multiplicador)
export const ERA_OVERRIDES: Record<TypeEra, Record<string, number>> = {
  gen1: {
    'bug->poison': 2,
    'poison->bug': 2,
    'ice->fire': 1,
    'ghost->psychic': 0,
  },
  gen3: {
    'ghost->steel': 0.5,
    'dark->steel': 0.5,
  },
  modern: {},
};