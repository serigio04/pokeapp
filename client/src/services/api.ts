export const API_BASE_URL =  import.meta.env.PUBLIC_API_URL || 'http://localhost:3000/api';

export type TypeEra = 'gen1' | 'gen3' | 'modern';

export interface TypeSummary {
  id: string;
  name: string;
  color: string;
}

export interface PokemonSummary {
  id: number;
  slug: string;
  name: string;
  types: TypeSummary[];
  sprites: {
    default: string | null;
    officialArtwork: string | null;
  };
}

export interface GuideSummary {
  id: string;
  name: string;
  generation: number;
  era: TypeEra;
  region: string;
  summary: string;
}

export interface DefenseMatchupResult {
  era: TypeEra;
  defenders: TypeSummary[];
  damageTaken: {
    x4: TypeSummary[];
    x2: TypeSummary[];
    x1: TypeSummary[];
    x0_5: TypeSummary[];
    x0_25: TypeSummary[];
    x0: TypeSummary[];
  };
  recommendations: {
    bestCounters: TypeSummary[];
    avoidUsing: TypeSummary[];
    summary: string;
  };
}

export interface PokemonStatItem {
  key: string;
  label: string;
  value: number;
}

export interface EvolutionNode {
  id: number;
  slug: string;
  name: string;
  sprite: string | null;
  conditions: string[];
  evolvesTo: EvolutionNode[];
}

export interface PokemonGameAvailability {
  gameId: string;
  gameName: string;
  era: TypeEra;
  isExclusive: boolean;
  exclusiveLocations: string[];
  exclusiveWarning: string | null;
  locations: {
    routeId: string;
    routeName: string;
    requiredHm: string[];
    method: string;
    minLevel: number;
    maxLevel: number;
    rate: string;
    notes?: string;
  }[];
}

export interface PokemonDetail {
  id: number;
  slug: string;
  name: string;
  era: TypeEra;
  category?: string;
  description?: string | null;
  heightMeters?: number;
  weightKg?: number;
  types: TypeSummary[];
  abilities?: {
    slug: string;
    name: string;
    isHidden: boolean;
  }[];
  sprites: {
    default: string | null;
    shiny?: string | null;
    officialArtwork: string | null;
    officialArtworkShiny?: string | null;
    firered?: string | null;
    fireredShiny?: string | null;
  };
  stats: {
    items: PokemonStatItem[];
    total: number;
  };
  matchup: DefenseMatchupResult;
  evolutionChain: EvolutionNode[];
  gameLocation?: PokemonGameAvailability[];
}

export interface TrainerPokemon {
  pokemonId?: number;
  name: string;
  level: number;
  types?: string[];
  moves?: string[];
}

export interface GymGuide {
  id?: string;
  order?: number;
  number?: number;
  leader?: string;
  name?: string;
  city?: string;
  location?: string;
  badge?: string;
  type?: string;
  specialty?: string;
  specialtyType?: string;
  recommendedLevel?: string | number;
  reward?: string;
  tm?: string;
  tip?: string;
  tips?: string | string[];
  strategy?: string;
  team?: TrainerPokemon[];
}

export interface EliteFourMember {
  id?: string;
  order?: number;
  name: string;
  type?: string;
  specialty?: string;
  specialtyType?: string;
  recommendedLevel?: string | number;
  tip?: string;
  tips?: string | string[];
  strategy?: string;
  team?: TrainerPokemon[];
}

export interface ChampionGuide {
  name?: string;
  title?: string;
  tip?: string;
  tips?: string | string[];
  strategy?: string;
  // Soporta equipo fijo o variantes según el inicial elegido
  team?: TrainerPokemon[];
  teamsByStarter?: Record<string, TrainerPokemon[]>;
  variants?: Record<string, TrainerPokemon[]>;
}

export interface RouteEncounter {
  pokemonId: number;
  name: string;
  method: string;
  minLevel: number;
  maxLevel: number;
  rate: string;
  notes?: string;
}

export interface RouteGuide {
  id: string;
  name: string;
  order: number;
  connectsTo: string[];
  requiredHm: string[];
  encounters: RouteEncounter[];
}

export interface GuideExclusives {
  available: {
    pokemonId: number;
    name: string;
    locations: string[];
    notes?: string;
  }[];
  unavailable: {
    pokemonId: number;
    name: string;
    counterpartGame: string;
    notes?: string;
  }[];
}

export interface GuideTip {
  id: string;
  category: string;
  title: string;
  location: string;
  content: string;
}

export interface GuideDetail extends GuideSummary {
  gyms?: GymGuide[];
  eliteFour?: EliteFourMember[];
  champion?: ChampionGuide;
  league?: {
    eliteFour?: EliteFourMember[];
    champion?: ChampionGuide;
  };
  routes: RouteGuide[];
  exclusives: GuideExclusives;
  tips: GuideTip[];
}

export interface RegionInfo {
  id: string;
  name: string;
  generation: number;
  startId: number;
  endId: number;
}

async function apiFetch<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Error HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

// --- Endpoints principales ---
export const api = {
  health: () => apiFetch<{ status: string; message: string }>('/health'),

  // Tabla de tipos
  getTypes: (era: TypeEra = 'gen3') =>
    apiFetch<{ era: TypeEra; types: TypeSummary[] }>(`/types?era=${era}`),

  // Pokédex
  getPokemonList: (params?: {
    region?: string;
    era?: TypeEra;
    search?: string;
    type?: string;
  }) => {
    const query = new URLSearchParams();
    if (params?.region) query.set('region', params.region);
    if (params?.era) query.set('era', params.era);
    if (params?.search) query.set('search', params.search);
    if (params?.type) query.set('type', params.type);
    const qs = query.toString();

    return apiFetch<{
      era: TypeEra;
      region: string;
      regionName: string;
      regions: RegionInfo[];
      total: number;
      pokemon: PokemonSummary[];
    }>(`/pokedex${qs ? `?${qs}` : ''}`);
  },

  // Alias temporal mientras actualizamos el Home
  getKantoList: (params?: { era?: TypeEra; search?: string; type?: string }) =>
    api.getPokemonList({ ...params, region: 'kanto' }),

  // Guías
  getGuides: () => apiFetch<{ guides: GuideSummary[] }>('/guides'),

  getTypeMatchup: (types: string[], era: TypeEra = 'gen3') => {
    const query = new URLSearchParams({
      types: types.join(','),
      era,
    });
    return apiFetch<DefenseMatchupResult>(`/types/matchup?${query.toString()}`);
  },

  getPokemonDetail: (
    idOrName: string | number,
    params?: { era?: TypeEra; game?: string }
  ) => {
    const query = new URLSearchParams();
    if (params?.era) query.set('era', params.era);
    if (params?.game) query.set('game', params.game);
    const qs = query.toString();
    return apiFetch<PokemonDetail>(`/pokedex/${idOrName}${qs ? `?${qs}` : ''}`);
  },

  getGuide: async (gameId: string): Promise<GuideDetail> => {
    const res = await apiFetch<GuideDetail | { guide: GuideDetail }>(`/guides/${gameId}`);
    return 'guide' in res ? res.guide : res;
  },
};