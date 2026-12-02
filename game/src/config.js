// HARVESTIDE v2 — tuning constants. Every number here is a design decision
// from the Master Brief + v2 delta (amended: 12 crops parametric, 24 plots,
// 3 tools, 3 pest types, 2 festivals, 10 ribbons, 4 seasons of 60 s).
// The win line (12 harvests + 40 gold) is unchanged from v1 so the two
// versions stay comparable.

export const SEED = 20261202;
export const STEP = 1 / 30; // fixed timestep, seconds per tick
export const SEASON_SECONDS = 60;
export const SEASONS = ['SPRING', 'SUMMER', 'AUTUMN', 'WINTER'];
export const RUN_SECONDS = SEASON_SECONDS * SEASONS.length;

export const CANVAS_W = 1280;
export const CANVAS_H = 800;

// Grid: 4 rows x 6 columns of plots, with walking paths between them.
export const PLOTS_COLS = 6;
export const PLOTS_ROWS = 4;
export const PLOT_COUNT = PLOTS_COLS * PLOTS_ROWS; // 24
export const PLOTS_TILLED_START = 4;
export const PLOT_W = 100;
export const PLOT_H = 96;
export const PLOT_GAP_X = 18;
export const PLOT_GAP_Y = 16;
export const GARDEN_X = 56;
export const GARDEN_Y = 150;

export const CAN_MAX = 6; // watering can charges
export const SPRAY_MAX = 6; // bug spray charges
export const SPRAY_REFILL_GOLD = 2; // gold to refill spray at the well
export const GOLD_START = 10;

export const WIN_HARVEST = 12;
export const WIN_GOLD = 40;
export const LOSE_WITHERED = 6;

// Weeds: spawn on a random dry tilled bed; a weed left 30 s withers its crop.
export const WEED_EVERY_S = 15;
export const WEED_WITHER_S = 30;
// Pests: spawn on a random bed that holds a crop; a pest left 30 s withers it.
export const PEST_EVERY_S = 16;
export const PEST_WITHER_S = 30;
// A ripe crop left unharvested withers after this long.
export const RIPE_WITHER_S = 30;

export const WEATHER = [
  { name: 'RAIN', growth: 1.25, dry: 0.5, line: 'Spring rain — beds stay wet, growth +25%' },
  { name: 'HOT', growth: 1.0, dry: 2.0, line: 'Summer heat — beds dry twice as fast' },
  { name: 'MILD', growth: 1.0, dry: 1.0, line: 'Autumn mild — steady growing weather' },
  { name: 'FROST', growth: 0.5, dry: 1.0, line: 'Winter frost — growth half speed, ripe crops sell +2' },
];
export const WINTER_PREMIUM = 2; // extra gold per ripe crop sold in Winter

export const FESTIVALS = [
  { season: 0, name: 'SPRING FAIR', bonusPer: 2, key: 'springFair' },
  { season: 2, name: 'HARVEST FESTIVAL', bonusPer: 3, key: 'harvestFestival', crop: 'pumpkin' },
];

export const DIALOG = [
  "Mara: rain's coming — plant fast.",
  'Mara: hot sun. Water twice — and watch for aphids.',
  'Mara: festival soon — save the pumpkins.',
  'Mara: last harvest before the frost.',
];

export const TOOLS = ['can', 'hoe', 'spray'];
export const TOOL_NAMES = { can: 'WATERING CAN', hoe: 'HOE', spray: 'BUG SPRAY' };
export const TOOL_KEYS = { can: '1', hoe: '2', spray: '3' };
