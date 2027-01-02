import { TypeSummary } from './types.interface.js';

export interface RawNamedResource {
  name: string;
  url: string;
}

export interface RawTypeSlot {
  slot: number;
  type: RawNamedResource;
}

export interface RawPastType {
  generation: RawNamedResource;
  types: RawTypeSlot[];
}

export interface RawPokemon {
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

export interface RawSpecies {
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

export interface RawEvolutionDetail {
  trigger: RawNamedResource | null;
  min_level: number | null;
  item: RawNamedResource | null;
  held_item: RawNamedResource | null;
  min_happiness: number | null;
  time_of_day: string;
}

export interface RawChainLink {
  species: RawNamedResource;
  evolution_details: RawEvolutionDetail[];
  evolves_to: RawChainLink[];
}

export interface RawEvolutionChain {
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

export interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

// Configuracion de regiones
export interface RegionConfig {
  id: string;
  name: string;
  generation: number;
  startId: number;
  endId: number;
}