// src/mappers/evolution.mapper.ts
import type {
  RawChainLink,
  RawEvolutionDetail,
  EvolutionNode,
} from '../interfaces/pokedex.interface.js';

import { ITEM_LABELS, MAX_SUPPORTED_ID } from '../constants/pokedex.constants.js';

import {
  extractIdFromUrl,
  capitalizeWords,
  formatDisplayName,
  getOfficialArtworkUrl,
} from '../formatters/pokemon.formatters.js';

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

export function buildEvolutionNodes(link: RawChainLink, isRoot: boolean): EvolutionNode[] {
  const id = extractIdFromUrl(link.species.url);

  if (id < 1 || id > MAX_SUPPORTED_ID) {
    return isRoot
      ? link.evolves_to.flatMap((child) => buildEvolutionNodes(child, true))
      : [];
  }

  return [
    {
      id,
      slug: link.species.name,
      name: formatDisplayName(link.species.name),
      sprite: getOfficialArtworkUrl(id),
      conditions: isRoot ? [] : formatEvolutionConditions(link.evolution_details),
      evolvesTo: link.evolves_to.flatMap((child) => buildEvolutionNodes(child, false)),
    },
  ];
}