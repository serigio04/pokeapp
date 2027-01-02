import type {
    TypeEra
} from '../interfaces/types.interface.js';

import type {
    RegionConfig
} from '../interfaces/pokedex.interface.js';

export const CACHE_TTL_MS = 1000 * 60 * 60 * 24;
export const REQUEST_TIMEOUT_MS = 10_000;
export const INDEX_BATCH_SIZE = 15;

export const ERA_MAX_GEN: Record<TypeEra, number> = {
  gen1: 1,
  gen3: 3,
  modern: 9,
};

export const SPECIAL_NAMES: Record<string, string> = {
  'nidoran-f': 'Nidoran♀',
  'nidoran-m': 'Nidoran♂',
  'mr-mime': 'Mr. Mime',
  farfetchd: "Farfetch'd",
};

export const STAT_LABELS: Record<string, string> = {
  hp: 'PS',
  attack: 'Ataque',
  defense: 'Defensa',
  'special-attack': 'At. Esp.',
  'special-defense': 'Def. Esp.',
  speed: 'Velocidad',
};

export const ITEM_LABELS: Record<string, string> = {
  'fire-stone': 'Piedra Fuego',
  'water-stone': 'Piedra Agua',
  'thunder-stone': 'Piedra Trueno',
  'leaf-stone': 'Piedra Hoja',
  'moon-stone': 'Piedra Lunar',
  'sun-stone': 'Piedra Solar',
  'kings-rock': 'Roca del Rey',
  'metal-coat': 'Revestimiento Metálico',
  'dragon-scale': 'Escama Dragón',
};

export const PREFERRED_VERSIONS: Record<TypeEra, string[]> = {
  modern: ['firered', 'leafgreen', 'emerald', 'red', 'blue'],
  gen3: ['firered', 'leafgreen', 'emerald', 'red', 'blue'],
  gen1: ['red', 'blue', 'yellow', 'firered', 'leafgreen'],
};

// Configuracion de regiones
export const POKEMON_REGIONS: Record<string, RegionConfig> = {
  kanto:  { id: 'kanto',  name: 'Kanto',  generation: 1, startId: 1,   endId: 151 },
  johto:  { id: 'johto',  name: 'Johto',  generation: 2, startId: 152, endId: 251 },
  hoenn:  { id: 'hoenn',  name: 'Hoenn',  generation: 3, startId: 252, endId: 386 },
  sinnoh: { id: 'sinnoh', name: 'Sinnoh', generation: 4, startId: 387, endId: 493 },
};

export const MAX_SUPPORTED_ID = Math.max(
  ...Object.values(POKEMON_REGIONS).map((r) => r.endId)
);

export const DEFAULT_REGION = 'kanto'; 