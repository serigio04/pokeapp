import type { TypeEra } from '../interfaces/types.interface.js';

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

export interface UnavailableExclusive {
  pokemonId: number;
  name: string;
  counterpartGame: string;
}

export interface GameGuide {
  id: string;
  name: string;
  generation: number;
  era: TypeEra;
  region: string;
  summary: string;
  gyms: GymGuide[];
  eliteFour: GymGuide[];
  champion: ChampionGuide;
  routes: RouteGuide[];
  exclusives: {
    available: { pokemonId: number; name: string; locations: string[] }[];
    unavailable: UnavailableExclusive[];
  };
  tips: GameTip[];
}

export interface ChampionGuide {
  city: string;
  leader: string;
  baseTeam: GymMember[];
  starterVariants: Record<string, GymMember[]>;
  tips: string;
}

export interface PokemonRouteLocation extends Omit<RouteEncounter, 'pokemonId' | 'name'> {
  routeId: string;
  routeName: string;
  requiredHm: string[];
}

export interface PokemonGameAvailability {
  gameId: string;
  gameName: string;
  era: TypeEra;
  isExclusive: boolean;
  exclusiveLocations: string[];
  exclusiveWarning: string | null;
  locations: PokemonRouteLocation[];
}