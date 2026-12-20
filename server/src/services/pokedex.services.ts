import {
  calculateDefenseMatchup,
  getAllTypes,
  type TypeEra,
  type TypeSummary,
} from './types.services.js';

import {
  getPokemonLocationsById,
  type PokemonGameAvailability,
} from './guides.services.js';

const POKEAPI_BASE_URL = process.env.POKEAPI_BASE_URL;

const MAX_KANTO_ID = 151;
const CACHE_TTL_MS = 1000 * 60 * 60 * 24;
const REQUEST_TIMEOUT_MS = 10_000;
const INDEX_BATCH_SIZE = 15;

export class PokedexError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// --- Tipos internos de PokeAPI (solo campos necesarios) ---
interface RawNamedResource {
  name: string;
  url: string;
}

interface RawTypeSlot {
  slot: number;
  type: RawNamedResource;
}

interface RawPastType {
  generation: RawNamedResource;
  types: RawTypeSlot[];
}

interface RawPokemon {
  id: number;
  name: string;
  height: number; // decímetros
  weight: number; // hectogramos
  types: RawTypeSlot[];
  past_types: RawPastType[];
  abilities: { ability: RawNamedResource; is_hidden: boolean; slot: number }[];
  stats: { base_stat: number; stat: RawNamedResource }[];
  sprites: {
    front_default: string | null;
    front_shiny: string | null;
    other?: {
      'official-artwork'?: {
        front_default: string | null;
        front_shiny: string | null;
      };
    };
    versions?: {
      'generation-iii'?: {
        'firered-leafgreen'?: {
          front_default: string | null;
          front_shiny: string | null;
        };
      };
    };
  };
  species: RawNamedResource;
}

interface RawSpecies {
  id: number;
  names: { name: string; language: RawNamedResource }[];
  genera: { genus: string; language: RawNamedResource }[];
  flavor_text_entries: {
    flavor_text: string;
    language: RawNamedResource;
    version: RawNamedResource;
  }[];
  evolution_chain: { url: string };
}

interface RawEvolutionDetail {
  trigger: RawNamedResource | null;
  min_level: number | null;
  item: RawNamedResource | null;
  held_item: RawNamedResource | null;
  min_happiness: number | null;
  time_of_day: string;
}

interface RawChainLink {
  species: RawNamedResource;
  evolution_details: RawEvolutionDetail[];
  evolves_to: RawChainLink[];
}

interface RawEvolutionChain {
  id: number;
  chain: RawChainLink;
}

// --- Contratos públicos ---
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

export interface EvolutionNode {
  id: number;
  slug: string;
  name: string;
  sprite: string;
  conditions: string[];
  evolvesTo: EvolutionNode[];
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

// --- Caché en memoria con TTL y deduplicación ---
const rawCache = new Map<string, CacheEntry<unknown>>();
const inFlight = new Map<string, Promise<unknown>>();
let rawKantoIndexCache: CacheEntry<RawPokemon[]> | null = null;
let indexPromise: Promise<RawPokemon[]> | null = null;

const ERA_MAX_GEN: Record<TypeEra, number> = {
  gen1: 1,
  gen3: 3,
};

const SPECIAL_NAMES: Record<string, string> = {
  'nidoran-f': 'Nidoran♀',
  'nidoran-m': 'Nidoran♂',
  'mr-mime': 'Mr. Mime',
  farfetchd: "Farfetch'd",
};

const STAT_LABELS: Record<string, string> = {
  hp: 'PS',
  attack: 'Ataque',
  defense: 'Defensa',
  'special-attack': 'At. Esp.',
  'special-defense': 'Def. Esp.',
  speed: 'Velocidad',
};

const ITEM_LABELS: Record<string, string> = {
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

const PREFERRED_VERSIONS: Record<TypeEra, string[]> = {
  gen3: ['firered', 'leafgreen', 'emerald', 'red', 'blue'],
  gen1: ['red', 'blue', 'yellow', 'firered', 'leafgreen'],
};

// --- Utilidades ---
function extractIdFromUrl(url: string): number {
  const match = url.match(/\/(\d+)\/?$/);
  return match ? Number(match[1]) : 0;
}

function capitalizeWords(slug: string): string {
  return slug
    .split('-')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : part))
    .join(' ');
}

function formatDisplayName(slug: string): string {
  return SPECIAL_NAMES[slug] ?? capitalizeWords(slug);
}

function normalizeSearch(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function toPokeApiSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/♀/g, '-f')
    .replace(/♂/g, '-m')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['.]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function cleanFlavorText(text: string): string {
  return text.replace(/[\n\f\r]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function getOfficialArtworkUrl(id: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
}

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

async function fetchPokeApi<T>(url: string): Promise<T> {
  const cached = rawCache.get(url);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value as T;
  }
  if (cached) rawCache.delete(url);

  const pending = inFlight.get(url);
  if (pending) return pending as Promise<T>;

  const request = (async () => {
    const res = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });

    if (res.status === 404) {
      throw new PokedexError(404, 'Pokémon no encontrado en la PokeAPI.');
    }
    if (!res.ok) {
      throw new PokedexError(502, `Error al consultar PokeAPI (HTTP ${res.status}).`);
    }

    const data = (await res.json()) as T;
    rawCache.set(url, { value: data, expiresAt: Date.now() + CACHE_TTL_MS });
    return data;
  })().finally(() => {
    inFlight.delete(url);
  });

  inFlight.set(url, request);
  return request;
}

async function getRawPokemonByIdOrName(idOrName: string): Promise<RawPokemon> {
  const trimmed = idOrName.trim();
  const numeric = Number(trimmed);

  if (trimmed !== '' && /^\d+$/.test(trimmed)) {
    if (numeric < 1 || numeric > MAX_KANTO_ID) {
      throw new PokedexError(
        404,
        `Pokemon no disponible en este momento, disponibles solo: (#1 al #${MAX_KANTO_ID}).`
      );
    }
    return fetchPokeApi<RawPokemon>(`${POKEAPI_BASE_URL}/pokemon/${numeric}`);
  }

  const slug = toPokeApiSlug(trimmed);
  if (!slug) {
    throw new PokedexError(400, 'Debes indicar un nombre o ID válido.');
  }

  const pokemon = await fetchPokeApi<RawPokemon>(`${POKEAPI_BASE_URL}/pokemon/${slug}`);
  if (pokemon.id > MAX_KANTO_ID) {
    throw new PokedexError(
      404,
      `${formatDisplayName(pokemon.name)} (#${pokemon.id}) no pertenece a la Pokédex de Kanto (#1–#${MAX_KANTO_ID}).`
    );
  }
  return pokemon;
}

// --- Índice de los 151 Pokémon con carga en lotes ---
async function loadRawKantoIndex(): Promise<RawPokemon[]> {
  if (rawKantoIndexCache && rawKantoIndexCache.expiresAt > Date.now()) {
    return rawKantoIndexCache.value;
  }

  if (indexPromise) return indexPromise;

  indexPromise = (async () => {
    const ids = Array.from({ length: MAX_KANTO_ID }, (_, idx) => idx + 1);
    const results: RawPokemon[] = [];

    for (let i = 0; i < ids.length; i += INDEX_BATCH_SIZE) {
      const batch = ids.slice(i, i + INDEX_BATCH_SIZE);
      const batchData = await Promise.all(
        batch.map((id) => fetchPokeApi<RawPokemon>(`${POKEAPI_BASE_URL}/pokemon/${id}`))
      );
      results.push(...batchData);
    }

    results.sort((a, b) => a.id - b.id);
    rawKantoIndexCache = { value: results, expiresAt: Date.now() + CACHE_TTL_MS };
    return results;
  })().finally(() => {
    indexPromise = null;
  });

  return indexPromise;
}

// --- Construcción de línea evolutiva filtrada a Kanto ---
function formatEvolutionConditions(details: RawEvolutionDetail[]): string[] {
  if (details.length === 0) return [];

  const labels = details.map((detail) => {
    const parts: string[] = [];
    const trigger = detail.trigger?.name;

    if (detail.min_level !== null) {
      parts.push(`Nivel ${detail.min_level}`);
    } else if (trigger === 'use-item' && detail.item) {
      const itemName = ITEM_LABELS[detail.item.name] ?? capitalizeWords(detail.item.name);
      parts.push(itemName);
    } else if (trigger === 'trade') {
      if (detail.held_item) {
        const held = ITEM_LABELS[detail.held_item.name] ?? capitalizeWords(detail.held_item.name);
        parts.push(`Intercambio (equipado con ${held})`);
      } else {
        parts.push('Intercambio');
      }
    } else if (detail.min_happiness !== null) {
      parts.push(`Amistad (${detail.min_happiness}+)`);
    }

    if (detail.time_of_day === 'day') parts.push('de día');
    if (detail.time_of_day === 'night') parts.push('de noche');

    return parts.length > 0 ? parts.join(' ') : 'Condición especial';
  });

  return [...new Set(labels)];
}

function buildKantoEvolutionNodes(link: RawChainLink, isRoot: boolean): EvolutionNode[] {
  const id = extractIdFromUrl(link.species.url);

  // Si es una preevolución bebé (ej. Pichu #172) se promueven sus hijos Kanto como raíz.
  // Si es una evolución posterior (ej. Crobat #169 o Steelix #208) se descarta la rama.
  if (id < 1 || id > MAX_KANTO_ID) {
    return isRoot
      ? link.evolves_to.flatMap((child) => buildKantoEvolutionNodes(child, true))
      : [];
  }

  return [
    {
      id,
      slug: link.species.name,
      name: formatDisplayName(link.species.name),
      sprite: getOfficialArtworkUrl(id),
      conditions: isRoot ? [] : formatEvolutionConditions(link.evolution_details),
      evolvesTo: link.evolves_to.flatMap((child) => buildKantoEvolutionNodes(child, false)),
    },
  ];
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
export async function getKantoPokemonList(options: {
  era?: TypeEra;
  search?: string;
  type?: string;
} = {}) {
  const era = options.era ?? 'gen3';
  const rawList = await loadRawKantoIndex();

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
    region: 'Kanto',
    maxId: MAX_KANTO_ID,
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
    evolutionChain: buildKantoEvolutionNodes(chain.chain, true),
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
    evolutionChain: buildKantoEvolutionNodes(chain.chain, true),
    gameLocation,
  };
}

// Precarga no bloqueante opcional al iniciar el servidor
export function warmUpPokedexCache(): void {
  loadRawKantoIndex()
    .then((list) => console.log(`Caché de Pokédex Kanto lista (${list.length} Pokémon).`))
    .catch((err) => console.warn('Precarga de Pokédex pospuesta:', err instanceof Error ? err.message : err));
}

export function getPokedexCacheStats() {
  return {
    indexLoaded: Boolean(rawKantoIndexCache && rawKantoIndexCache.expiresAt > Date.now()),
    cachedEntries: rawCache.size,
    inFlightRequests: inFlight.size,
    ttlMinutes: CACHE_TTL_MS / 60_000,
  };
}