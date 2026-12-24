import { readFileSync } from 'node:fs';

export type TypeEra = 'gen1' | 'gen3' | 'modern';

export interface PokemonTypeData {
  id: string;
  name: string;
  color: string;
  introducedIn: number;
  attack: {
    double: string[];
    half: string[];
    zero: string[];
  };
}

export interface TypeSummary {
  id: string;
  name: string;
  color: string;
}

const rawData = readFileSync(new URL('../data/types.json', import.meta.url), 'utf-8');
const ALL_TYPES: PokemonTypeData[] = JSON.parse(rawData);

const ERA_MAX_GEN: Record<TypeEra, number> = {
  gen1: 1, // Rojo, Azul, Amarillo (15 tipos)
  gen3: 3, // Rojo Fuego, Verde Hoja (17 tipos)
  modern: 9, // Espada, Escudo (18 tipos)
};

// Reglas específicas de efectividad por era (formato: "atacante->defensor": multiplicador)
const ERA_OVERRIDES: Record<TypeEra, Record<string, number>> = {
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

const toSummary = ({ id, name, color }: PokemonTypeData): TypeSummary => ({
  id,
  name,
  color,
});

function getTypesForEra(era: TypeEra): PokemonTypeData[] {
  const maxGen = ERA_MAX_GEN[era];
  return ALL_TYPES.filter((t) => t.introducedIn <= maxGen);
}

function getAttackMultiplier(
  attacker: PokemonTypeData,
  defenderId: string,
  era: TypeEra
): number {
  const overrideKey = `${attacker.id}->${defenderId}`;
  if (overrideKey in ERA_OVERRIDES[era]) {
    return ERA_OVERRIDES[era][overrideKey];
  }

  if (attacker.attack.zero.includes(defenderId)) return 0;
  if (attacker.attack.double.includes(defenderId)) return 2;
  if (attacker.attack.half.includes(defenderId)) return 0.5;
  return 1;
}

export function getAllTypes(era: TypeEra = 'modern'): TypeSummary[] {
  return getTypesForEra(era).map(toSummary);
}

export function calculateDefenseMatchup(rawTypeIds: string[], era: TypeEra = 'modern') {
  const eraTypes = getTypesForEra(era);
  const eraMap = new Map(eraTypes.map((t) => [t.id, t]));

  const uniqueIds = [...new Set(rawTypeIds.map((id) => id.trim().toLowerCase()))].filter(Boolean);

  if (uniqueIds.length === 0 || uniqueIds.length > 2) {
    throw new Error('Debes proporcionar entre 1 y 2 tipos válidos.');
  }

  const defenders = uniqueIds.map((id) => {
    const found = eraMap.get(id);
    if (!found) {
      throw new Error(`El tipo "${id}" no existe en la era ${era}.`);
    }
    return found;
  });

  const damageTaken = {
    x4: [] as TypeSummary[],
    x2: [] as TypeSummary[],
    x1: [] as TypeSummary[],
    x0_5: [] as TypeSummary[],
    x0_25: [] as TypeSummary[],
    x0: [] as TypeSummary[],
  };

  for (const attacker of eraTypes) {
    const multiplier = defenders.reduce(
      (acc, defender) => acc * getAttackMultiplier(attacker, defender.id, era),
      1
    );

    const summary = toSummary(attacker);
    if (multiplier === 4) damageTaken.x4.push(summary);
    else if (multiplier === 2) damageTaken.x2.push(summary);
    else if (multiplier === 1) damageTaken.x1.push(summary);
    else if (multiplier === 0.5) damageTaken.x0_5.push(summary);
    else if (multiplier === 0.25) damageTaken.x0_25.push(summary);
    else if (multiplier === 0) damageTaken.x0.push(summary);
  }

  const bestCounters = [...damageTaken.x4, ...damageTaken.x2];
  const avoidUsing = [...damageTaken.x0, ...damageTaken.x0_25, ...damageTaken.x0_5];

  let summary = 'No tiene debilidades directas; usa tus ataques con mayor potencia base (STAB).';
  if (damageTaken.x4.length > 0) {
    summary = `Prioriza ataques de tipo ${damageTaken.x4.map((t) => t.name).join(', ')} (daño x4).`;
  } else if (damageTaken.x2.length > 0) {
    summary = `Usa ataques de tipo ${damageTaken.x2.map((t) => t.name).join(', ')} para daño súper efectivo (x2).`;
  }

  return {
    era,
    defenders: defenders.map(toSummary),
    damageTaken,
    recommendations: {
      bestCounters,
      avoidUsing,
      summary,
    },
  };
}