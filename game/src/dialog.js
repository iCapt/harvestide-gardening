// HARVESTIDE — Mara's dialog. One job: one gardener line per season (brief §6).
export const MARA_LINES = [
  "Mara: rain's coming — plant fast.",
  'Mara: hot sun. Water twice.',
  'Mara: festival soon — save the pumpkins.',
  'Mara: last harvest before the frost.',
];

export function maraLine(seasonIndex) {
  return MARA_LINES[seasonIndex] || MARA_LINES[0];
}
