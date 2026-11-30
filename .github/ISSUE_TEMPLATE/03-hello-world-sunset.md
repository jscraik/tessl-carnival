---
name: 'Hello world: paint the sky at sunset'
about: 'Tiny: change two colors to see your factory work.'
title: Paint the sky at sunset
---

Turn the grey winter sky over the courtyard into a winter sunset.

## What to change

The sky is drawn from two colors in `src/midway/palette.ts`: `sky`, near the
horizon, and `skyHigh`, at the top. Today they are a pale winter grey-blue and
a deeper slate blue. Change both to winter sunset colors, for example a pale
rose or amber for `sky` and a deep violet or dusk blue for `skyHigh`.

Change nothing else. The snow, stone and lantern colors in the palette stay as
they are, so the courtyard still looks like a winter yard under the new sky.

## Done when

- The sky on the midway fades from rose or amber near the horizon to violet or
  dusk blue at the top.
- Only `sky` and `skyHigh` changed in `src/midway/palette.ts`.
- `npm run check` passes.
