# Square-1: what CubeSync needs

The web app has a `square1` event. CubeSync accepts it since `v1.0.2`, deployed on 2026-12-26. Older versions reject it with `event is not supported`. Android has no Square-1 mode yet.

## Contract

- Event value: `square1`, lowercase, for both sessions and solves. The web app displays it as "Square-1".
- Scrambles are WCA notation, about 100–130 characters: `(-2, 3) / (5, 2) / (-3, 0) /`. They may end in `/`. They fit the existing 4096-byte limit.
- `openapi/cubesync.yaml` in this repository already lists `square1`.

## Changes made in cubesync

1. `src/sync/mutations.ts`: add `"square1"` to `EVENTS`. Sessions and solves share this list.
2. `api/openapi.yaml`: add `square1` to the `Event` enum.
3. `npm run generate`, and commit `src/openapi.gen.ts`. CI fails when it is stale.
4. `test/sync.test.ts`: cover an accepted `square1` session and solve. `7x7` is still the unknown event there.
5. `docs/sync-protocol.md`: the event table maps Android modes. Add a `square1` row when Android has the mode.

No migration is needed: the `event` columns are plain `TEXT` without a `CHECK`. `/v1/stats?event=square1` needs no change either, because it filters by whatever value it is given.

## Android

`Maciek-Hetman/CubeTimer` still needs a Square-1 mode. Until then `CubeTypeConverters.toMode` shows unknown events as 3x3, so synced Square-1 solves appear among a user's 3x3 times. The app keeps their stored event, so no data is lost.
