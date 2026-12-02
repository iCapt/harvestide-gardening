# HARVESTIDE — grow 4 seasons: 3 crops, 4 stages, 2 tools, 1 festival, 6 ribbons

[![Competition](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![Rank](https://make.fun/badge/best-gardening-game-20261201-2200/icapt/harvestide-gardening/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![Reward](https://make.fun/badge/best-gardening-game-20261201-2200/icapt/harvestide-gardening/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)

A gardener tends 8 beds through Spring, Summer, Autumn, Winter — 60 seconds a
season. Till, plant, water, watch crops grow through 4 stages, harvest, sell at
the stall, and buy seed packs at every season change. The Harvest Festival at
the end of Autumn pays +3 gold per pumpkin harvested in Autumn. **Win: harvest
12 crops and hold 40 gold by the end of Winter. Lose: 6 crops wither.**

## How to play

- **WASD / arrows** — move the gardener. **Click** — walk there (click a bed to walk over and tend it).
- **E** — tend: harvest a ripe crop, hoe a weed, till a bed, plant, water, refill at the well, sell at the stall.
- **1** watering can · **2** hoe · **3** tomato seed · **4** carrot seed · **5** pumpkin seed.
- **TAB** inventory · **P** pause · **M** mute.
- At each season change, **pick 1 of 3 seed packs** (1/2/3) or press **ENTER** to take none.
- End screen: **1** play again (new seed) · **2** same seed · **3** menu.

## Crops

| Crop | Grows (watered) | Seed | Sells |
|---|---|---|---|
| Tomato | 30 s | 2 gold | 4 gold |
| Carrot | 45 s | 3 gold | 6 gold |
| Pumpkin | 60 s | 5 gold | 10 gold |

Spring rain waters the beds and grows crops 25% faster. Summer sun dries beds
2x faster. Autumn is mild. Winter frost halves growth — and ripe crops sold in
Winter pay +2 gold. Weeds grow on dry beds; a weed left 30 s withers its crop,
and a ripe crop left 30 s unharvested withers too.

## Number ledger (every title number traces to a shot)

| Number | Meaning | Visible in |
|---|---|---|
| 4 seasons | Spring, Summer, Autumn, Winter, 60 s each | Shot 1 (calendar strip, AUTUMN highlighted); Shot 4 (SEASONS 4/4 + 4-column chart) |
| 3 crops | Tomato, Carrot, Pumpkin | Shot 1 (beds + hotbar); Shot 3 (three seed-pack cards) |
| 4 stages | SEED → SPROUT → GROWING → RIPE | Shot 1 (RIPE pumpkin/tomato + GROWING beds); Shot 2 (RIPE + GROWING + SPROUT beds); the SEED stage is named in HOW TO PLAY and shows in the first seconds of a run |
| 2 tools | Watering can + hoe | Shot 1 (can in the gardener's hand + hotbar 1 CAN · 2 HOE) |
| 1 festival | Harvest Festival at the end of Autumn | Shot 1 (calendar AUT ★ FEST); Shot 4 (HARVEST FESTIVAL: +12 GOLD, 4 pumpkins in Autumn) |
| 6 ribbons | 6 ribbons earnable in one run | Shot 2 (RIBBONS 2/6); Shot 4 (all 6 starred) |

## One-run ledger (seed 20261202 — all 4 shots, one autopilot run)

| Shot | Moment | Harvested | Gold |
|---|---|---|---|
| 3 — choice | Autumn starts (t=120) | 10/12 | 48 |
| 1 — cover | Autumn +35 s (t=155) | 13/12 | 62 |
| 4 — end | Winter ends (t=240) | 18/12 | 110 |

Choice → cover: tomato pack −6, 2 Autumn pumpkins sold +20, 1 tomato harvested.
Cover → end: 5 more crops harvested and sold, festival +12 (4 Autumn pumpkins).
Per-season harvest: Spring 8 · Summer 2 · Autumn 8 · Winter 0. Grade S.
Self-test: `node drive.mjs test` — 29/29 passed.
