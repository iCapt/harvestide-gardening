# HARVESTIDE v2 — Verification Report (2 Dec 2026, ~15:35 WITA)

**Verdict: READY FOR VERIFY (parent: submit needs Fernando's separate GO + push approval).**
Workdir: `~/workspace/.scratch/makefun/gardening-game-v2/` — fresh author, v1 code NEVER read.
Title (verified, written LAST): **"HARVESTIDE — grow 4 seasons: 12 crops, 4 stages, 3 tools, 2 festivals, 10 ribbons, 24 plots"**

## Scope (amended 13:35 WITA — parametric breadth, kiencx's trick)
- 12 crops via a data TABLE + ONE parametric renderer (drawCrop draws any crop's 4 stages from its params). Every crop is real: plantable, 4 stages, harvestable, sellable, distinct colour.
- 24 plots (4×6, hoe tills 4 → 24). 3 pest types (aphid, slug, beetle) — one spray clears all. 2 festivals, 10 ribbons, 3 tools. NOT matched: kiencx's 36/180/40/24 + 6-year timeline (his multi-bounty pipeline, not one 2h box).

## Gates
| Gate | Result | Evidence |
|---|---|---|
| Self-test | **62/62 PASS** | `drive.mjs test` — world shape, renderer 12×4 stages (stub ctx), crop loop end-to-end (tomato/lettuce/blueberry/pumpkin), all 3 pests spawn/pause/clear + wither, weeds/wither/lose, choice (all packs + unaffordable blocked + skip), Spring Fair, full win run, determinism (byte-identical), 4-shot staging + ledger reconciliation |
| Win run | **Grade S, harvested 43/12, gold 332/40, withered 0/6, 10/10 ribbons** | seed 20261202; all 12 crops harvested; 3 pumpkins; 10 pests sprayed; 14 weeds hoed; Spring Fair +50; Harvest Festival +9; 24/24 tilled |
| Headless play-test | **28/28 PASS** | `playtest.mjs` — real CDP keyboard/mouse: Enter starts, WASD walks, 1/2/3 tools, Q cycles seed (12), E plants tomato on bed 0, mouse click walks, P pauses/resumes, TAB inventory, 0 console exceptions; 4 screenshots captured |
| Screenshots | 4/4, all ≤256 KiB | 1-cover 145,161 B; 2-menu 106,975 B; 3-choice 115,775 B; 4-end 61,960 B (JPEG q85, 1280×800) |
| Legibility | **PASS** | Real 768×480 downscales viewed: all HUD text, seed row (12 chips), market board (12 prices), ribbons, choice cards, end review readable. Fixes made during verify: GOAL/WATER overlap, market footer crowding, menu footer clipping, choice card text clipping (shortened pack lines), stall label overlap |
| Kit check | **4 local PASS; 1 fail = transcripts_present** | `check --worktree --json`: PASS competition_open, snapshot, license_osi, entrypoint. FAIL transcripts_present (no bundle yet — created at submit from session transcripts). 15 skip (transcript-dependent). 5 "submission" (repo must exist/public, owner.json, commit pushed — parent's submit steps). Kit CLI note: local CLI 886b85d87017 vs served 0420fb1aff8e at same level 92 (command-line rebuild, no level change; no re-download performed) |
| Dossier build | **PASS** | `main.ts` builds `out/dossier.json` (646,772 B); out/ removed after build to keep the workdir clean |
| CCLS gate | **PASS** (run b9c9203ad3ca) | badge 3 specific URLs 1× each, generic 0×; rmsync 0; relpath clean; authorship icapt/harvestide-gardening; ledger no blocking UNKNOWN |
| GLM mock judge (blind, ENTRY A) | **C1–C5 all VERIFIED; FORCED QUESTION: YES; OVERALL 4** | GLM-5.3-Flash via Runcrate (`zai-org/GLM-5.3-Flash`, --max-tokens 600). Note: two 1200-token calls returned truncated/empty; the complete verdict came from the 600-token call. Verdict file: `hidden_files/harvestide-v2-mock-judge.txt`. Biggest weakness named by the judge: smaller content envelope than WATERSTAIR (12 vs 36 crops). **Calibration warning: mock is a completeness check, not a rank predictor (v1 mock 5/5 vs real R1 56.18%). No FAILED criterion → no hard block.** |

## Number ledger (one run, seed 20261202)
| Number | Shot | Element |
|---|---|---|
| 12 crops | 1 | Seed row: 12 chips; market board lists all 12 sell prices |
| 4 stages | 1 | Beds show SEED / SPROUT / GROWING / RIPE (gold ring) |
| 3 tools | 1 | Tool bar CAN / HOE / SPRAY; gardener holds the can |
| 2 festivals | 2 | Calendar strip SPR ★ / AUT ★; receipt lines on shot 4 |
| 10 ribbons | 4 | Ribbon row: 10 stars; RIBBONS 10/10 |
| 24 plots | 1 | Garden grid 4 rows × 6 columns |
| Reconciliation | — | menu (Spring, harvested 0) → cover (Spring, 10) → choice (Autumn, 34, gold 261) → end (43, gold 332, grade S) — monotone, one run |

## Bugs found and fixed during verify (all in the workdir, none in v1)
1. **TEND_REACH 95 > half bed spacing (59)** — autopilot aimed at one bed while the tend verb hit the nearest other bed; permanent stall (harvested 0 in 240 s). Fixed: reach 55.
2. **Autopilot planted-counter counted waterings as plantings** — corrupted the first-round plan. Fixed: counts read from the world (beds + harvested + stock).
3. **Well branch returned unconditionally in applyInput** — well radius overlaps stall radius; a "nothing" refill swallowed every stall visit, so stock never sold (gold stuck at 10). Fixed: return only when the refill did something. This one bug cost the run its entire economy.
4. **Pumpkin seeds 2 → 3** — only 2 pumpkin seeds existed, so the 3-pumpkin ribbons + festival prize were unreachable. Fixed: SEEDS_START pumpkin 3.
5. **Cover staged at Summer (sparse garden)** — restaged at Spring t=35 (9 crop colours, 1 pest sprite visible, HARVESTED 10/12); win state proven by shots 3–4.

## Delta measurement vs v1 (judge-visible)
- Crops 3 → 12 (parametric table + one renderer), plots 8 → 24, tools 2 → 3, pests 0 → 3 types, festivals 1 → 2, ribbons 6 → 10.
- Cover art: bigger gardener, 4 soil shades + speckles (not flat checkered), fence + flower edging, 12 crop colours.
- HARVEST-vs-NOW confusion fixed: ONE harvested-progress number (HARVESTED n/12) in the HUD.
- Win run: v1 grade S, 18/12, gold 99/40 → v2 grade S, 43/12, gold 332/40, 10/10 ribbons (v1: 6/6).

## What is NOT done / parent's steps
- No push, no bundle, no submit, no repo created (parent's job; submit needs Fernando's separate GO + push approval).
- Player experience still UNVALIDATED (no human playtest, D6) — recorded residual risk.
- Kit CLI version note (see above) — no re-download performed.
- R2 cutoff today 18:00 WITA; submit target ~17:00–17:30.
