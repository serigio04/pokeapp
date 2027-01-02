import type {
  GameGuide,
  PokemonGameAvailability,
  PokemonRouteLocation,
  RouteEncounter,
  UnavailableExclusive,
} from '../interfaces/guides.interface.js';

import { GUIDES_MAP } from '../mappers/guides.mappers.js';

import { normalizeSearch } from '../formatters/pokemon.formatters.js';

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

export function getGuideOrThrow(gameId: string): GameGuide {
  const guide = GUIDES_MAP.get(gameId.trim().toLowerCase());
  if (!guide) {
    throw new Error(`Guía no encontrada para el juego "${gameId}".`);
  }
  return guide;
}

function buildExclusiveWarning(
  unavailable: UnavailableExclusive | undefined,
  gameName: string
): string | null {
  if (!unavailable) return null;
  return `${unavailable.name} no aparece en estado salvaje en ${gameName}; es exclusivo de ${unavailable.counterpartGame}.`;
}

function collectMatchingLocations(
  guide: GameGuide,
  predicate: (enc: RouteEncounter) => boolean
): Array<PokemonRouteLocation & Pick<RouteEncounter, 'pokemonId' | 'name'>> {
  return guide.routes.flatMap((route) =>
    route.encounters
      .filter(predicate)
      .map((enc) => ({
        routeId: route.id,
        routeName: route.name,
        requiredHm: route.requiredHm,
        pokemonId: enc.pokemonId,
        name: enc.name,
        method: enc.method,
        minLevel: enc.minLevel,
        maxLevel: enc.maxLevel,
        rate: enc.rate,
        ...(enc.notes && { notes: enc.notes }),
      }))
  );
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
  const term = normalizeSearch(query);
  const numericId = Number(term);
  const isNumeric = !Number.isNaN(numericId) && term !== '';

  const matches = collectMatchingLocations(guide, (enc) =>
    isNumeric ? enc.pokemonId === numericId : normalizeSearch(enc.name).includes(term)
  );

  const unavailableExclusive = guide.exclusives.unavailable.find((item) =>
    isNumeric ? item.pokemonId === numericId : normalizeSearch(item.name).includes(term)
  );

  return {
    game: { id: guide.id, name: guide.name },
    query,
    totalMatches: matches.length,
    locations: matches,
    exclusiveWarning: buildExclusiveWarning(unavailableExclusive, guide.name),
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
    ? guide.tips.filter((t) => normalizeSearch(t.category) === normalizeSearch(category))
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
  
  const normalizedStarter = starter ? normalizeSearch(starter) : '';
  const validStarter =
    normalizedStarter && Object.hasOwn(guide.champion.starterVariants, normalizedStarter)
      ? normalizedStarter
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

    const locations: PokemonRouteLocation[] = collectMatchingLocations(
      guide,
      (enc) => enc.pokemonId === pokemonId
    ).map(({ pokemonId: _id, name: _name, ...location }) => location);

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
      exclusiveWarning: buildExclusiveWarning(unavailableExclusive, guide.name),
      locations,
    };
  });
}