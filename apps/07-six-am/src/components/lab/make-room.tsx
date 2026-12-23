"use client";

// The Lab, Make mode (S3 Make + S4 Save, B7–B10; design lab-handoff.md §Make, final-make*.png;
// L157, L158, L161, L172–L175, T85, T87, T98). The focus part loops from memory; "Mine" is Six AM's
// own synth (a preset and six knobs) playing the part's estimated notes over the loop, in sync and
// at the same loudness, and A/B switches between them. The part is read off the main thread (a
// worker gets a copy and zeroes it, keeping only numbers); "Suggest settings" (local patch matching)
// places gold ticks and never turns a knob; "Save to library" keeps the preset, knob values and note
// pattern, never audio (L143). The state lives in useMake, held by the Lab, so the Listen/Make
// switch keeps it (T87).
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { HATS_ROW, KICK_ROW, bandActivity, blocksFromActivity, laneBlocks } from "@/lib/lab/activity";
import type { PartName } from "@/lib/lab/live";
import type { LabTransport, LoopState } from "@/lib/lab/transport";
import { msToBar } from "@/lib/lab/timing";
import { clockMs, type LabPart, type LabSection } from "@/lib/lab/view";
import { suggestLine, movesTo, ticksMoved } from "@/lib/make/coach";
import type { PartReading } from "@/lib/make/from-part";
import type { MakeNote } from "@/lib/make/render";
import { gainToLevel } from "@/lib/make/level";
import { notesForLoop } from "@/lib/make/pattern";
import { gateNotes } from "@/lib/make/gate";
import { MakeClient } from "@/lib/make/make-client";
import { bassRecipe, builtBassId, registerBuiltBass, type BuiltBass } from "@/lib/make/built-bass";
import { loopScore } from "@/lib/make/heard";
import { isBassSound, saveAction, soundId, suggestName, suggestTags, type BassSound } from "@/lib/make/library";
import { BASS_FAMILIES, MACRO_IDS, MAKE_PRESETS, bassPreset, MAKE_PRESET_IDS, isBuiltBass, type BuiltBassId, type MacroId, type Macros, type MakePresetId } from "@/lib/make/presets";
import { hasKitSample } from "@/lib/make/kit-samples";
import { bassSampleIds, loadSamples, previewBass } from "@/lib/make/kit-load";
import { BLabel, InHead } from "./ab-slot";
import { AllMiddle, AllSaveBar, type AllModel } from "./make-all";
import type { LayerOut } from "@/lib/make/all";
import { Tip } from "./lanes";
import { ShelfGroups } from "./shelf-groups";
import { ApiError, mentorApi } from "@/lib/mentor/client";
import { noteName, partNoun, type LabMake } from "@/lib/mentor/lab";
import type { Scale } from "@/lib/synths/theory";
import { Composer, Turn, useEdgeFades, type ThreadTurn } from "./mentor-thread";
import { Knob } from "@/components/ui/knob";
import { DrumsMiddle, DrumsSaveBar, useShort, type DrumsModel } from "./make-drums";
import { MelodyCheck, MelodyMiddle, MelodySaveBar, type AViewProps, type MelodyModel } from "./make-melody";
import { prettyChord } from "@/lib/make/chords-mine";
import { MELODY_ON } from "@/lib/make/melody-reader";
import { FxCheck, FxMiddle, FxSaveBar, type FxModel } from "./make-fx";
import s from "./lab.module.css";

/** Phase 5 (P1, L218): what Make makes. Vocals stay "not yet" (L217). */
export type Family = "all" | "bass" | "drums" | "melody" | "fx" | "vocals";
const FAMILIES: { id: Exclude<Family, "vocals">; name: string; color: string }[] = [
  { id: "all", name: "All", color: "#ece4d6" }, { id: "bass", name: "Bass", color: "#ef5b37" }, { id: "drums", name: "Drums", color: "#f2b134" },
  { id: "melody", name: "Melody", color: "#23b3a5" }, { id: "fx", name: "FX", color: "#cdbfa8" },
];

/** The bass Six AM built from this loop, how the original sounds (to score Mine), and the usual sounds nearest to it. */
type BuiltHere = { loopKey: string; id: BuiltBassId | null; b: BuiltBass | null; heard: Float32Array[]; distance: number | null; library: { id: MakePresetId; macros: Macros; distance: number }[] };
/** The usual sounds a built bass is measured beside: a few that came nearest on the test songs. */
const COMPARE: MakePresetId[] = ["round-sub", "fm-glass", "organ-house"];

type Reading = { loopKey: string; r: PartReading; levelDb: number; lufs: number; active: boolean[]; samples: number; rate: number };
type ReadState = "idle" | "reading" | "ready" | "nonotes" | "error";
/** A loop Stable Audio made from the owner's words (L157), playing as Mine instead of the synth. */
type WordsLoop = { text: string };

const loopKeyOf = (l: LoopState | null) => (l?.state === "memory" ? `${Math.round(l.startMs)}-${Math.round(l.endMs)}` : null);

export type MakeOpts = {
  tr: RefObject<LabTransport | null>;
  active: boolean;
  /** Read, build and render this layer for the "All" view while another one plays (make-all.tsx). */ prepare?: boolean;
  focus: PartName;
  loop: LoopState | null;
  bpm: number;
  keyName: string;
  scale: string;
  code: string;
  title: string;
  url: string;
};

/** Everything Make keeps while you switch to Listen and back (T87). */
export function useMake(o: MakeOpts) {
  const client = useRef<MakeClient | null>(null);
  const { tr } = o;
  const [preset, setPresetS] = useState<MakePresetId>("round-sub");
  const [macros, setMacros] = useState<Macros>(MAKE_PRESETS["round-sub"].macros);
  const [ticksS, setTicks] = useState<Macros | null>(null);
  const presetRef = useRef(preset);
  useEffect(() => { presetRef.current = preset; }, [preset]);
  const [ab, setAb] = useState<"a" | "b">("a");
  // The original's drums under both A and B (L213): judge the bass beside the kick, as producers do.
  const [drums, setDrums] = useState(true);
  const [readingS, setReading] = useState<Reading | null>(null);
  const [builtS, setBuilt] = useState<BuiltHere | null>(null);
  const [buildingFor, setBuildingFor] = useState<string | null>(null);
  const run = o.active || !!o.prepare, [out, setOut] = useState<LayerOut | null>(null), activeRef = useRef(o.active);
  useEffect(() => { activeRef.current = o.active; }, [o.active]);
  const [distance, setDistance] = useState<{ key: string; d: number | null } | null>(null);
  // The last sound Six AM put here itself: only that one is replaced by a newly built one.
  const auto = useRef<string>(soundId("round-sub", MAKE_PRESETS["round-sub"].macros));
  const macrosRef = useRef(macros);
  useEffect(() => { macrosRef.current = macros; }, [macros]);
  // What was read for which loop: a state belongs to one loop (a new loop starts over).
  const [read, setRead] = useState<{ loopKey: string; state: ReadState; error?: string } | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [mineKeyS, setMineKey] = useState<string | null>(null); // what Mine plays now (loop|sound)
  const [wordsS, setWords] = useState<WordsLoop & { loopKey: string } | null>(null);
  const [wordsState, setWordsState] = useState<{ busy: boolean; error: string | null }>({ busy: false, error: null });
  const [name, setName] = useState<string | null>(null); // null = the suggested name
  // The last sound saved or loaded here (S5-1): a rename of it is a PATCH, not a second sound.
  const [last, setLast] = useState<{ id: string; sound: string; name: string } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<{ state: "idle" | "saving" | "error"; text?: string }>({ state: "idle" });
  // S5-2: this track's sounds in the library, for one quiet line in Make.
  const [sounds, setSounds] = useState<BassSound[]>([]);
  // S3-2: which knob values the ticks were worked out from, and what the last run moved.
  const [ticksFor, setTicksFor] = useState<string | null>(null);
  const [moved, setMoved] = useState<string | null>(null);
  const renderMs = useRef<number | null>(null);
  // Phase 7: bumped when a sampled bass's recordings arrive; the shelf's state; the last tap (W12, dev hook).
  const [samplesV, setSamplesV] = useState(0);
  const [shelf, setShelf] = useState(false); // fidelity round: folded, as in Drums
  const [tap, setTap] = useState<{ id: MakePresetId; at: number; heardMs: number | null } | null>(null);
  const wordsBuf = useRef<{ left: Float32Array; right: Float32Array; rate: number } | null>(null);
  const isBass = o.focus === "bass";
  const loopKey = loopKeyOf(o.loop);
  const scale: Scale | null = o.scale === "major" || o.scale === "minor" ? o.scale : null;
  // Everything below belongs to the loop in memory now; the transport drops Mine with its loop.
  const reading = readingS && readingS.loopKey === loopKey ? readingS : null;
  const builtHere = builtS && builtS.loopKey === loopKey ? builtS : null;
  const readState: ReadState = read && read.loopKey === loopKey ? read.state : "idle";
  const readError = read?.error ?? null;
  const mineKey = mineKeyS && loopKey && mineKeyS.startsWith(`${loopKey}|`) ? mineKeyS : null;
  const words = wordsS && wordsS.loopKey === loopKey ? wordsS : null;
  const ticks = reading ? ticksS : null;

  useEffect(() => () => { client.current?.stop(); client.current = null; }, []);
  const cl = () => (client.current ??= new MakeClient());

  const suggest = useCallback(async (r: Reading, p: MakePresetId, start?: Macros, before?: Macros | null) => {
    setSuggesting(true);
    const t0 = performance.now();
    try {
      // Phase 7: a sampled bass's recordings load first and go to the search worker once.
      await loadSamples(bassSampleIds(p));
      const res = await cl().suggest({ reading: r.r, preset: p, bpm: o.bpm, start }, bassSampleIds(p));
      console.info(`[make] suggest ${p}: ${res.suggestion.renders} renders in ${res.ms} ms (${Math.round(performance.now() - t0)} ms round trip), distance ${res.suggestion.distance.toFixed(2)} (preset ${res.suggestion.presetDistance.toFixed(2)})`);
      setTicks(res.suggestion.macros);
      setTicksFor(soundId(p, start ?? bassPreset(p).macros));
      setMoved(before === undefined ? null : ticksMoved(before, res.suggestion.macros));
    } catch (e) {
      console.warn("[make] suggest failed", e);
    } finally {
      setSuggesting(false);
    }
  }, [o.bpm]);

  /** 22 Dec: builds the bass from the loop (numbers only come back) and puts it in, or the nearest usual sound when that's closer. */
  const build = useCallback(async (r: Reading) => {
    const held = tr.current?.loopPart(1);
    if (!held) return;
    setBuildingFor(r.loopKey);
    try {
      const res = await cl().bassBuild({ left: held.left.slice(), right: held.right.slice(), rate: held.rate, bpm: o.bpm, reading: r.r, active: r.active, compare: COMPARE });
      const id = res.built ? builtBassId(res.built) : null, near = res.library[0];
      console.info(`[make] bass built in ${res.ms} ms: distance ${res.distance ?? "none"}; nearest usual sound ${near?.id} ${near?.distance}`);
      if (id && res.built) registerBuiltBass(id, res.built, false);
      setBuilt({ loopKey: r.loopKey, id, b: res.built, heard: res.heard, distance: res.distance, library: res.library });
      if (soundId(presetRef.current, macrosRef.current) !== auto.current) return; // the owner has chosen a sound: leave it
      const best = id && (res.distance ?? Infinity) <= (near?.distance ?? Infinity) ? { id, macros: bassPreset(id).macros } : near;
      if (!best) return;
      auto.current = soundId(best.id, best.macros);
      setPresetS(best.id);
      setMacros(best.macros);
      setTicks(null);
    } catch (e) {
      console.warn("[make] building the bass failed", e);
    } finally {
      setBuildingFor(null);
    }
  }, [o.bpm, tr]);

  // Read the looped part once it's in memory (bass only): a copy goes to the worker, which zeroes it.
  const readFor = read?.loopKey ?? null;
  const startRead = useCallback((loopKey: string) => {
    const held = tr.current?.loopPart(1);
    if (!held) return;
    if (!o.keyName || !scale) { setRead({ loopKey, state: "error", error: "This track has no key yet, so Make can't place the notes." }); return; }
    setRead({ loopKey, state: "reading" });
    setTicks(null);
    const left = held.left.slice(), right = held.right.slice();
    const samples = left.length, rate = held.rate;
    cl().read({ left, right, rate, bpm: o.bpm, key: o.keyName, scale }).then((res) => {
      console.info(`[make] read in ${res.ms} ms: ${res.reading ? `${res.reading.pattern.bars}-bar pattern, ${res.reading.pattern.notes.length} notes, confidence ${res.reading.pattern.confidence}, offset ${res.reading.pattern.offsetMs} ms` : "no notes"}`);
      if (!res.reading) { setRead({ loopKey, state: "nonotes" }); return; }
      const r: Reading = { loopKey, r: res.reading, levelDb: res.levelDb, lufs: res.lufs, active: res.active, samples, rate };
      setReading(r);
      setRead({ loopKey, state: "ready" });
      void build(r);
    }, (e) => setRead({ loopKey, state: "error", error: `Make couldn't read the bass: ${e instanceof Error ? e.message : String(e)}` }));
  }, [o.keyName, scale, o.bpm, tr, build]);
  useEffect(() => {
    if (!(o.prepare || (o.active && isBass)) || !loopKey || readFor === loopKey) return;
    const t = setTimeout(() => startRead(loopKey), 0);
    return () => clearTimeout(t);
  }, [o.active, o.prepare, isBass, loopKey, readFor, startRead]);

  // Mine: re-render on every knob or preset change (debounced), and swap it in, in sync.
  useEffect(() => {
    if (!run || !reading || words) return;
    void samplesV;
    const key = `${reading.loopKey}|${preset}|${MACRO_IDS.map((id) => macros[id].toFixed(3)).join(",")}`;
    // Phase 5: Mine is one buffer for every family; render again when another family took it meanwhile.
    if (key === mineKey && (o.active ? tr.current?.mineOwner === "bass" : out?.key === key)) return;
    // Phase 7: a sampled bass renders once its recordings are in (the first pick loads them).
    const need = isBuiltBass(preset) ? [] : bassSampleIds(preset).filter((id) => !hasKitSample(id));
    if (need.length) { void loadSamples(need).then(() => setSamplesV((v) => v + 1)); return; }
    const t = setTimeout(() => {
      const t0 = performance.now();
      cl().render({ reading: reading.r, active: reading.active, preset, macros, bpm: o.bpm, rate: reading.rate, levelDb: reading.levelDb, lufs: reading.lufs, samples: reading.samples, built: isBuiltBass(preset) ? bassRecipe(preset) : null, heard: builtHere?.heard ?? null }, bassSampleIds(preset)).then(({ res, stale }) => {
        if (stale || loopKeyOf(tr.current?.state.loop ?? null) !== reading.loopKey) return;
        renderMs.current = Math.round(performance.now() - t0);
        setFailed(null);
        setOut({ key, loopKey: reading.loopKey, left: res.left, right: res.right, rate: res.rate });
        if (activeRef.current) tr.current?.setMine(res);
        setMineKey(key);
        setDistance({ key, d: res.distance });
        setTap((x) => (x && x.id === preset && x.heardMs === null ? { ...x, heardMs: Math.round(performance.now() - x.at) } : x));
      }, (e) => { console.warn("[make] render failed", e); setFailed(key); });
    }, 60);
    return () => clearTimeout(t);
  }, [run, o.active, out?.key, reading, preset, macros, words, mineKey, o.bpm, tr, samplesV, builtHere]);

  const setPreset = useCallback((p: MakePresetId) => {
    setWords(null);
    setPresetS(p);
    setMacros(bassPreset(p).macros);
    setTicks(null);
    setMoved(null);
    if (reading && !isBuiltBass(p)) void suggest(reading, p);
  }, [reading, suggest]);

  // S5-2: the sounds already made from this track (numbers only), and loading one back.
  useEffect(() => {
    if (!o.code || !o.url) return;
    let live = true;
    mentorApi(o.code).sounds({ source: o.url, part: "bass" }).then((xs) => { if (live) setSounds(xs.filter(isBassSound)); }, () => { /* the line just stays away */ });
    return () => { live = false; };
  }, [o.code, o.url]);
  const loadSound = (x: BassSound) => {
    setWords(null);
    if (isBuiltBass(x.preset) && x.pattern.built) registerBuiltBass(x.preset, x.pattern.built, false);
    setPresetS(x.preset);
    setMacros(x.macros);
    setName(x.name);
    setLast({ id: x.id, sound: `${soundId(x.preset, x.macros)}|${loopKey}`, name: x.name });
    setTicks(null);
    setMoved(null);
    if (reading && !isBuiltBass(x.preset)) void suggest(reading, x.preset);
  };
  /** Phase 7: a tap on the bass shelf: plays it in the loop (B · Mine) when the loop plays, else one note on its own. */
  const pick = (p: MakePresetId, playing: boolean) => {
    setTap({ id: p, at: performance.now(), heardMs: null });
    if (words || p !== preset) setPreset(p);
    if (playing && reading) setAb("b");
    else { if (isBuiltBass(p) && bassRecipe(p)) registerBuiltBass(p, bassRecipe(p)!); void previewBass(p).then(() => setTap((x) => (x && x.id === p && x.heardMs === null ? { ...x, heardMs: Math.round(performance.now() - x.at) } : x))); }
  };
  const setMacro = useCallback((id: MacroId, v: number) => setMacros((m) => (m[id] === v ? m : { ...m, [id]: v })), []);

  // "Describe a bass in words…": Stable Audio, from the words and the track's tempo and key only.
  const fromWords = async (text: string) => {
    if (!reading || !scale) return;
    setWordsState({ busy: true, error: null });
    try {
      const res = await fetch("/api/loops/generate", {
        method: "POST",
        headers: { "content-type": "application/json", "x-access-code": o.code },
        body: JSON.stringify({ analysis: { bpm: o.bpm, key: o.keyName, scale }, bars: 4, words: text, tz: new Date().getTimezoneOffset() }),
      }).catch(() => null);
      if (!res) throw new Error("No connection. Check your internet and try again.");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(res.status === 429 ? (data.error ?? "That's today's limit for AI loops.") : res.status === 503 ? "AI loops aren't set up on this server yet." : (data.error ?? "The AI loop service failed. Try again in a minute."));
      const bytes = Uint8Array.from(atob(data.audio.base64), (c) => c.charCodeAt(0)).buffer;
      const buf = await new OfflineAudioContext(2, 1, reading.rate).decodeAudioData(bytes);
      const left = buf.getChannelData(0).slice(), right = (buf.numberOfChannels > 1 ? buf.getChannelData(1) : buf.getChannelData(0)).slice();
      const g = gainToLevel(reading.levelDb, { left, right, rate: buf.sampleRate });
      for (let i = 0; i < left.length; i++) { left[i] *= g.gain; right[i] *= g.gain; }
      console.info(`[make] words loop: ${buf.duration.toFixed(2)} s, ${g.db} dB to match, est. $${data.costUsd}`);
      wordsBuf.current = { left, right, rate: buf.sampleRate };
      tr.current?.setMine(wordsBuf.current);
      setWords({ text, loopKey: reading.loopKey });
      setMineKey(`${reading.loopKey}|words|${text}`);
      setWordsState({ busy: false, error: null });
    } catch (e) {
      setWordsState({ busy: false, error: e instanceof Error ? e.message : String(e) });
    }
  };

  // Phase 5: back from the drums with a words loop on, put it back in Mine (the drums took the buffer).
  useEffect(() => { if (o.active && words && wordsBuf.current && tr.current && (tr.current.mineOwner ?? "bass") !== "bass") tr.current.setMine(wordsBuf.current); }, [o.active, words, tr]);

  const suggested = suggestName("bass", preset, macros, o.title);
  const tags = useMemo(() => (scale && o.keyName ? suggestTags("bass", preset, o.keyName, scale, o.bpm, o.title) : []), [scale, preset, o.keyName, o.bpm, o.title]);
  // S5-1: Save posts a new sound, renames the one saved here (PATCH), or rests when it's saved.
  const sound = soundId(preset, macros);
  /** What is saved is the sound with this loop's notes: another loop's bass line is another part. */
  const saveId = `${sound}|${loopKey}`;
  // A new sound after a save starts from the suggested name again, not the saved one's.
  const nameField = name === null || (last && last.sound !== saveId && name === last.name) ? suggested : name;
  const nameNow = nameField.trim() || suggested;
  const action = saveAction({ sound: saveId, name: nameNow }, last);
  const savedAs = last && last.sound === saveId ? last.name : null;
  /** U12-1: notes are saved in a key; without one Save rests and says why (never a silent no-op). */
  const keyOk = !!scale && !!o.keyName;
  const save = async () => {
    if (!reading || !scale || words) return null;
    if (action.kind === "none") return sounds.find((x) => x.id === last?.id) ?? null;
    setSaveState({ state: "saving" });
    try {
      const api = mentorApi(o.code);
      const snd = action.kind === "patch"
        ? await api.patchSound(action.id, { name: nameNow })
        : await api.addSound({
          name: nameNow, part: "bass", preset, macros,
          pattern: { bars: reading.r.pattern.bars, notes: reading.r.pattern.notes, ...(isBuiltBass(preset) && bassRecipe(preset) ? { built: bassRecipe(preset)! } : {}) },
          key: o.keyName, scale, bpm: o.bpm, source: { title: o.title, url: o.url }, tags,
        });
      setLast({ id: snd.id, sound: saveId, name: snd.name });
      setName(snd.name);
      if (isBassSound(snd)) setSounds((xs) => [snd, ...xs.filter((x) => x.id !== snd.id)]);
      setSaveState({ state: "idle" });
      return snd;
    } catch (e) {
      setSaveState({ state: "error", text: e instanceof ApiError ? e.message : "Couldn't save. Try again." });
      return null;
    }
  };
  const saved = { state: saveState.state, text: saveState.text, savedAs, action: action.kind };
  // The loop's notes as read, repeated over the loop (S3-5): drawn in the strip's bass row.
  // …only in the bars the original plays in, as Mine plays them (S3-N2).
  const loopNotes = useMemo(() => (reading ? gateNotes(notesForLoop(reading.r.pattern, reading.r.loopSteps).map((n, i, all) => ({ ...n, dur: Math.min(n.dur, reading.r.pattern.notes.find((x) => x.step === n.step % (reading.r.pattern.bars * 16))?.dur ?? n.dur, (all[i + 1]?.step ?? reading.r.loopSteps) - n.step) })), reading.active) : null), [reading]);

  return {
    out: out && out.loopKey === loopKey && !words ? out : null,
    /** Mine couldn't be made, so nothing should wait for it. */
    failed: !!failed && !!loopKey && failed.startsWith(`${loopKey}|`),
    keyOk, isBass, built: builtHere, building: !!buildingFor && buildingFor === loopKey, score: distance && distance.key === mineKey && distance.d !== null ? loopScore(distance.d) : null, preset, setPreset, pick, shelf, setShelf, macros, setMacro, ticks, ab, setAb, drums, setDrums, reading, readState, readError, suggesting,
    suggestAgain: () => { if (reading) void suggest(reading, preset, macros, ticks); },
    /** The ticks were worked out from exactly these knobs: nothing new to suggest (S3-2). */
    suggestedNow: !!ticks && ticksFor === sound, moved,
    sounds, loadSound, loopNotes, loopSteps: reading?.r.loopSteps ?? null,
    mineReady: mineKey !== null, words, wordsState, fromWords, clearWords: () => { setWords(null); setMineKey(null); },
    name: nameField, setName, tags, save, saved,
    /** What the Lab Mentor gets with a question asked in Make. */
    labMake: (isBass && !words ? { preset, macros, ticks } : null) as LabMake | null,
    debug: () => ({ built: builtHere && { id: builtHere.id, distance: builtHere.distance, library: builtHere.library.map((x) => [x.id, x.distance]) }, distance: distance?.d ?? null, preset, name: bassPreset(preset).name, family: bassPreset(preset).family, feel: bassPreset(preset).feel, loaded: bassSampleIds(preset).every(hasKitSample), tap, macros, ticks, ab, readState, mineKey, renderMs: renderMs.current, active: reading?.active ?? null, sounds: sounds.map((x) => x.name), words: words?.text ?? null, pattern: reading?.r.pattern ?? null, levelDb: reading?.levelDb ?? null, features: reading?.r.features ?? null, saved }),
  };
}
export type MakeModel = ReturnType<typeof useMake>;

type RoomProps = {
  /** OR8-2: the whole song over Make, with the looped part lit; a click loops another section. */
  song: { sections: LabSection[]; bars: number; onLoop: (x: LabSection) => void };
  /** Slice 2 (H4): what A plays on Melody / FX. */
  view: AViewProps;
  m: MakeModel;
  drums: DrumsModel;
  melody: MelodyModel;
  fx: FxModel;
  all: AllModel;
  family: Family;
  onFamily: (f: Exclude<Family, "vocals">) => void;
  part: LabPart;
  loop: LoopState | null;
  section: LabSection | null;
  bpm: number;
  originSec: number;
  chords: (string | null)[];
  /** Every heard row (the four parts, then the drums' kick and hats bands). */
  levels: (number | null)[][] | null;
  heardMs: () => number;
  status: string;
  ready: boolean;
  playing: boolean;
  bar: number;
  turns: ThreadTurn[];
  onAsk: (q: string, bar: number) => void;
  onRetry: (id: string) => void;
  onSeek: (bar: number) => void;
  /** R5: play from a spot of the loop (track ms), from a click on a bar ruler. */
  onJump: (ms: number) => void;
  onLoopHere: () => void;
  /** S3-4: from Drums, Other or Vocals in Make, focus the bass. */
  onBass: () => void;
  busy: boolean;
  note: string | null;
};

export function MakeRoom(p: RoomProps) {
  const { m, part, loop, family } = p;
  const name = part.name.toLowerCase();
  const from = loop ? Math.round(msToBar(loop.startMs, p.bpm, p.originSec)) : null;
  const to = loop ? Math.round(msToBar(loop.endMs, p.bpm, p.originSec)) : null;
  const where = p.section ? `${p.section.label}${from !== null && to !== null && (from !== p.section.from || to !== p.section.to) ? `, bars ${from}–${to - 1}` : ""}` : null;
  // The countdown is said once, where the knobs wait (Fold, round 3): the caption just says "filling the loop".
  // Slice 2: the "other" part is what Make calls the melody (fold-melody: "Melody alone, Drop 1, …").
  const partName = family === "all" ? "Every layer" : family === "melody" ? "Melody" : part.name;
  // FX are timed to the section, not heard alone (fold-fx: "Timed to Drop 1, 3:06–3:21, looping").
  const lead = family === "fx" ? "Timed to" : `${partName} alone,`;
  const caption = loop
    ? `${lead} ${[where, `${clockMs(loop.startMs)}–${clockMs(loop.endMs)}`].filter(Boolean).join(", ")}, ${loop.state === "memory" ? "looping" : p.playing || loop.auto ? "filling the loop" : "the loop fills when you press Play"}`
    : family === "fx" ? "Timed to the section" : `${partName} alone`;
  const later = family === "vocals" || (family === "melody" && !MELODY_ON); // L247: Melody comes next phase
  // L290 (polish round): in Drums the Mentor rail folds to an "Ask the Mentor" button so the steps get
  // its width, shelf open or not; one tap opens it, and it folds again when you come back to Drums.
  // Fidelity round (T285): any tab whose Mentor thread is still empty folds the same way.
  const [rail, setRail] = useState({ family, open: false });
  if (rail.family !== family) setRail({ family, open: false });
  const railFolded = family === "all" || (family === "drums" || p.turns.length === 0) && !rail.open;
  return (
    <div className={s.room} data-rail={railFolded ? "folded" : undefined}>
      <section className={s.synth} aria-label={`Make ${family === "bass" ? `a ${name}` : family === "drums" ? "drums" : family}`}>
        {!later && p.song.sections.length > 1 && <SongStrip {...p.song} loop={from !== null && to !== null ? { from, to } : null} bar={p.bar} />}
        <div className={s.fam} data-sticky-fam="" role="tablist" aria-label="What to make">
          {FAMILIES.map((f) => (
            <button key={f.id} role="tab" aria-selected={family === f.id} className={s.famTab} onClick={() => p.onFamily(f.id)}>
              <i style={{ background: f.color }} aria-hidden />{f.name}{f.id === "melody" && !MELODY_ON && <em>next</em>}
            </button>
          ))}
          {/* Fidelity round (round 6): Vocals greyed, "Not yet" in its tip only. */}
          <span className={s.famTab} data-off="" role="tab" aria-selected={false} aria-disabled="true" aria-label="Vocals, not yet"><Tip text="Not yet" place="below">Vocals</Tip></span>
          {/* The legend left this line (it's in "N rows to fill by ear"'s tip); the loop's words are in the head's chip, so the caption is for screen readers only. */}
          {!later && <span className={s.srOnly} aria-live="polite">{caption}</span>}
          {railFolded && family !== "all" && <button type="button" className={`${s.ghost} ${s.askMentor}`} onClick={() => setRail({ family, open: true })}>Ask the Mentor</button>}
        </div>
        {later ? <LaterFamily family={family} onBass={() => p.onFamily("bass")} /> : family === "all" ? (
          loop || p.all.layers.some((x) => x.state === "ready")
            ? <AllMiddle m={p.all} loop={loop} playing={p.playing} onOpen={p.onFamily} />
            : <div className={s.makeEmpty}><p>Six AM builds every layer from a loop of the song, held in memory while it plays.</p><button className={s.ghost} onClick={p.onLoopHere}>Loop this section</button></div>
        ) : family === "fx" ? (
          <>
            {loop || p.fx.read
              ? <FxMiddle m={p.fx} loop={loop} from={from} playing={p.playing} heardMs={p.heardMs} onJump={p.onJump} />
              : <div className={s.makeEmpty}><p>Make times FX to a loop of the song, held in memory while it plays.</p><button className={s.ghost} onClick={p.onLoopHere}>Loop this section</button></div>}
            <div className={s.grow} />
            <FxCheck m={p.fx} view={p.view} />
          </>
        ) : family === "melody" ? (
          <>
            {loop || p.melody.read
              ? <MelodyMiddle m={p.melody} loop={loop} playing={p.playing} heardMs={p.heardMs} from={from} onAsk={p.onAsk} onJump={p.onJump} />
              : <div className={s.makeEmpty}><p>Make works on a loop of the part, held in memory while it plays.</p><button className={s.ghost} onClick={p.onLoopHere}>Loop this section</button></div>}
            <div className={s.grow} />
            <MelodyCheck m={p.melody} view={p.view} />
          </>
        ) : family === "drums" ? (
          <>
            {loop || p.drums.read
              ? <DrumsMiddle m={p.drums} loop={loop} from={from} playing={p.playing} heardMs={p.heardMs} onJump={p.onJump} />
              : <div className={s.makeEmpty}><p>Make works on a loop of the part, held in memory while it plays.</p><button className={s.ghost} onClick={p.onLoopHere}>Loop this section</button></div>}
            {/* CR2-2: A/B and closeness are in the one bottom bar (DrumsSaveBar). */}
          </>
        ) : (
          <>
            {loop && from !== null && to !== null
              ? <LoopStrip part={part} from={from} to={to} chords={p.chords} loopChords={loopChordsOf(p.melody, from)} levels={p.levels} heardMs={p.heardMs} bpm={p.bpm} originSec={p.originSec} notes={m.isBass ? m.loopNotes : null} steps={m.loopSteps} loop={loop} onJump={p.onJump} />
              : <div className={s.makeEmpty}><p>Make works on a loop of the part, held in memory while it plays.</p><button className={s.ghost} onClick={p.onLoopHere}>Loop this section</button></div>}
            {!m.isBass ? (
              <p className={s.makeQuiet}>Make is bass-only for now. <button className={s.makeText} onClick={p.onBass}>Make a bass instead</button></p>
            ) : (
              <SynthControls m={m} part={part} loop={loop} ready={p.ready} playing={p.playing} />
            )}
          </>
        )}
      </section>
      {family === "all" && <AllSaveBar m={p.all} />}
      {family === "bass" && m.isBass && <SaveBar m={m} partName={part.name.toLowerCase()} />}
      {family === "drums" && <DrumsSaveBar m={p.drums} />}
      {family === "melody" && MELODY_ON && <MelodySaveBar m={p.melody} />}
      {family === "fx" && <FxSaveBar m={p.fx} />}
      {!railFolded && <MentorRail turns={p.turns} part={part} askOff={later} noun={family === "melody" ? "the melody" : family === "fx" ? "the drop" : undefined} bar={p.bar} onAsk={p.onAsk} onRetry={p.onRetry} onSeek={p.onSeek} busy={p.busy} note={p.note} />}
    </div>
  );
}

/** OR8-2: where the loop sits in the song. One block per section, the looped bars lit, the playhead over them. */
function SongStrip({ sections, bars, loop, bar, onLoop }: { sections: LabSection[]; bars: number; loop: { from: number; to: number } | null; bar: number; onLoop: (x: LabSection) => void }) {
  const pct = (b: number) => `${(Math.max(0, Math.min(bars, b - 1)) / bars) * 100}%`;
  return (
    <div className={s.songStrip} role="group" aria-label="The song: pick the section to make">
      {sections.map((x) => {
        const on = !!loop && loop.from >= x.from && loop.from < x.to;
        return <button key={x.from} type="button" aria-pressed={on} style={{ left: pct(x.from), width: `${((x.to - x.from) / bars) * 100}%` }} onClick={() => { if (!on) onLoop(x); }}
          title={on ? `Looping ${x.label}` : `Loop ${x.label}, from bar ${x.from}`}><span>{x.label}</span></button>;
      })}
      {loop && <i className={s.songLoop} style={{ left: pct(loop.from), width: `${((loop.to - loop.from) / bars) * 100}%` }} aria-hidden />}
      <i className={s.songHead} style={{ left: pct(bar) }} aria-hidden />
    </div>
  );
}

/** Melody and FX are the next slices (L214); Vocals stay out of this phase (L217). A quiet line, no controls. */
function LaterFamily({ family, onBass }: { family: Family; onBass: () => void }) {
  const text = family === "melody"
    ? "Melody comes next: Make will read the chords and the lead of the loop and play them with your own synth."
    : family === "fx"
      ? "FX come after melody: risers, downlifters and impacts timed to the section, in key."
      : "Vocals aren't in Make yet: the words and the voice are the artist's.";
  // C6: a neutral link here (gold is for the one main action).
  return <p className={s.makeQuiet}>{text} <button className={s.quietLink} onClick={onBass}>Make a bass instead</button></p>;
}

/**
 * Until the knobs are live, what's happening and how long (owner bug, 27 Oct: the bass looped and
 * nothing said Make was still waiting for it). Null once Mine can be made.
 */
function waitLine(m: MakeModel, loop: LoopState | null, ready: boolean, playing: boolean): string | null {
  if (m.readState === "ready" || m.words) return null;
  if (!loop) return "Loop a section first: Make builds your bass on a loop of the song.";
  const lenS = Math.round((loop.endMs - loop.startMs) / 1000);
  if (loop.state === "filling") {
    if (loop.laps >= 2) return "The loop isn't filling: the part splitter is running behind on this Mac. Loop a shorter section, or close other tabs, then press Play again.";
    if (!playing && !loop.auto) return `Press Play. The loop fills from the song first (about ${lenS + 7} s), then your bass appears here.`;
    return `Filling the loop… ${loop.etaS ?? lenS} s, then your bass appears here.`;
  }
  if (m.readState === "reading" || m.readState === "idle") return "Reading the bass's notes… a second.";
  if (m.readState === "nonotes") return "No bass notes in this loop. Loop a section where the bass plays.";
  return m.readError ?? (ready ? null : "Press Play.");
}

/** `?blind=1` on the Lab URL: the owner's blind A/B (closeness test, 27 Oct). */
const blindOn = () => { try { return new URLSearchParams(location.search).get("blind") === "1"; } catch { return false; } };

/**
 * Blind A/B: each "Play one" picks the original or Mine at random (same loudness), without saying
 * which; you guess; it counts how often your ear picked the original right. Only in this tab
 * (sessionStorage), never sent anywhere: 50 % means they can't be told apart.
 */
function BlindAB({ m, partName }: { m: MakeModel; partName: string }) {
  const [cur, setCur] = useState<"a" | "b" | null>(null);
  const [tally, setTally] = useState(() => { try { return JSON.parse(sessionStorage.getItem("07-six-am:blind") ?? "") as { n: number; right: number }; } catch { return { n: 0, right: 0 }; } });
  const [last, setLast] = useState<string | null>(null);
  const play = () => { const x = Math.random() < 0.5 ? "a" : "b"; setCur(x); m.setAb(x); setLast(null); };
  const guess = (g: "a" | "b") => {
    if (!cur) return;
    const t = { n: tally.n + 1, right: tally.right + (g === cur ? 1 : 0) };
    setTally(t);
    try { sessionStorage.setItem("07-six-am:blind", JSON.stringify(t)); } catch { /* storage blocked */ }
    setLast(g === cur ? "Right." : `No: that was ${cur === "a" ? "the original" : "Mine"}.`);
    setCur(null);
  };
  return (
    <div className={s.abWrap} aria-live="polite">
      <span className={s.faint}>Blind test</span>
      <button className={s.ghost} onClick={play} disabled={!m.mineReady || cur !== null}>{cur ? "Listening…" : "Play one"}</button>
      <button className={s.ghost} onClick={() => guess("a")} disabled={!cur}>That&apos;s the original {partName}</button>
      <button className={s.ghost} onClick={() => guess("b")} disabled={!cur}>That&apos;s Mine</button>
      <span className={s.faint}>{last ? `${last} ` : ""}{tally.n ? `${tally.right} of ${tally.n} right (${Math.round((100 * tally.right) / tally.n)} %; 50 % = can't tell them apart)` : "same loudness"}</span>
    </div>
  );
}

function SynthControls({ m, part, loop, ready, playing }: { m: MakeModel; part: LabPart; loop: LoopState | null; ready: boolean; playing: boolean }) {
  // Phase 7: the shelf takes room, so the knobs get smaller on a short window (as the drums' do).
  const short = useShort();
  const [blind] = useState(blindOn);
  const off = !!m.words || m.readState !== "ready";
  const wait = waitLine(m, loop, ready, playing);
  const moves = m.ticks ? movesTo(m.macros, m.ticks) : [];
  let line: React.ReactNode;
  if (wait) line = <span className={s.faintLine}>The knobs and B · Mine come alive once the loop is in memory.</span>;
  else if (m.building) line = "Building your bass from the song…";
  else if (!m.words && isBuiltBass(m.preset)) line = soundId(m.preset, m.macros) === soundId(m.preset, bassPreset(m.preset).macros) ? "Six AM built this from the song. Compare A and B, then turn a knob if you hear a difference." : "Your version of the built sound. Double-click a knob to put it back.";
  else if (m.words) line = <>Mine is a loop Stable Audio made from your words and the track&apos;s tempo and key.<br /><span className={s.faintLine}>The knobs work on presets. Pick one to go back.</span></>;
  else if (!m.ticks) line = <>{m.suggesting ? `Measuring the bass against ${bassPreset(m.preset).name}…` : "Mentor: press Suggest settings to compare this preset with the bass."}</>;
  // U7-4 / A/B clearance: one line, the ticks note inline.
  else line = <>Mentor: {suggestLine(m.macros, m.ticks)}{(moves.length > 0 || m.moved) && <> <span className={s.faintLine}>{m.moved ?? "Gold ticks mark those."}</span></>}</>;
  return (
    <>
      {/* Phase 7: the shelf of 20 starting sounds heads the controls; its name opens Your sounds and words. */}
      <BassShelf m={m} playing={playing} partName={part.name.toLowerCase()} />
      <div className={s.macros} data-off={off ? "" : undefined}>
        {wait && <p className={s.makeWait} role="status">{wait}</p>}
        {MACRO_IDS.map((id) => (
          <Knob key={id} id={id} value={m.macros[id]} sug={m.ticks?.[id]} color={part.color} disabled={off} onChange={(v) => m.setMacro(id, v)} reset={bassPreset(m.preset).macros[id]} size={short === 2 ? 56 : short === 1 ? 64 : 72} />
        ))}
      </div>
      <div className={s.suggestRow}>
        <p className={s.suggest} aria-live="polite">{line}</p>
        {/* Suggest settings (L157, T85): local patch matching; it only moves the gold ticks. */}
        {!isBuiltBass(m.preset) && <button className={s.ghost} onClick={m.suggestAgain} disabled={off || m.suggesting || m.suggestedNow} aria-describedby="suggest-hint">{m.suggesting ? "Suggesting…" : m.suggestedNow ? "Suggested" : "Suggest settings"}</button>}
        <span id="suggest-hint" hidden>Places gold ticks where the knobs come closest to the original; it never turns a knob</span>
        {/* Polish round: A/B is in the one bottom bar (as Drums); the original drums under both sits here. */}
        {!blind && <button className={s.ghost} aria-pressed={m.drums} onClick={() => m.setDrums(!m.drums)} title="Plays the original drums under both A and B, so you judge the bass beside the kick">{m.drums ? "Drums playing: on" : "Drums playing: off"}</button>}
      </div>
      {/* The owner's blind A/B test (?blind=1) keeps its own row; the plain A/B is in the bottom bar. */}
      {blind && (
        <div className={`${s.checkRow} ${s.bassCheck}`}>
          <BlindAB m={m} partName={part.name.toLowerCase()} />
          <button className={s.ghost} aria-pressed={m.drums} onClick={() => m.setDrums(!m.drums)} title="Plays the original drums under both A and B, so you judge the bass beside the kick">{m.drums ? "Drums playing: on" : "Drums playing: off"}</button>
        </div>
      )}
    </>
  );
}

/** The preset name opens a menu of tagged starting points; describing one in words is its last item (T85). */
function PresetHead({ m, partName, meta }: { m: MakeModel; partName: string; meta?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [menuMax, setMenuMax] = useState<number | undefined>(undefined);
  const [asking, setAsking] = useState(false);
  const [text, setText] = useState("");
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const current = m.words ? "From your words" : bassPreset(m.preset).name;
  const canWords = m.readState === "ready";
  return (
    <div className={s.preset} ref={box}>
      <div className={s.presetRow}>
        <button className={s.presetName} aria-haspopup="menu" aria-expanded={open} onClick={(e) => {
          // T110: the menu (presets, Your sounds, words) scrolls inside the synth column, never under the save bar.
          const col = box.current?.closest("section")?.getBoundingClientRect();
          setMenuMax(col ? Math.max(180, Math.round(col.bottom - e.currentTarget.getBoundingClientRect().bottom - 16)) : undefined);
          setOpen(!open);
        }}
          aria-label={`Sound: ${current}. Your sounds, or describe one in words`}>{current} <span aria-hidden>▾</span></button>
        {meta}
      </div>
      {open && (
        <div className={s.menu} role="menu" aria-label="Presets" style={{ maxHeight: menuMax }}>
          {/* Phase 7: the 20 starting sounds are on the shelf under the knobs; this menu keeps your saved sounds and words. */}
          {/* T110 (S5-2, F3): every sound saved from this track, newest first; one click loads it. */}
          {m.sounds.length > 0 && (
            <>
              <span className={s.menuHead}>Your sounds</span>
              <div className={s.menuSounds} role="group" aria-label="Your sounds from this track">
                {m.sounds.map((x) => (
                  <button key={x.id} role="menuitem" className={s.menuItem} onClick={() => { setOpen(false); setAsking(false); m.loadSound(x); }}>
                    <span className={s.menuCheck} aria-hidden>{m.saved.savedAs === x.name && m.preset === x.preset ? "✓" : ""}</span>
                    <span className={s.menuName}>{x.name}</span>
                    <small>{bassPreset(x.preset).name} · {new Date(x.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</small>
                  </button>
                ))}
              </div>
            </>
          )}
          {m.sounds.length > 0 && <i className={s.menuRule} aria-hidden />}
          <button role="menuitem" className={s.menuItem} disabled={!canWords} onClick={() => { setOpen(false); setAsking(true); }}>
            <span className={s.menuCheck} aria-hidden>{m.words ? "✓" : ""}</span>
            <span>Describe a {partName} in words…</span>
          </button>
        </div>
      )}
      {asking && (
        <form className={s.wordsForm} onSubmit={(e) => { e.preventDefault(); if (text.trim() && !m.wordsState.busy) void m.fromWords(text.trim()).then(() => setAsking(false)); }}>
          <input className={s.input} name="bass-words" autoComplete="off" autoFocus maxLength={160} value={text} onChange={(e) => setText(e.target.value)}
            placeholder={`A ${partName} in your words: "short, rubbery, a bit dirty"`} aria-label={`Describe a ${partName} in words`} />
          <button type="submit" className={s.ghost} disabled={!text.trim() || m.wordsState.busy}>{m.wordsState.busy ? "Making… about 20 s" : "Make it"}</button>
          <button type="button" className={s.textBtn} onClick={() => setAsking(false)}>Cancel</button>
          <p className={s.facts}>{m.wordsState.error ?? "Stable Audio gets your words and the track's tempo and key, never its audio. One loop costs about $0.08."}</p>
        </form>
      )}
    </div>
  );
}

const cap1 = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/**
 * Phase 7 (design p7-final, "same shelf pattern as drums"): the bass's 20 starting sounds in the variety
 * map's families, a feel word each; the sound now (name, family · feel, one plain line) above them; a tap
 * plays it in the loop (B · Mine), or one note alone when the loop is stopped. "Hide sounds" folds it.
 */
function BassShelf({ m, playing, partName }: { m: MakeModel; playing: boolean; partName: string }) {
  const p = bassPreset(m.preset);
  return (
    <section className={s.shelf} aria-label="Bass sounds">
      <div className={s.shelfHead}>
        <div className={s.shelfWhere}>
          {/* Sound credits are in the settings menu (⚙), fidelity round. */}
          <span className={s.lbl}>Bass</span>
        </div>
        <div className={s.shelfNow}>
          <PresetHead m={m} partName={partName} meta={!m.words && <span className={s.lbl}>{isBuiltBass(m.preset) ? p.feel : `${cap1(p.family)} · ${p.feel}`}</span>} />
        </div>
        {m.built?.id && m.built.id !== m.preset && <button className={s.textBtn} onClick={() => m.pick(m.built!.id!, playing)}>Back to the built sound</button>}
        <button className={s.textBtn} aria-expanded={m.shelf} onClick={() => m.setShelf(!m.shelf)}>{m.shelf ? "Hide sounds" : isBuiltBass(m.preset) ? "Try other sounds" : `Show ${MAKE_PRESET_IDS.length} sounds`}</button>
      </div>
      {(m.words || !isBuiltBass(m.preset)) && <p className={s.shelfAbout} title={m.words ? undefined : p.about}>{m.words ? "A loop Stable Audio made from your words; pick a sound below to go back." : p.about}</p>}
      {m.shelf && (
        <ShelfGroups compact label="Bass sounds" families={[...(m.built?.id ? [{ label: "From the song", items: [{ id: m.built.id, name: "Built bass", feel: "from the song", about: bassPreset(m.built.id).about, pressed: !m.words && m.preset === m.built.id, onPick: () => m.pick(m.built!.id!, playing) }] }] : []), ...BASS_FAMILIES.map((f) => ({
          label: cap1(f),
          items: MAKE_PRESET_IDS.filter((id) => bassPreset(id).family === f).map((id) => ({ id, name: bassPreset(id).name, feel: bassPreset(id).feel, about: bassPreset(id).about, pressed: !m.words && m.preset === id, onPick: () => m.pick(id, playing) })),
        }))]} />
      )}
    </section>
  );
}

/** The loop, zoomed (handoff §Make 3): chords, bar numbers, the part's clips (heard, else the map's
 *  estimate, faint), the playhead. Grows from 118 to 280 px with spare height. */
/** CS1-8: the Melody tab's chord read of this loop (Mine's names, where they change, at track bars), once there is one. */
function loopChordsOf(m: MelodyModel, from: number): { at: number; name: string }[] | null {
  if (!m.chords) return null;
  const out: { at: number; name: string }[] = [];
  for (const c of m.chords.cells) if (c.name && c.name !== out[out.length - 1]?.name) out.push({ at: from + c.startStep / 16, name: prettyChord(c.name) });
  return out.length ? out : null;
}

function LoopStrip({ part, from, to, chords, loopChords, levels, heardMs, bpm, originSec, notes, steps, loop, onJump }: { part: LabPart; from: number; to: number; chords: (string | null)[]; loopChords: { at: number; name: string }[] | null; levels: (number | null)[][] | null; heardMs: () => number; bpm: number; originSec: number; notes: MakeNote[] | null; steps: number | null; loop: LoopState | null; onJump: (ms: number) => void }) {
  const head = useRef<HTMLElement>(null);
  const len = to - from;
  useLayoutEffect(() => {
    let raf = 0;
    const tick = () => {
      const b = msToBar(heardMs(), bpm, originSec);
      const el = head.current;
      if (el) { const inside = b >= from && b < to; el.style.display = inside ? "" : "none"; if (inside) el.style.left = `${((b - from) / len) * 100}%`; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [heardMs, bpm, originSec, from, to, len]);
  const pct = (b: number) => `${((b - from) / len) * 100}%`;
  const w = (a: number, b: number) => `${((b - a) / len) * 100}%`;
  const clip = (bl: { from: number; to: number }[]) => bl.filter((x) => x.to > from && x.from < to).map((x) => ({ from: Math.max(x.from, from), to: Math.min(x.to, to) }));
  // One row per sub-layer (the drums' kick and hats bands), else the part itself.
  const own = levels?.[["drums", "bass", "other", "vocals"].indexOf(part.id)] ?? [];
  const rows = part.subs.length
    ? part.subs.map((x, i) => ({ label: `${x.name}`, ...blocksFromActivity(bandActivity(levels?.[i === 0 ? KICK_ROW : HATS_ROW], own), x.blocks) }))
    : [{ label: part.name.toLowerCase(), ...laneBlocks(own, part.blocks) }];
  const cells = chords.map((c, i) => ({ c, at: 1 + i * 8 })).filter((x) => x.at + 8 > from && x.at < to && x.c !== null);
  // U7-15: every bar labelled.
  const step = 1;
  // R5 (U7-15): a click on the bars or on the notes plays from that spot (the loop's own span).
  const jumpAt = loop ? (e: React.MouseEvent<HTMLDivElement>) => { if ((e.target as HTMLElement).closest("button")) return; const r = e.currentTarget.getBoundingClientRect(); onJump(loop.startMs + Math.max(0, Math.min(0.9999, (e.clientX - r.left) / r.width)) * (loop.endMs - loop.startMs)); } : undefined;
  return (
    <div className={s.loopStrip} aria-label={`${part.name} alone, bars ${from} to ${to - 1}`}>
      <div className={s.lsRow} data-kind="chords">
        {loopChords
          ? <><span className={s.lsLabel} title="The chords Make read in the Melody tab for this loop">chords</span>
            <div className={s.lsTrack}>{loopChords.map((x) => <span key={x.at} className={s.lsChord} style={{ left: pct(x.at) }}>{x.name}</span>)}</div></>
          : <><span className={s.lsLabel} title="The older 8-bar estimate; open Melody for Make's chord read of this loop">chords est.</span>
            <div className={s.lsTrack}>{cells.map((x) => <span key={x.at} className={s.lsChord} style={{ left: pct(Math.max(from, x.at)) }}>{x.c || "–"}</span>)}</div></>}
      </div>
      {/* R5 (OR6-5): the bar ruler plays from the spot you click (the loop's own span, start to end). */}
      <div className={s.lsRow} data-kind="bars">
        <span className={s.lsLabel}>bars</span>
        <div className={`${s.lsTrack} ${s.jumpTrack}`} title={loop ? "Click a spot to play from there" : undefined} onClick={jumpAt}>
          {Array.from({ length: Math.ceil(len / step) }, (_, i) => from + i * step).map((b) => (
            <button key={b} type="button" className={s.lsNum} disabled={!loop} style={{ left: pct(b) }} aria-label={`Play from bar ${b}`} onClick={() => { if (loop) onJump(loop.startMs + ((b - from) / len) * (loop.endMs - loop.startMs)); }}>{b}</button>
          ))}
        </div>
      </div>
      {rows.map((row) => (
        <div key={row.label} className={s.lsRow}>
          <span className={s.lsLabel}>{row.label}</span>
          <div className={`${s.lsTrack} ${loop ? s.jumpTrack : ""}`} onClick={jumpAt} title={loop ? "Click a spot to play from there" : undefined}>
            {clip(row.heard).map((x) => <span key={`h${x.from}`} className={s.lsClip} data-under={notes?.length ? "" : undefined} style={{ left: pct(x.from), width: w(x.from, x.to), background: part.color }} />)}
            {/* S3-5: the notes Make read from the loop (what Mine plays), by pitch. */}
            {notes && steps && notes.length > 0 && !part.subs.length && (() => {
              const lo = Math.min(...notes.map((n) => n.midi)), hi = Math.max(...notes.map((n) => n.midi)), span = Math.max(1, hi - lo);
              return notes.map((n) => (
                <span key={`n${n.step}`} className={s.lsNote} title={`${noteName(n.midi)}, bar ${from + Math.floor(n.step / 16)}`}
                  style={{ left: `${(n.step / steps) * 100}%`, width: `${(Math.max(0.5, n.dur) / steps) * 100}%`, top: `calc(${((hi - n.midi) / span) * 100}% * 0.8 + 10%)`, background: part.color }} />
              ));
            })()}
            {clip(row.estimate).map((x) => <span key={`e${x.from}`} className={s.lsClip} data-est="" style={{ left: pct(x.from), width: w(x.from, x.to), borderColor: part.color }} />)}
          </div>
        </div>
      ))}
      <div className={s.lsHeadBox} aria-hidden><i ref={head} className={s.zoomHead} /></div>
    </div>
  );
}

/** Polish round: the bass's one bottom bar, as Drums': A/B at the same loudness, the name, Save ("Saved" once saved). */
function SaveBar({ m, partName }: { m: MakeModel; partName: string }) {
  // Saved once: the button rests until the sound changes (a change is a new sound to save).
  const can = m.keyOk && m.readState === "ready" && !m.words && m.saved.state !== "saving" && m.saved.action !== "none";
  const done = !!m.saved.savedAs && m.saved.action === "none";
  const why = m.saved.state === "error" ? m.saved.text : !m.keyOk ? "can't save: Six AM found no key in this song, and a saved bass needs one to play in a track's key" : m.words ? "A loop from words can't be saved yet" : m.readState !== "ready" ? "nothing to save until the loop is read" : "";
  return (
    <div className={`${s.saveBar} ${s.drBar}`}>
      <InHead>
        <div className={s.ab} role="group" aria-label="Compare at the same loudness">
          <button aria-pressed={m.ab === "a"} onClick={() => m.setAb("a")} title="The original, at the same loudness as Mine">A · Original {partName}</button>
          <button aria-pressed={m.ab === "b"} onClick={() => m.setAb("b")} disabled={!m.mineReady} title={m.mineReady ? "Mine, at the same loudness as the original" : "Mine plays once the loop is read"}><BLabel off={!m.mineReady}>B · Mine</BLabel></button>
        </div>
      </InHead>
      {m.score !== null && !m.words && <span className={s.drScore} title="How close your bass sounds to the original over the whole loop, moment by moment. Your ear has the last word.">closeness <b>{m.score}</b> / 100</span>}
      <input id="save-name" name="sound-name" aria-label="Name for the saved sound" autoComplete="off" className={s.input} value={m.name} maxLength={60} onChange={(e) => m.setName(e.target.value)} disabled={!!m.words} title={m.tags.join(" · ")} />
      {why && <span className={s.saved} role="status">{why}</span>}
      <button className={s.gold} onClick={() => void m.save()} disabled={!can}>{m.saved.state === "saving" ? "Saving…" : done ? "Saved" : "Save to library"}</button>
    </div>
  );
}

/** Make's Mentor rail (handoff §Make 9): the same per-track lab thread as Listen, in order, newest at the bottom. */
function MentorRail({ turns, part, noun: nounOverride, askOff, bar, onAsk, onRetry, onSeek, busy, note }: { turns: ThreadTurn[]; part: LabPart; noun?: string; askOff?: boolean; bar: number; onAsk: (q: string, bar: number) => void; onRetry: (id: string) => void; onSeek: (bar: number) => void; busy: boolean; note: string | null }) {
  const list = useRef<HTMLDivElement>(null);
  const last = turns.at(-1);
  useEdgeFades(list, [turns.length]);
  useLayoutEffect(() => { if (list.current) list.current.scrollTop = list.current.scrollHeight; }, [turns.length, last?.answer, last?.error]);
  // T110: the rail stays at its newest exchange while answers settle (fonts, "Read all"), until you scroll up.
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    let stick = true;
    const onScroll = () => { stick = el.scrollTop + el.clientHeight >= el.scrollHeight - 4; };
    const ro = new ResizeObserver(() => { if (stick) el.scrollTop = el.scrollHeight; });
    for (const c of Array.from(el.children)) ro.observe(c);
    ro.observe(el);
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => { ro.disconnect(); el.removeEventListener("scroll", onScroll); };
  }, [turns.length]);
  const noun = nounOverride ?? partNoun(part.id);
  return (
    <aside className={s.mentorCol} aria-label="Mentor">
      <span className={s.ctx}>{askOff ? "Mentor" : `Mentor, on ${noun}`}</span>
      <div className={s.list} ref={list}>
        {/* FN5: a tab Make doesn't build yet (Melody this phase, Vocals) has nothing to ask about here. */}
        {turns.length === 0 && <p className={s.facts}>{askOff ? "Ask in Bass, Drums or FX, or about any part in Listen." : `No questions yet. Ask about ${noun}: the answer is also pinned at bar ${bar} on the map.`}</p>}
        {turns.map((x, i) => <Turn key={x.id} x={x} lines={6} onSeek={onSeek} onRetry={() => onRetry(x.id)} showFacts={x.facts !== turns[i + 1]?.facts} />)}
      </div>
      <div className={s.askBar}>
        {!askOff && <Composer placeholder={`Ask about ${noun}…`} onAsk={(q) => onAsk(q, bar)} disabled={busy} />}
        {note && <p className={s.facts}>{note}</p>}
      </div>
    </aside>
  );
}
