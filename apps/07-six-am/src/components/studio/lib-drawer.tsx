"use client";

// A library block's sound in the Studio (S5, L158: "stays editable in the Studio"): Make's preset
// and its six macros, with the word under each, as in Make. It edits the track's own copy (L199),
// so the library and other tracks don't change. The pattern stays as saved (transposed to the
// track's key on play, L197).
import { ChevronDown, X } from "lucide-react";
import { editLibLoop, isDrumLoop, isFxLoop, isMelodyLoop, type BassLoop, type DrumLoop, type FxLoop, type LibLoop, type MelodyLoop } from "@/lib/make/lib-loop";
import { FX_KNOBS, FX_KNOB_SPECS, fxPreset, clampFxMacros, fxKnobWord, fxRowOf, fxRowPresets, registerFx, type FxPresetId } from "@/lib/make/fx-synth";
import { builtPolyId, POLY_KNOBS, POLY_KNOB_SPECS, clampPolyMacros, melodyPreset, melodyPresetIds, melodyRowOf, polyKnobWord, type MelodyPresetId } from "@/lib/make/poly-synth";
import { DRUM_PRESETS, ROW_PRESETS, clampDrumMacros, drumKnobDetail, drumKnobSpec, drumKnobWord, drumSoundAbout, drumSoundName, isDrumPreset, kitRowOf, knobsOf, laneRowOf, type DrumSoundId } from "@/lib/make/drum-synth";
import { builtIdFor } from "@/lib/make/built";
import { p7Sounds, type P7Row } from "@/lib/make/kit-p7";
import { builtBassId } from "@/lib/make/built-bass";
import { MACRO_IDS, bassPreset, MAKE_PRESET_IDS, type MacroId, type MakePresetId } from "@/lib/make/presets";
import { Knob } from "@/components/ui/knob";
import { keyChords, prettyChord, revoiceMark, transposeChord } from "@/lib/make/chords-mine";
import { voiceChord } from "@/lib/make/chords-read";
import { transposeSemis } from "@/lib/make/lib-loop";
import type { Timeline } from "./use-timeline";
import s from "./sound-drawer.module.css";
import l from "./lanes.module.css";

export function LibDrawer({ t, sound, color, onClose }: { t: Timeline; sound: LibLoop; color: string; onClose: () => void }) {
  if (isFxLoop(sound)) return <FxDrawer t={t} sound={sound} color={color} onClose={onClose} />;
  if (isMelodyLoop(sound)) return <MelodyDrawer t={t} sound={sound} color={color} onClose={onClose} />;
  return isDrumLoop(sound) ? <DrumDrawer t={t} sound={sound} color={color} onClose={onClose} /> : <BassDrawer t={t} sound={sound} color={color} onClose={onClose} />;
}

/** Slice 3 (P9): an FX row's sound (the row's presets, its three knobs); the block keeps its place, its event plays on the track's root. */
function FxDrawer({ t, sound, color, onClose }: { t: Timeline; sound: FxLoop; color: string; onClose: () => void }) {
  const listening = t.previewSound?.id === sound.id;
  const change = (next: LibLoop, merge?: string) => {
    t.updateSound(next, merge);
    if (listening) t.setPreviewSound(next);
  };
  const blocks = t.doc.regions.filter((r) => r.loopId === sound.id).length;
  const row = fxRowOf(sound.preset), home = clampFxMacros(sound.preset, undefined);
  return (
    <aside className={s.drawer} style={{ ["--c" as string]: color }} aria-label={`${sound.name}, a sound from your library`}>
      <div className={s.top}>
        <button className={s.back} onClick={onClose}>← My sounds</button>
        <button className={s.close} onClick={onClose} aria-label="Close the sound drawer"><X aria-hidden /></button>
      </div>
      <div className={s.body}>
        <section className={s.pick}>
          <label className={l.presetPick}>
            <span className={l.presetLabel}>Preset</span>
            <select value={sound.preset} onChange={(e) => change(editLibLoop(sound, { preset: e.target.value as FxPresetId }))} aria-label="Preset">
              {sound.pattern.built && <optgroup label="From the song"><option value={registerFx(sound.pattern.built, sound.preset)}>{fxPreset(registerFx(sound.pattern.built, sound.preset)).name}</option></optgroup>}
              {fxRowPresets(row).map((id) => <option key={id} value={id}>{fxPreset(id).name}</option>)}
            </select>
            <ChevronDown aria-hidden />
          </label>
          <p className={s.dim}>{fxPreset(sound.preset).about}</p>
          <p className={s.dim}>{sound.name}: plays on the track&apos;s root and tempo.</p>
        </section>
        <section className={s.shape} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
          {FX_KNOBS[row].map((id) => (
            <Knob key={id} id={id as never} spec={FX_KNOB_SPECS[id]} wordOf={(v) => fxKnobWord(sound.preset, id, v)} value={sound.macros[id] ?? home[id] ?? 0.5} color={color} disabled={false} reset={home[id] ?? 0.5}
              onChange={(v) => change(editLibLoop(sound, { macros: { [id]: v } }), `lib:${sound.id}:${id}`)} size={72} />
          ))}
        </section>
        <section className={s.ai}>
          <div className={s.row}>
            <button className={s.secondary} aria-pressed={listening} onClick={() => t.setPreviewSound(listening ? null : sound)}>{listening ? "Stop" : "Listen"}</button>
          </div>
          <p className={s.dim}>Changes apply to {blocks === 1 ? "this block" : `all ${blocks} blocks of this sound`} in this track; your library keeps the original.</p>
        </section>
      </div>
    </aside>
  );
}

/** Slice 2 (P9): a melody row's sound (the row's four presets, six knobs), editable; the notes stay as saved, in the track's key. */
function MelodyDrawer({ t, sound, color, onClose }: { t: Timeline; sound: MelodyLoop; color: string; onClose: () => void }) {
  const listening = t.previewSound?.id === sound.id;
  const change = (next: LibLoop, merge?: string) => {
    t.updateSound(next, merge);
    if (listening) t.setPreviewSound(next);
  };
  const blocks = t.doc.regions.filter((r) => r.loopId === sound.id).length;
  const row = melodyRowOf(sound.preset), home = clampPolyMacros(sound.preset, undefined);
  return (
    <aside className={s.drawer} style={{ ["--c" as string]: color }} aria-label={`${sound.name}, a sound from your library`}>
      <div className={s.top}>
        <button className={s.back} onClick={onClose}>← My sounds</button>
        <button className={s.close} onClick={onClose} aria-label="Close the sound drawer"><X aria-hidden /></button>
      </div>
      <div className={s.body}>
        <section className={s.pick}>
          <label className={l.presetPick}>
            <span className={l.presetLabel}>Preset</span>
            <select value={sound.preset} onChange={(e) => change(editLibLoop(sound, { preset: e.target.value as MelodyPresetId }))} aria-label="Preset">
              {sound.pattern.built && <optgroup label="From the song"><option value={builtPolyId(row, sound.pattern.built)}>{melodyPreset(builtPolyId(row, sound.pattern.built)).name}</option></optgroup>}
              {melodyPresetIds(row).map((id) => <option key={id} value={id}>{melodyPreset(id).name}</option>)}
            </select>
            <ChevronDown aria-hidden />
          </label>
          {/* T219, T224: the chords right under the preset, compact, so they show without scrolling at 1280 × 800 */}
          {sound.pattern.chords?.length ? <ChordList t={t} sound={sound} change={change} /> : null}
          <p className={s.dim}>{melodyPreset(sound.preset).about}</p>
          <p className={s.dim}>{sound.name}: saved in {sound.key} {sound.scale} at {Math.round(sound.bpm)} BPM; plays in the track&apos;s key and tempo.</p>
        </section>
        <section className={s.shape} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
          {POLY_KNOBS.map((id) => (
            <Knob key={id} id={id as never} spec={POLY_KNOB_SPECS[id]} wordOf={(v) => polyKnobWord(sound.preset, id, v)} value={sound.macros[id] ?? home[id]} color={color} disabled={false} reset={home[id]}
              onChange={(v) => change(editLibLoop(sound, { macros: { [id]: v } }), `lib:${sound.id}:${id}`)} size={64} />
          ))}
        </section>
        <section className={s.ai}>
          <div className={s.row}>
            <button className={s.secondary} aria-pressed={listening} onClick={() => t.setPreviewSound(listening ? null : sound)}>{listening ? "Stop" : "Listen"}</button>
          </div>
          <p className={s.dim}>Changes apply to {blocks === 1 ? "this block" : `all ${blocks} blocks of this sound`} in this track; your library keeps the original.</p>
        </section>
      </div>
    </aside>
  );
}

/**
 * K9 (Phase 6): a chords sound's chord names per bar, as the track plays them (moved to its key), each a
 * picker: another name re-voices that bar's notes at the same times (the library keeps the original).
 */
function ChordList({ t, sound, change }: { t: Timeline; sound: MelodyLoop; change: (next: LibLoop, merge?: string) => void }) {
  const semis = transposeSemis(sound, { key: t.key, scale: t.scale });
  const inKey = keyChords(t.key, t.scale);
  const marks = sound.pattern.chords ?? [];
  const bar = (step: number) => `${Math.floor(step / 16) + 1}${step % 16 ? "½" : ""}`;
  // ST-1 (L264): a sound dropped in another key plays moved to it; each bar says what it plays now and what Make named it.
  const moved = semis !== 0;
  return (
    <div className={s.chordBlock} role="group" aria-label="Chords in this sound, per bar">
      <span className={s.chordHead}>Chords · {sound.pattern.bars} bar{sound.pattern.bars === 1 ? "" : "s"}{moved ? `, moved from ${sound.key} ${sound.scale} to this track's key` : ", then it repeats"}</span>
      <div className={s.chordList}>
        {marks.map((m, i) => {
          const shown = transposeChord(m.name, semis) ?? m.name, options = [...new Set([shown, ...inKey])];
          return (
            <label key={m.step} className={s.chordPick} title={m.notes ? "Your own notes; picking a name replaces them" : undefined}>
              <small>{bar(m.step)}</small>
              <select value={shown} aria-label={`Bar ${bar(m.step)} chord${moved ? `, was ${prettyChord(m.name)} in Make` : ""}`} onChange={(e) => {
                const back = transposeChord(e.target.value, -semis), pat = back ? revoiceMark(sound.pattern, i, back, voiceChord) : null;
                if (pat) change({ ...sound, pattern: pat });
              }}>
                {options.map((n) => <option key={n} value={n}>{prettyChord(n)}{m.notes && n === shown ? " (your notes)" : ""}</option>)}
              </select>
              {/* T230: Make's name on its own small line under the picker, never cut */}
              {moved && <small className={s.was}>was {prettyChord(m.name)}</small>}
            </label>
          );
        })}
      </div>
    </div>
  );
}

/** Phase 5 (P9): a drum row's sound (Make's row presets and knobs), editable like a bass; the hits stay as saved. */
function DrumDrawer({ t, sound, color, onClose }: { t: Timeline; sound: DrumLoop; color: string; onClose: () => void }) {
  const listening = t.previewSound?.id === sound.id;
  const change = (next: LibLoop, merge?: string) => {
    t.updateSound(next, merge);
    if (listening) t.setPreviewSound(next);
  };
  const blocks = t.doc.regions.filter((r) => r.loopId === sound.id).length;
  // Phase 7: a drum sound switches among its row's sampled starting sounds and, on the three old rows, the synth presets.
  const lane = laneRowOf(sound.preset), home = clampDrumMacros(sound.preset, undefined);
  const kitRow: P7Row = isDrumPreset(sound.preset) ? ({ kick: "kick", clap: "clap", hats: "hat", perc: "perc" } as const)[lane] : kitRowOf(sound.preset);
  // The recipe stays with the block, so the built sound can always be picked again.
  const builtId = sound.pattern.built ? builtIdFor(kitRow, sound.pattern.built) : null;
  const synth = lane === "perc" ? [] : ROW_PRESETS[lane];
  return (
    <aside className={s.drawer} style={{ ["--c" as string]: color }} aria-label={`${sound.name}, a sound from your library`}>
      <div className={s.top}>
        <button className={s.back} onClick={onClose}>← My sounds</button>
        <button className={s.close} onClick={onClose} aria-label="Close the sound drawer"><X aria-hidden /></button>
      </div>
      <div className={s.body}>
        <section className={s.pick}>
          <label className={l.presetPick}>
            <span className={l.presetLabel}>Preset</span>
            <select value={sound.preset} onChange={(e) => change(editLibLoop(sound, { preset: e.target.value as DrumSoundId }))} aria-label="Preset">
              {builtId && <optgroup label="From the song"><option value={builtId}>{drumSoundName(builtId)}</option></optgroup>}
              <optgroup label="Starting sounds">{p7Sounds(kitRow).map((x) => <option key={x.id} value={x.id}>{x.name} · {x.feel}</option>)}</optgroup>
              {synth.length > 0 && <optgroup label="Synth">{synth.map((id) => <option key={id} value={id}>{DRUM_PRESETS[id].name}</option>)}</optgroup>}
            </select>
            <ChevronDown aria-hidden />
          </label>
          <p className={s.dim}>{drumSoundAbout(sound.preset)}</p>
          <p className={s.dim}>{sound.name}: saved at {Math.round(sound.bpm)} BPM; plays at the track&apos;s tempo, with its swing.</p>
        </section>
        <section className={s.shape} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
          {knobsOf(sound.preset).map((id) => (
            <Knob key={id} id={id} spec={drumKnobSpec(sound.preset, id)} wordOf={(v) => drumKnobWord(sound.preset, id, v, sound.bpm).split(" · ")[0]} detailOf={(v) => drumKnobDetail(sound.preset, id, v)} value={sound.macros[id] ?? 0} color={color} disabled={false} reset={home[id] ?? 0}
              onChange={(v) => change(editLibLoop(sound, { macros: { [id]: v } }), `lib:${sound.id}:${id}`)} size={72} />
          ))}
        </section>
        <section className={s.ai}>
          <div className={s.row}>
            <button className={s.secondary} aria-pressed={listening} onClick={() => t.setPreviewSound(listening ? null : sound)}>{listening ? "Stop" : "Listen"}</button>
          </div>
          <p className={s.dim}>Changes apply to {blocks === 1 ? "this block" : `all ${blocks} blocks of this sound`} in this track; your library keeps the original.</p>
        </section>
      </div>
    </aside>
  );
}

function BassDrawer({ t, sound, color, onClose }: { t: Timeline; sound: BassLoop; color: string; onClose: () => void }) {
  const listening = t.previewSound?.id === sound.id;
  const change = (next: LibLoop, merge?: string) => {
    t.updateSound(next, merge);
    if (listening) t.setPreviewSound(next);
  };
  const blocks = t.doc.regions.filter((r) => r.loopId === sound.id).length;
  return (
    <aside className={s.drawer} style={{ ["--c" as string]: color }} aria-label={`${sound.name}, a sound from your library`}>
      <div className={s.top}>
        {/* T115: the way back to the crate is a word, not only the ×; Esc does the same (studio.tsx). */}
        <button className={s.back} onClick={onClose}>← My sounds</button>
        <button className={s.close} onClick={onClose} aria-label="Close the sound drawer"><X aria-hidden /></button>
      </div>
      <div className={s.body}>
        <section className={s.pick}>
          {/* T110: one picker labelled with the current preset (four tabs wrapped in 300 px); what it is, under it. */}
          <label className={l.presetPick}>
            <span className={l.presetLabel}>Preset</span>
            <select value={sound.preset} onChange={(e) => change(editLibLoop(sound, { preset: e.target.value as MakePresetId }))} aria-label="Preset">
              {sound.pattern.built && <optgroup label="From the song"><option value={builtBassId(sound.pattern.built)}>{bassPreset(builtBassId(sound.pattern.built)).name}</option></optgroup>}
              {MAKE_PRESET_IDS.map((id) => <option key={id} value={id}>{bassPreset(id).name}</option>)}
            </select>
            <ChevronDown aria-hidden />
          </label>
          <p className={s.dim}>{bassPreset(sound.preset).about}</p>
          <p className={s.dim}>{sound.name}: saved in {sound.key} {sound.scale} at {Math.round(sound.bpm)} BPM; plays in the track&apos;s key and tempo.</p>
        </section>
        {/* T110: the Make room's own knobs (components/ui/knob), so a sound turns the same in both places. */}
        <section className={s.shape} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
          {MACRO_IDS.map((id: MacroId) => (
            <Knob key={id} id={id} value={sound.macros[id]} color={color} disabled={false} reset={bassPreset(sound.preset).macros[id]}
              onChange={(v) => change(editLibLoop(sound, { macros: { [id]: v } }), `lib:${sound.id}:${id}`)} size={72} />
          ))}
        </section>
        <section className={s.ai}>
          <div className={s.row}>
            <button className={s.secondary} aria-pressed={listening} onClick={() => t.setPreviewSound(listening ? null : sound)}>{listening ? "Stop" : "Listen"}</button>
          </div>
          <p className={s.dim}>Changes apply to {blocks === 1 ? "this block" : `all ${blocks} blocks of this sound`} in this track; your library keeps the original.</p>
        </section>
      </div>
    </aside>
  );
}
