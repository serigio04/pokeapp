import { readdirSync, readFileSync } from 'node:fs';

import type { GameGuide } from '../interfaces/guides.interface.js';

// Carga dinámica de todos los JSON dentro de src/data/guides/
const GUIDES_DIR = new URL('../data/guides/', import.meta.url);
export const GUIDES_MAP = new Map<string, GameGuide>();

for (const file of readdirSync(GUIDES_DIR)) {
  if (!file.endsWith('.json')) continue;
  const content = readFileSync(new URL(file, GUIDES_DIR), 'utf-8');
  const guide: GameGuide = JSON.parse(content);
  GUIDES_MAP.set(guide.id, guide);
}

