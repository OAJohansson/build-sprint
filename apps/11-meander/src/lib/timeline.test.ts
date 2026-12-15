import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ERAS, MUSIC_ERAS, eraOf, makeScale, spanOf, timelineRows, yearLabel, type RawSpan } from "./timeline";

const TABLE: Record<string, RawSpan> = {
  pre: { from: -600, to: -400 },
  sto: { from: -300, to: 200 },
  uti: { from: 1789, to: "present" },
  exi: { from: 1940, to: 1970, roots: 1840 },
  ved: { from: -700, to: 1200, living: true },
  bad: { from: 1900, to: 1800 },
};

describe("timeline years", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 27, 12, 0));
  });
  afterEach(() => vi.useRealTimers());

  it("maps each era onto its share of the axis (normal case)", () => {
    const { scale, bands } = makeScale(0, 1000);
    expect(scale(-700)).toBe(0);
    expect(scale(500)).toBeCloseTo(260);
    expect(scale(1350)).toBeCloseTo(400);
    expect(scale(2026)).toBeCloseTo(1000);
    expect(bands.map((b) => Math.round(b.w))).toEqual([260, 140, 200, 180, 220]);
    expect(ERAS.reduce((s, e) => s + e.share, 0)).toBeCloseTo(1);
  });

  it("crosses from BCE to CE without a jump, and keeps going up", () => {
    const { scale } = makeScale(0, 1000);
    expect(scale(-1)).toBeLessThan(scale(1));
    expect(scale(1) - scale(-1)).toBeLessThan(1);
    const years = [-700, -600, -300, -1, 1, 300, 499, 500, 1349, 1350, 1779, 1780, 1899, 1900, 2026];
    const xs = years.map(scale);
    for (let i = 1; i < xs.length; i++) expect(xs[i]).toBeGreaterThanOrEqual(xs[i - 1]);
    expect(yearLabel(-500)).toBe("500 BCE");
    expect(yearLabel(1)).toBe("1 CE");
    expect(yearLabel(0)).toBe("1 CE");
    expect(yearLabel(1500)).toBe("1500");
  });

  it("holds years outside the axis at its ends", () => {
    const { scale } = makeScale(0, 1000);
    expect(scale(-2000)).toBe(0);
    expect(scale(3000)).toBeCloseTo(1000);
  });

  it("buckets by era; a boundary year belongs to the later era", () => {
    expect(eraOf(-2000)).toBe(0);
    expect(eraOf(-1)).toBe(0);
    expect(eraOf(499)).toBe(0);
    expect(eraOf(500)).toBe(1);
    expect(eraOf(1350)).toBe(2);
    expect(eraOf(1779)).toBe(2);
    expect(eraOf(1780)).toBe(3);
    expect(eraOf(1900)).toBe(4);
    expect(eraOf(2026)).toBe(4);
  });

  it('"present" is the current year, and moves with it', () => {
    expect(spanOf("uti", undefined, TABLE)).toEqual({ from: 1789, to: 2026, roots: undefined, open: false, present: true });
    vi.setSystemTime(new Date(2027, 0, 1, 0, 0, 1)); // just past midnight on New Year
    expect(spanOf("uti", undefined, TABLE)?.to).toBe(2027);
    expect(makeScale(0, 1000).scale(2027)).toBeCloseTo(1000);
  });

  it("a living tradition: solid classical period, then a tail to the present; it starts before the Western ones", () => {
    expect(spanOf("ved", undefined, TABLE)).toMatchObject({ from: -700, to: 1200, tail: 2026, present: false });
    expect(spanOf("uti", undefined, TABLE)?.tail).toBeUndefined();
    const rows = timelineRows([{ id: "pre" }, { id: "ved" }], undefined, TABLE);
    expect(rows[0].item.id).toBe("ved");
    expect(rows[0].era).toBe(0);
    expect(makeScale(0, 1000).scale(-700)).toBe(0); // the axis starts at the earliest start
  });

  it("missing or broken entries are left off, not crashed on", () => {
    expect(spanOf("buddhist-philosophy", undefined, TABLE)).toBeNull();
    expect(spanOf("bad", undefined, TABLE)).toBeNull();
    const rows = timelineRows([{ id: "uti" }, { id: "missing" }, { id: "exi" }, { id: "pre" }, { id: "sto" }, { id: "bad" }], undefined, TABLE);
    expect(rows.map((r) => [r.item.id, r.era])).toEqual([["pre", 0], ["sto", 0], ["uti", 3], ["exi", 4]]);
    expect(rows[3].span.roots).toBe(1840);
    expect(timelineRows([], undefined, TABLE)).toEqual([]);
  });
});

// L63, eval S8: music runs from 1600, with the years before 1900 in one compressed band.
describe("music timeline from 1600", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 11, 12, 0));
  });
  afterEach(() => vi.useRealTimers());
  const MUSIC: Record<string, RawSpan> = {
    baroque: { from: 1600, to: 1750 },
    romantic: { from: 1820, to: 1910 },
    blues: { from: 1860, to: "present" },
    house: { from: 1980, to: "present" },
    late: { from: 1899, to: 1900 },
  };

  it("gives 1600–1900 a small share and 1900 onwards nearly all its old room (normal case)", () => {
    const { scale, bands } = makeScale(0, 1000, undefined, MUSIC_ERAS);
    expect(bands[0].w).toBeCloseTo(70);
    expect(scale(1750)).toBeCloseTo(35); // half way through the band
    expect(scale(1900)).toBeCloseTo(70);
    expect((1000 - scale(1900)) / 1000).toBeGreaterThan(0.9);
    // on a 1000 px axis a year before 1900 takes about 0.23 px, a year in the 1980s about 13
    expect(scale(1980) - scale(1979)).toBeGreaterThan(40 * (scale(1801) - scale(1800)));
  });

  it("1600 is the axis start; earlier years are held there", () => {
    const { scale } = makeScale(0, 1000, undefined, MUSIC_ERAS);
    expect(scale(1600)).toBe(0);
    expect(scale(1599)).toBe(0);
    expect(eraOf(1600, MUSIC_ERAS)).toBe(0);
    expect(eraOf(1000, MUSIC_ERAS)).toBe(0);
  });

  it("1899 is in the band, 1900 starts the next band, with no jump between them", () => {
    const { scale } = makeScale(0, 1000, undefined, MUSIC_ERAS);
    expect(eraOf(1899, MUSIC_ERAS)).toBe(0);
    expect(eraOf(1900, MUSIC_ERAS)).toBe(1);
    expect(scale(1899)).toBeLessThan(scale(1900));
    expect(scale(1900) - scale(1899)).toBeLessThan(1);
    expect(scale(1901) - scale(1900)).toBeGreaterThan(2); // the band ends, the room opens up
  });

  it("a present-day span ends at the axis end, this year and next", () => {
    expect(spanOf("house", undefined, MUSIC)).toMatchObject({ from: 1980, to: 2026, present: true });
    expect(makeScale(0, 1000, undefined, MUSIC_ERAS).scale(2026)).toBeCloseTo(1000);
    vi.setSystemTime(new Date(2027, 0, 1, 0, 0, 1)); // just past midnight on New Year
    expect(spanOf("house", undefined, MUSIC)?.to).toBe(2027);
    expect(makeScale(0, 1000, undefined, MUSIC_ERAS).scale(2027)).toBeCloseTo(1000);
  });

  it("a span crossing the band edge starts in it and ends after it; rows go earliest first", () => {
    const { scale } = makeScale(0, 1000, undefined, MUSIC_ERAS);
    const rom = spanOf("romantic", undefined, MUSIC)!;
    expect(scale(rom.from)).toBeLessThan(70);
    expect(scale(rom.to)).toBeGreaterThan(70);
    const rows = timelineRows([{ id: "house" }, { id: "blues" }, { id: "late" }, { id: "romantic" }, { id: "baroque" }], undefined, MUSIC, MUSIC_ERAS);
    expect(rows.map((r) => [r.item.id, r.era])).toEqual([["baroque", 0], ["romantic", 0], ["blues", 0], ["late", 0], ["house", 4]]);
    expect(timelineRows([], undefined, MUSIC, MUSIC_ERAS)).toEqual([]);
  });
});
