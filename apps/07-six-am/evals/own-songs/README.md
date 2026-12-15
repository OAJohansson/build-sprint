# Songs you own: graders' sandbox (Phase 8 slice 3, T270)

The sandbox keeps its songs apart from the owner's: OPFS folder `own-sandbox/` and list key
`07-six-am:own-sandbox:songs` (ids `own:sb:<16 hex>`), against `own/` and `07-six-am:own:songs`
for the real ones. Nothing in it is uploaded; the test files come from the developer's disk.

## Test files (outside the repo)

`~/sixam-spike/own-test/make.py` builds them from the scratch multitrack loops in
`~/sixam-spike/data` (Cambridge-MT), with what is on the machine (the spike's Python venv and
`afconvert`):

    ~/sixam-spike/.venv/bin/python -I ~/sixam-spike/own-test/make.py

- `Night Drive (6 min test).wav`: 5:58, 118 BPM, 16-bit WAV (E9)
- `Sunday Riesling (test).mp3`: 2:34, 125 BPM, MP3
- `Chardonnay Sketch (test).aiff`: 1:32, 125 BPM, 16-bit AIFF (read by the app's own AIFF reader)

## Run

    cd apps/07-six-am && npx next dev -p 3027     # no .env.local: in-memory server store
    # or a production build: SIXAM_LOCAL_FILES=1 pnpm build && SIXAM_LOCAL_FILES=1 npx next start -p 3017

Open `http://localhost:3027/dev/own` (404 on Vercel). One click per test file, or from a script:

    await __sixamOwnSandbox.addTest("Night Drive (6 min test).wav")

A kept song opens in the real Lab at `/map?id=own:sb:<id>` (click its row; no access code needed).
Rebuild (`/?rebuild=own:sb:<id>`) needs the sandbox access code (`test-code` on a server without
`ACCESS_CODE` / Supabase keys), never the owner's.

## Hooks

- `__sixamOwn` (on All tracks and `/dev/own`): `songs()` (the list: state, bytes, row numbers),
  `job()` (stage, progress 0–1, time left, ms per finished stage, whether it is giving way to a
  live Lab), `queued()`, `files(id)` (every OPFS file of a song and its bytes), `stored()` (per song
  list bytes vs OPFS bytes, total, `navigator.storage.estimate()`), `add(file)`, `cancel(id?)`,
  `splitAgain(id)`, `remove(id)` (at once, no Undo).
- `__sixamOwnOpen` (in the Lab of an owned song): `{ id, ms, sincePageStartMs, modelRuns }`.
- `__sixamModelRuns`: `{ separate, drumSplit, ears }` model calls in this page (absent = none).
- The Lab's usual `__sixamLab` hooks (state, probe, drumSplit, drumLevels, aids…) work unchanged.

## What is stored where

| What | Where | Leaves the browser? |
| --- | --- | --- |
| The owner's copy of the file (`source.<ext>`) | OPFS `<ns>/<id>/` | never |
| The parts: bass, other, vocals, kick, claps, hats, rest (`*.pcm`, 16-bit stereo 44.1 kHz) | OPFS `<ns>/<id>/` | never |
| Analysis, map, drum method, per-bar levels (`song.json`, numbers) | OPFS `<ns>/<id>/` | never |
| The list (name, size, tempo, key, styles) | localStorage `07-six-am:<ns>:songs` | never |
| A rebuild of the song (sections, the song's id, title) | the Studio's tracks (server), as any rebuild | yes, numbers only |
| Mentor questions in its Lab | the Mentor (server), as for any song | yes, numbers only |
