// HARVESTIDE v2 — pests. Three types, one mechanic: a pest sits on a bed
// that holds a crop, pauses its growth, and withers the crop if ignored for
// PEST_WITHER_S. Only the bug spray clears a pest — the hoe does not.

import { PEST_WITHER_S } from './config.js';

export const PEST_TYPES = {
  aphid: { key: 'aphid', name: 'APHIDS', colour: '#3e2723', blurb: 'on the leaves' },
  slug: { key: 'slug', name: 'SLUG', colour: '#78909c', blurb: 'on the soil' },
  beetle: { key: 'beetle', name: 'BEETLE', colour: '#4e342e', blurb: 'chews the stems' },
};
export const PEST_KEYS = ['aphid', 'slug', 'beetle'];

export function makePest(kind, rng) {
  return { kind, age: 0, wobble: rng() * Math.PI * 2 };
}

// A pest withers the crop it sits on once it has been ignored long enough.
export function pestWithersCrop(pest) {
  return pest.age >= PEST_WITHER_S;
}

export function pestLabel(pest) {
  return PEST_TYPES[pest.kind].name;
}
