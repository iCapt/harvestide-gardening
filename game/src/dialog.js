// HARVESTIDE v2 — Mara, the neighbour gardener. One line per season,
// shown in the dialog pill above the inventory row.

import { DIALOG } from './config.js';

export function dialogFor(seasonIndex) {
  return DIALOG[seasonIndex] || DIALOG[0];
}
