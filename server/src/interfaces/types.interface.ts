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

//Sub interfaces for the services
export interface DamageTakenBreakdown {
  x4: TypeSummary[];
  x2: TypeSummary[];
  x1: TypeSummary[];
  x0_5: TypeSummary[];
  x0_25: TypeSummary[];
  x0: TypeSummary[];
}

export interface MatchupRecommendations {
  bestCounters: TypeSummary[];
  avoidUsing: TypeSummary[];
  summary: string;
}

export interface DefenseMatchupResult {
  era: TypeEra;
  defenders: TypeSummary[];
  damageTaken: DamageTakenBreakdown;
  recommendations: MatchupRecommendations;
}