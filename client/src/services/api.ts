export const API_BASE_URL =  import.meta.env.PUBLIC_API_URL

export type TypeEra = 'gen1' | 'gen3';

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
  getKantoList: (params?: { era?: TypeEra; search?: string; type?: string }) => {
    const query = new URLSearchParams();
    if (params?.era) query.set('era', params.era);
    if (params?.search) query.set('search', params.search);
    if (params?.type) query.set('type', params.type);
    const qs = query.toString();
    return apiFetch<{
      era: TypeEra;
      region: string;
      maxId: number;
      total: number;
      pokemon: PokemonSummary[];
    }>(`/pokedex${qs ? `?${qs}` : ''}`);
  },

  // Guías
  getGuides: () => apiFetch<{ guides: GuideSummary[] }>('/guides'),

  getTypeMatchup: (types: string[], era: TypeEra = 'gen3') => {
    const query = new URLSearchParams({
      types: types.join(','),
      era,
    });
    return apiFetch<DefenseMatchupResult>(`/types/matchup?${query.toString()}`);
  },
};