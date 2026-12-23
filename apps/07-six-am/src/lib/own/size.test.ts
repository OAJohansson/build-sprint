import { describe, expect, it } from "vitest";
import { etaText, formatSize, jobProgress, partBytes, totalBytes } from "./size";

describe("formatSize", () => {
  it("shows MB for a song's parts", () => expect(formatSize(388_400_000)).toBe("388 MB"));
  it("shows GB with one decimal past 1 GB", () => expect(formatSize(1_234_000_000)).toBe("1.2 GB"));
  it("shows KB for small files and 0 MB for nothing", () => {
    expect(formatSize(820_000)).toBe("820 KB");
    expect(formatSize(0)).toBe("0 MB");
    expect(formatSize(Number.NaN)).toBe("0 MB");
  });
});

describe("totalBytes", () => {
  it("adds the kept songs and leaves out one being removed", () => {
    expect(totalBytes([{ bytes: 388e6 }, { bytes: 129e6 }, { bytes: 50e6, removing: true }])).toBe(517e6);
  });
  it("is 0 for an empty list", () => expect(totalBytes([])).toBe(0));
});

describe("partBytes", () => {
  it("is 4 bytes per stereo frame (16-bit)", () => expect(partBytes(44100)).toBe(176400));
});

describe("jobProgress", () => {
  it("starts at 0 and ends at 1", () => {
    expect(jobProgress("copy", 0)).toBe(0);
    expect(jobProgress("save", 1)).toBeCloseTo(1, 6);
  });
  it("grows through the stages", () => {
    const a = jobProgress("parts", 0.5), b = jobProgress("drums", 0);
    expect(a).toBeGreaterThan(jobProgress("analyse", 1) - 1e-9);
    expect(b).toBeGreaterThan(a);
  });
  it("clamps a stage's own fraction", () => expect(jobProgress("parts", 2)).toBe(jobProgress("drums", 0)));
});

describe("etaText", () => {
  it("waits for a speed", () => {
    expect(etaText(0.01, 5000)).toBeNull();
    expect(etaText(1, 5000)).toBeNull();
  });
  it("times itself from where timing started (U10-3)", () => {
    expect(etaText(0.11, 5000, 0.1)).toBeNull();
    expect(etaText(0.2, 60_000, 0.1)).toBe("8 min left");
  });
  it("says minutes from the speed so far", () => expect(etaText(0.25, 60_000)).toBe("3 min left"));
  it("says under a minute near the end", () => expect(etaText(0.95, 300_000)).toBe("under a minute left"));
  it("says about a minute in between", () => expect(etaText(0.5, 70_000)).toBe("about a minute left"));
});
