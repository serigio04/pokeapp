import { readdirSync, readFileSync } from 'node:fs';

export interface GymMember {
  pokemonId: number;
  name: string;
  level: number;
}

export interface GymGuide {
  order: number;
  city: string;
  leader: string;
  specialtyType: string;
  badge: string;
  rewardTm: string;
  team: GymMember[];
  recommendedTypes: string[];
  tips: string;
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

export interface GameTip {
  id: string;
  category: string;
  title: string;
  location: string;
  content: string;
}

export interface GameGuide {
  id: string;
  name: string;
  generation: number;
  era: 'gen1' | 'gen3';
  region: string;
  summary: string;
  gyms: GymGuide[];
  eliteFour: GymGuide[];
  champion: ChampionGuide;
  routes: RouteGuide[];
  exclusives: {
    available: { pokemonId: number; name: string; locations: string[] }[];
    unavailable: { pokemonId: number; name: string; counterpartGame: string }[];
  };
  tips: GameTip[];
}

export interface ChampionGuide {
  city: string;
  leader: string;
  baseTeam: GymMember[];
  starterVariants: Record<'bulbasaur' | 'charmander' | 'squirtle', GymMember[]>;
  tips: string;
}

export interface PokemonGameAvailability {
  gameId: string;
  gameName: string;
  era: 'gen1' | 'gen3';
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

// Carga dinámica de todos los JSON dentro de src/data/guides/
const GUIDES_DIR = new URL('../data/guides/', import.meta.url);
const GUIDES_MAP = new Map<string, GameGuide>();

for (const file of readdirSync(GUIDES_DIR)) {
  if (!file.endsWith('.json')) continue;
  const content = readFileSync(new URL(file, GUIDES_DIR), 'utf-8');
  const guide: GameGuide = JSON.parse(content);
  GUIDES_MAP.set(guide.id, guide);
}

const normalize = (value: string) =>
  value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

function getGuideOrThrow(gameId: string): GameGuide {
  const guide = GUIDES_MAP.get(gameId.trim().toLowerCase());
  if (!guide) {
    throw new Error(`Guía no encontrada para el juego "${gameId}".`);
  }
  return guide;
}

export function getAvailableGuides() {
  return [...GUIDES_MAP.values()].map(({ id, name, generation, era, region, summary }) => ({
    id,
    name,
    generation,
    era,
    region,
    summary,
  }));
}

export function getGuideById(gameId: string): GameGuide {
  return getGuideOrThrow(gameId);
}

export function getGymsByGame(gameId: string) {
  const guide = getGuideOrThrow(gameId);
  return {
    game: { id: guide.id, name: guide.name, era: guide.era },
    gyms: [...guide.gyms].sort((a, b) => a.order - b.order),
  };
}

export function getRoutesByGame(gameId: string) {
  const guide = getGuideOrThrow(gameId);
  return {
    game: { id: guide.id, name: guide.name },
    routes: [...guide.routes].sort((a, b) => a.order - b.order),
  };
}

export function findPokemonLocations(gameId: string, query: string) {
  const guide = getGuideOrThrow(gameId);
  const term = normalize(query);
  const numericId = Number(term);
  const isNumeric = !Number.isNaN(numericId) && term !== '';

  const matches = guide.routes.flatMap((route) =>
    route.encounters
      .filter((enc) =>
        isNumeric ? enc.pokemonId === numericId : normalize(enc.name).includes(term)
      )
      .map((enc) => ({
        routeId: route.id,
        routeName: route.name,
        requiredHm: route.requiredHm,
        ...enc,
      }))
  );

  // Verifica si el Pokémon buscado es exclusivo de la versión contraria
  const unavailableExclusive = guide.exclusives.unavailable.find((item) =>
    isNumeric ? item.pokemonId === numericId : normalize(item.name).includes(term)
  );

  return {
    game: { id: guide.id, name: guide.name },
    query,
    totalMatches: matches.length,
    locations: matches,
    exclusiveWarning: unavailableExclusive
      ? `${unavailableExclusive.name} no aparece en estado salvaje en ${guide.name}; es exclusivo de ${unavailableExclusive.counterpartGame}.`
      : null,
  };
}

export function getExclusivesByGame(gameId: string) {
  const guide = getGuideOrThrow(gameId);
  return {
    game: { id: guide.id, name: guide.name },
    ...guide.exclusives,
  };
}

export function getTipsByGame(gameId: string, category?: string) {
  const guide = getGuideOrThrow(gameId);
  const tips = category
    ? guide.tips.filter((t) => normalize(t.category) === normalize(category))
    : guide.tips;

  const categories = [...new Set(guide.tips.map((t) => t.category))];

  return {
    game: { id: guide.id, name: guide.name },
    categories,
    tips,
  };
}

export function getLeagueByGame(gameId: string, starter?: string) {
  const guide = getGuideOrThrow(gameId);
  const validStarter =
    starter === 'bulbasaur' || starter === 'charmander' || starter === 'squirtle'
      ? starter
      : null;

  return {
    game: { id: guide.id, name: guide.name, era: guide.era },
    eliteFour: [...guide.eliteFour].sort((a, b) => a.order - b.order),
    champion: {
      ...guide.champion,
      ...(validStarter && {
        fullTeam: [
          ...guide.champion.baseTeam,
          ...guide.champion.starterVariants[validStarter],
        ],
      }),
    },
  };
}

export function getPokemonLocationsById(
  pokemonId: number,
  gameId?: string
): PokemonGameAvailability[] {
  const targetGuides = gameId
    ? [getGuideOrThrow(gameId)]
    : [...GUIDES_MAP.values()];

  return targetGuides.map((guide) => {
    const locations = guide.routes.flatMap((route) =>
      route.encounters
        .filter((enc) => enc.pokemonId === pokemonId)
        .map((enc) => ({
          routeId: route.id,
          routeName: route.name,
          requiredHm: route.requiredHm,
          method: enc.method,
          minLevel: enc.minLevel,
          maxLevel: enc.maxLevel,
          rate: enc.rate,
          ...(enc.notes && { notes: enc.notes }),
        }))
    );

    const availableExclusive = guide.exclusives.available.find(
      (item) => item.pokemonId === pokemonId
    );
    const unavailableExclusive = guide.exclusives.unavailable.find(
      (item) => item.pokemonId === pokemonId
    );

    return {
      gameId: guide.id,
      gameName: guide.name,
      era: guide.era,
      isExclusive: Boolean(availableExclusive),
      exclusiveLocations: availableExclusive?.locations ?? [],
      exclusiveWarning: unavailableExclusive
        ? `${unavailableExclusive.name} no aparece en estado salvaje en ${guide.name}; es exclusivo de ${unavailableExclusive.counterpartGame}.`
        : null,
      locations,
    };
  });
}