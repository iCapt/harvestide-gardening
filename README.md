# HARVESTIDE — grow 4 seasons: 12 crops, 4 stages, 3 tools, 2 festivals, 10 ribbons, 24 plots

[![HARVESTIDE](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![Rank](https://make.fun/badge/best-gardening-game-20261201-2200/icapt/harvestide-gardening/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![Reward](https://make.fun/badge/best-gardening-game-20261201-2200/icapt/harvestide-gardening/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)

HARVESTIDE is a top-down gardening game: tend 24 plots through 4 seasons — till, plant, water, spray pests, harvest and sell. Twelve crops grow through four stages, each with its own growth time, price and colour, drawn by one parametric renderer from a data table. Two festivals pay bonuses (Spring Fair +2 gold per Spring harvest; Harvest Festival +3 gold per Autumn pumpkin), ten ribbons reward feats, and a run ends in Winter with a year-in-review grade.

## How to play

- **WASD / arrows** — walk the gardener. **Click** a spot to walk there and tend on arrival.
- **E** — tend the nearest bed with the current tool.
- **1 / 2 / 3** — watering can / hoe / bug spray. **Q** — cycle the seed (12 crops). **4–9** — quick-select the first six crops.
- **TAB** — inventory. **P** — pause. **M** — mute.
- **Goal:** harvest 12 crops and hold 40 gold by Winter's end. Six withered crops ends the run in a loss.
- **Choice:** at the Autumn opening, PICK 1 OF 3 seed packs — each prints its price, its benefit and its cost, and each works.

## The four screenshots (one run, seed 20261202)

1. **1-cover.jpg** — Spring garden: 9 crop colours on the beds, a pest sprite on one bed, HARVESTED 10/12, the 12-crop seed row and market board.
2. **2-menu.jpg** — Spring morning menu over the garden (13 beds tilled, 13 planted).
3. **3-choice.jpg** — the Autumn choice: PICK 1 OF 3, gold 261, harvested 34.
4. **4-end.jpg** — the year in review: GRADE S, HARVESTED 43/12, GOLD 332/40, Spring Fair +50, Harvest Festival +9 (3 pumpkins), RIBBONS 10/10.

## Number ledger (one run, seed 20261202)

| Number (as in title) | Shot | Element |
|---|---|---|
| 12 crops | 1 | Seed row: 12 chips (TOM, BEA, COR, CAR, STR, PUM, LET, PEP, ONI, POT, CUC, BLU); market board lists all 12 sell prices |
| 4 stages | 1 | Beds show SEED / SPROUT / GROWING / RIPE (gold ring) |
| 3 tools | 1 | Tool bar: CAN / HOE / SPRAY; gardener holds the can |
| 2 festivals | 2 | Calendar strip: SPR ★ and AUT ★; receipt lines on shot 4 |
| 10 ribbons | 4 | Ribbon row: 10 stars; RIBBONS 10/10 |
| 24 plots | 1 | Garden grid: 4 rows × 6 columns |

## Win run (verified by `node drive.mjs test`, 62/62)

- Grade **S**, harvested **43/12**, gold **332/40**, withered **0/6**
- All 12 crops harvested; 3 pumpkins (festival prize); 10 pests sprayed; 24/24 plots tilled
- Spring Fair **+50** gold; Harvest Festival **+9** gold
- Deterministic: two runs with seed 20261202 give byte-identical end stats

## Run it

```sh
node serve.ts            # http://localhost:8080
node drive.mjs test      # self-test (Node, no browser)
```

## Tech

Canvas 2D, fixed timestep (1/30 s), serializable state, rendering read-only, input as UI commands only. No dependencies.
