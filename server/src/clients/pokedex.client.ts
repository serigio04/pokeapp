import type { RawPokemon, CacheEntry, RegionConfig } from '../interfaces/pokedex.interface.js';
import {
  CACHE_TTL_MS,
  REQUEST_TIMEOUT_MS,
  INDEX_BATCH_SIZE,
  POKEMON_REGIONS,
  DEFAULT_REGION,
  MAX_SUPPORTED_ID,
} from '../constants/pokedex.constants.js';

import { formatDisplayName, toPokeApiSlug } from '../formatters/pokemon.formatters.js';

// Valor por defecto por si falta la variable en el .env
const POKEAPI_BASE_URL = process.env.POKEAPI_BASE_URL ?? 'https://pokeapi.co/api/v2';

export class PokedexError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const rawCache = new Map<string, CacheEntry<unknown>>();
const inFlight = new Map<string, Promise<unknown>>();
const regionIndexCache = new Map<string, CacheEntry<RawPokemon[]>>();
const regionIndexPromises = new Map<string, Promise<RawPokemon[]>>();

export async function fetchPokeApi<T>(url: string): Promise<T> {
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

export async function getRawPokemonByIdOrName(idOrName: string): Promise<RawPokemon> {
  const trimmed = idOrName.trim();
  const numeric = Number(trimmed);

  if (trimmed !== '' && /^\d+$/.test(trimmed)) {
    if (numeric < 1 || numeric > MAX_SUPPORTED_ID) {
      throw new PokedexError(
        404,
        `Pokémon no disponible en este momento (disponibles del #1 al #${MAX_SUPPORTED_ID}).`
      );
    }
    return fetchPokeApi<RawPokemon>(`${POKEAPI_BASE_URL}/pokemon/${numeric}`);
  }

  const slug = toPokeApiSlug(trimmed);
  if (!slug) {
    throw new PokedexError(400, 'Debes indicar un nombre o ID válido.');
  }

  const pokemon = await fetchPokeApi<RawPokemon>(`${POKEAPI_BASE_URL}/pokemon/${slug}`);
  if (pokemon.id > MAX_SUPPORTED_ID) {
    throw new PokedexError(
      404,
      `${formatDisplayName(pokemon.name)} (#${pokemon.id}) aún no está disponible (máximo #${MAX_SUPPORTED_ID}).`
    );
  }
  return pokemon;
}

export async function loadRegionIndex(region: RegionConfig): Promise<RawPokemon[]> {
  const cached = regionIndexCache.get(region.id);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const pending = regionIndexPromises.get(region.id);
  if (pending) return pending;

  const promise = (async () => {
    const length = region.endId - region.startId + 1;
    const ids = Array.from({ length }, (_, idx) => region.startId + idx);
    const results: RawPokemon[] = [];

    for (let i = 0; i < ids.length; i += INDEX_BATCH_SIZE) {
      const batch = ids.slice(i, i + INDEX_BATCH_SIZE);
      const batchData = await Promise.all(
        batch.map((id) => fetchPokeApi<RawPokemon>(`${POKEAPI_BASE_URL}/pokemon/${id}`))
      );
      results.push(...batchData);
    }

    results.sort((a, b) => a.id - b.id);
    regionIndexCache.set(region.id, {
      value: results,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
    return results;
  })().finally(() => {
    regionIndexPromises.delete(region.id);
  });

  regionIndexPromises.set(region.id, promise);
  return promise;
}

export function warmUpPokedexCache(): void {
  loadRegionIndex(POKEMON_REGIONS[DEFAULT_REGION])
    .then((list) => console.log(`Caché de Pokédex (${DEFAULT_REGION}) lista (${list.length} Pokémon).`))
    .catch((err) => console.warn('Precarga de Pokédex pospuesta:', err instanceof Error ? err.message : err));
}

export function getPokedexCacheStats() {
  return {
    loadedRegions: Array.from(regionIndexCache.entries())
      .filter(([, entry]) => entry.expiresAt > Date.now())
      .map(([id]) => id),
    cachedEntries: rawCache.size,
    inFlightRequests: inFlight.size,
    ttlMinutes: CACHE_TTL_MS / 60_000,
  };
}