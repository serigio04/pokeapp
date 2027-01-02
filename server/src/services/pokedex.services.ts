// import de interfaces
import type { TypeEra, TypeSummary} from '../interfaces/types.interface.js';

import type {
  RawPokemon,
  RawSpecies,
  RawEvolutionChain,
  PokemonSummary,
  RegionConfig,
} from '../interfaces/pokedex.interface.js';

import type { PokemonGameAvailability } from '../interfaces/guides.interface.js';

//import de constantes
import {
  ERA_MAX_GEN,
  STAT_LABELS,
  PREFERRED_VERSIONS,
  POKEMON_REGIONS,
  DEFAULT_REGION,
} from '../constants/pokedex.constants.js';

// import de utilidades
import {
  extractIdFromUrl,
  capitalizeWords,
  formatDisplayName,
  normalizeSearch,
  cleanFlavorText,
  getOfficialArtworkUrl,
} from '../formatters/pokemon.formatters.js';

//import de mappers
import { buildEvolutionNodes } from '../mappers/pokedex-evolution.mappers.js';

// import de servicios del cliente
import {
  fetchPokeApi,
  getRawPokemonByIdOrName,
  loadRegionIndex,
  PokedexError,
} from '../clients/pokedex.client.js';

import { calculateDefenseMatchup, getAllTypes} from './types.services.js';

import {
  getPokemonLocationsById,
} from './guides.services.js';

function getEffectiveTypeIds(pokemon: RawPokemon, era: TypeEra): string[] {
  const maxGen = ERA_MAX_GEN[era];

  const matchingPast = pokemon.past_types
    .map((entry) => ({
      gen: extractIdFromUrl(entry.generation.url),
      types: entry.types,
    }))
    .filter((entry) => entry.gen >= maxGen)
    .sort((a, b) => a.gen - b.gen)[0];

  const sourceSlots = matchingPast ? matchingPast.types : pokemon.types;
  return [...sourceSlots]
    .sort((a, b) => a.slot - b.slot)
    .map((slot) => slot.type.name);
}

function resolveTypeSummaries(typeIds: string[], era: TypeEra): TypeSummary[] {
  const typeMap = new Map(getAllTypes(era).map((t) => [t.id, t]));
  return typeIds.map(
    (id) => typeMap.get(id) ?? { id, name: capitalizeWords(id), color: '#64748B' }
  );
}


// --- Índice de los Pokémon con carga en lotes ---
function resolveRegion(regionId?: string): RegionConfig {
  const key = (regionId || DEFAULT_REGION).trim().toLowerCase();
  const region = POKEMON_REGIONS[key];
  if (!region) {
    throw new PokedexError(
      400,
      `Región "${regionId}" no válida. Regiones disponibles: ${Object.keys(POKEMON_REGIONS).join(', ')}.`
    );
  }
  return region;
}

function pickDescription(species: RawSpecies, era: TypeEra): string {
  const spanishEntries = species.flavor_text_entries.filter((e) => e.language.name === 'es');
  const pool =
    spanishEntries.length > 0
      ? spanishEntries
      : species.flavor_text_entries.filter((e) => e.language.name === 'en');

  for (const version of PREFERRED_VERSIONS[era]) {
    const match = pool.find((entry) => entry.version.name === version);
    if (match) return cleanFlavorText(match.flavor_text);
  }

  return pool[0] ? cleanFlavorText(pool[0].flavor_text) : 'Sin descripción disponible.';
}

// --- Funciones públicas del servicio ---
export async function getPokemonList(options: {
  region?: string;
  era?: TypeEra;
  search?: string;
  type?: string;
} = {}) {
  const era = options.era ?? 'gen3';
  const region = resolveRegion(options.region);
  const rawList = await loadRegionIndex(region);

  let items: PokemonSummary[] = rawList.map((pokemon) => {
    const typeIds = getEffectiveTypeIds(pokemon, era);
    return {
      id: pokemon.id,
      slug: pokemon.name,
      name: formatDisplayName(pokemon.name),
      types: resolveTypeSummaries(typeIds, era),
      sprites: {
        default: pokemon.sprites.front_default,
        officialArtwork:
          pokemon.sprites.other?.['official-artwork']?.front_default ??
          getOfficialArtworkUrl(pokemon.id),
      },
    };
  });

  if (options.type) {
    const targetType = options.type.trim().toLowerCase();
    items = items.filter((p) => p.types.some((t) => t.id === targetType));
  }

  if (options.search?.trim()) {
    const term = normalizeSearch(options.search);
    const asNumber = /^\d+$/.test(term) ? Number(term) : null;
    items = items.filter((p) =>
      asNumber !== null
        ? p.id === asNumber
        : normalizeSearch(p.name).includes(term) || p.slug.includes(term)
    );
  }

  return {
    era,
    region: region.id,
    regionName: region.name,
    regions: Object.values(POKEMON_REGIONS),
    total: items.length,
    pokemon: items,
  };
}

export async function getPokemonEvolution(idOrName: string) {
  const pokemon = await getRawPokemonByIdOrName(idOrName);
  const species = await fetchPokeApi<RawSpecies>(pokemon.species.url);
  const chain = await fetchPokeApi<RawEvolutionChain>(species.evolution_chain.url);

  return {
    pokemonId: pokemon.id,
    name: formatDisplayName(pokemon.name),
    chainId: chain.id,
    evolutionChain: buildEvolutionNodes(chain.chain, true),
  };
}

export async function getPokemonDetail(
  idOrName: string, 
  era: TypeEra = 'gen3',
  gameId?: string
) {
  const pokemon = await getRawPokemonByIdOrName(idOrName);
  const species = await fetchPokeApi<RawSpecies>(pokemon.species.url);
  const chain = await fetchPokeApi<RawEvolutionChain>(species.evolution_chain.url);

  const typeIds = getEffectiveTypeIds(pokemon, era);
  const types = resolveTypeSummaries(typeIds, era);
  const matchup = calculateDefenseMatchup(typeIds, era);

  const localizedName =
    species.names.find((n) => n.language.name === 'es')?.name ?? formatDisplayName(pokemon.name);
  const category =
    species.genera.find((g) => g.language.name === 'es')?.genus ??
    species.genera.find((g) => g.language.name === 'en')?.genus ??
    '';

  const stats = pokemon.stats.map((s) => ({
    key: s.stat.name,
    label: STAT_LABELS[s.stat.name] ?? capitalizeWords(s.stat.name),
    value: s.base_stat,
  }));
  const statsTotal = stats.reduce((sum, s) => sum + s.value, 0);

  const frlgSprites = pokemon.sprites.versions?.['generation-iii']?.['firered-leafgreen'];

  let gameLocation: PokemonGameAvailability[] = [];
  try {
    gameLocation = getPokemonLocationsById(pokemon.id, gameId);
  } catch {
    gameLocation = [];
  }

  return {
    id: pokemon.id,
    slug: pokemon.name,
    name: localizedName,
    era,
    category,
    description: pickDescription(species, era),
    heightMeters: pokemon.height / 10,
    weightKg: pokemon.weight / 10,
    types,
    abilities: pokemon.abilities
      .sort((a, b) => a.slot - b.slot)
      .map((a) => ({
        slug: a.ability.name,
        name: capitalizeWords(a.ability.name),
        isHidden: a.is_hidden,
      })),
    sprites: {
      default: pokemon.sprites.front_default,
      shiny: pokemon.sprites.front_shiny,
      officialArtwork:
        pokemon.sprites.other?.['official-artwork']?.front_default ??
        getOfficialArtworkUrl(pokemon.id),
      officialArtworkShiny:
        pokemon.sprites.other?.['official-artwork']?.front_shiny ?? null,
      firered: frlgSprites?.front_default ?? null,
      fireredShiny: frlgSprites?.front_shiny ?? null,
    },
    stats: {
      items: stats,
      total: statsTotal,
    },
    matchup: {
      damageTaken: matchup.damageTaken,
      recommendations: matchup.recommendations,
    },
    evolutionChain: buildEvolutionNodes(chain.chain, true),
    gameLocation,
  };
}