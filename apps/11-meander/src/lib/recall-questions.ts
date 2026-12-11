// Your thread's question bank (L72, T150): recall questions made only from content that is already graded and in the
// app. Three per school, in this order: one about its links, one about its ideas (music: hallmarks), one about its
// thinkers (music: artists). Every answer item names the content field it was read from, so nothing is invented, and
// nothing here is hand-written or made by a model: the wording is a fixed template per kind and field.
import { andList, getField, reasonFor, splitName, FIELD_IDS, firstSentence, type Field, type FieldId, type Link, type Source } from "./content";

export type QuestionKind = "link" | "idea" | "who";

/** Which way round a link question asks, always from the question's own school:
 * - `against`: what it pushed against (it is the newer end of an "against" or "built-then-against" link)
 * - `roots`: what it grew out of (it is the newer end of a "built", "fused" or "built-then-against" link)
 * - `offspring`: what grew out of it (it is the older end of one of those)
 * - `opposed-by`: what pushed against it (it is the older end of an "against" or "built-then-against" link) */
export type LinkWay = "against" | "roots" | "offspring" | "opposed-by";

/** One part of an answer, read from one place in the content. */
export type AnswerItem = {
  /** What the reader should have recalled: a school's name, an idea's name, a person's name. */
  text: string;
  /** One sourced line that explains it: the link's reason, the idea's first sentence, the person's first sentence. */
  detail: string;
  /** The link's short gloss read from the question's school (`reasonFor`), links only. */
  gloss?: string;
  /** Where it was read: "music/links.json links[12]", "philosophy/schools.json stoicism.themes[0]",
   * "music/thinkers.json giorgio-moroder". */
  from: string;
  /** For a link answer, the other school's id (so the UI can say which of them you opened). */
  school?: string;
  sources: Source[];
};

export type RecallQuestion = {
  /** "music:disco:link". Stable while the school's id is, so marks survive a content re-import. */
  id: string;
  field: FieldId;
  school: string;
  kind: QuestionKind;
  /** 0, 1, 2: link, idea, who (T150). Also staggers when a school's questions first come due. */
  order: 0 | 1 | 2;
  way?: LinkWay;
  ask: string;
  /** Every right answer; recalling one or some is "partly" or "got it", as the reader judges (L73). */
  answers: AnswerItem[];
  /** The answer as one plain statement, for the rows of what you kept. */
  fact: string;
};

const WAYS: LinkWay[] = ["against", "roots", "offspring", "opposed-by"];
/** Prefer the first way with at most this many answers; past it a question asks for a long list. */
const MAX_ANSWERS = 4;

/** A name inside a sentence: "The Enlightenment and Kant" → "the Enlightenment and Kant". */
const inline = (name: string) => name.replace(/^The /, "the ");
const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const isAgainst = (l: Link) => l.type === "against" || l.type === "built-then-against";
const isBuilt = (l: Link) => l.type !== "against";

function linksFor(f: Field, id: string, way: LinkWay): { link: Link; index: number }[] {
  return f.links
    .map((link, index) => ({ link, index }))
    .filter(({ link }) =>
      way === "against" ? link.to === id && isAgainst(link)
        : way === "roots" ? link.to === id && isBuilt(link)
          : way === "offspring" ? link.from === id && isBuilt(link)
            : link.from === id && isAgainst(link));
}

/** The question's wording per field and way. The question's school is always the subject or object as the link reads
 * (T43: a link is shown from both ends, so the question must name the right end as the root). */
const ASK: Record<FieldId, Record<LinkWay | "built-then-against", (x: string) => string>> = {
  philosophy: {
    "built-then-against": (x) => `What did ${x} grow out of, then push against?`,
    against: (x) => `What did ${x} push against?`,
    roots: (x) => `What did ${x} grow out of?`,
    offspring: (x) => `What grew out of ${x}?`,
    "opposed-by": (x) => `What pushed back on ${x}?`,
  },
  music: {
    "built-then-against": (x) => `What did ${x} grow out of, then react against?`,
    against: (x) => `What did ${x} react against?`,
    roots: (x) => `Where did ${x} come from?`,
    offspring: (x) => `What grew out of ${x}?`,
    "opposed-by": (x) => `What reacted against ${x}?`,
  },
};

function factFor(field: FieldId, way: LinkWay, both: boolean, x: string, names: string[]): string {
  const list = andList(names.map(inline));
  const pushed = field === "music" ? "reacted" : "pushed";
  if (way === "against" && both) return `${x} grew out of ${list}, then ${pushed} against ${names.length > 1 ? "them" : "it"}`;
  if (way === "against") return `${x} ${pushed} against ${list}`;
  if (way === "roots") return `${x} grew out of ${list}`;
  if (way === "offspring") return `${sentence(list)} grew out of ${inline(x)}`;
  return `${list} ${pushed} against ${inline(x)}`;
}

/** The link question: the first way, in WAYS order, with 1 to MAX_ANSWERS answers; if every way has more, the one
 * with the fewest. Roots before offspring, because where a school came from is its own story on the card. */
function linkQuestion(f: Field, id: string, x: string): RecallQuestion | null {
  const options = WAYS.map((way) => ({ way, ls: linksFor(f, id, way) })).filter((o) => o.ls.length > 0);
  if (!options.length) return null;
  const pick = options.find((o) => o.ls.length <= MAX_ANSWERS) ?? [...options].sort((a, b) => a.ls.length - b.ls.length)[0];
  const older = pick.way === "against" || pick.way === "roots"; // the answers are the older ends
  const answers: AnswerItem[] = pick.ls.map(({ link, index }) => {
    const other = older ? link.from : link.to;
    const s = f.getSchool(other)!;
    return {
      text: f.nameOf(s),
      detail: link.reason ?? "",
      gloss: reasonFor(link, id) || undefined,
      from: `${f.id}/links.json links[${index}]`,
      school: other,
      sources: link.sources,
    };
  });
  // "built-then-against" alone (Post-punk and Punk rock): the question says both halves, as the link does
  const both = pick.way === "against" && pick.ls.every(({ link }) => link.type === "built-then-against");
  return {
    id: `${f.id}:${id}:link`, field: f.id, school: id, kind: "link", order: 0, way: pick.way,
    ask: ASK[f.id][both ? "built-then-against" : pick.way](inline(x)),
    answers,
    fact: factFor(f.id, pick.way, both, x, answers.map((a) => a.text)),
  };
}

/** Philosophy: "Name one big idea of Stoicism." — any of its themes' names is an answer. Music's hallmarks are titled
 * as moments in a genre's story ("The Belleville Three", "Bristol, 1927"), so "name one" has no fair answer there:
 * it asks what its first hallmark is about instead, and the answer is that hallmark's own text. */
function ideaQuestion(f: Field, id: string, x: string): RecallQuestion | null {
  const s = f.getSchool(id)!;
  const themes = s.themes.filter((t) => t.name && t.text);
  if (!themes.length) return null;
  const base = { id: `${f.id}:${id}:idea`, field: f.id, school: id, kind: "idea" as const, order: 1 as const };
  const path = (t: (typeof themes)[number]) => `${f.id}/schools.json ${id}.themes[${s.themes.indexOf(t)}]`;
  if (f.id === "music") {
    // shortcut: always the genre's first hallmark, opened or not; pick one of the hallmarks the reader opened (progress `ideas`) once the panel can pass them in.
    const t = themes[0];
    const first = firstSentence(t.text);
    return {
      ...base,
      ask: `In ${inline(x)}, what is “${t.name}” about?`,
      answers: [{ text: first, detail: t.text.trim().slice(first.length).trim(), from: path(t), sources: t.sources }],
      fact: `${t.name}: ${first}`,
    };
  }
  return {
    ...base,
    ask: `Name one big idea of ${inline(x)}.`,
    answers: themes.map((t) => ({ text: t.name, detail: firstSentence(t.text), from: path(t), sources: t.sources })),
    fact: `Big ideas of ${inline(x)}: ${andList(themes.map((t) => t.name))}`,
  };
}

function whoQuestion(f: Field, id: string, x: string): RecallQuestion | null {
  const s = f.getSchool(id)!;
  const people = s.thinkers.map((t) => f.getThinker(t)).filter((t) => !!t);
  if (!people.length) return null;
  const music = f.id === "music";
  return {
    id: `${f.id}:${id}:who`, field: f.id, school: id, kind: "who", order: 2,
    ask: music ? `Name an artist who shaped ${inline(x)}.` : `Name a thinker of ${inline(x)}.`,
    answers: people.map((t) => ({
      text: t.name,
      detail: firstSentence(t.summary),
      from: `${f.id}/thinkers.json ${t.id}`,
      sources: t.sources,
    })),
    fact: `${music ? "Artists" : "Thinkers"} of ${inline(x)}: ${andList(people.map((t) => t.name))}`,
  };
}

/** A school's questions, in T150's order; a kind the content has nothing for is left out. */
export function questionsForSchool(f: Field, id: string): RecallQuestion[] {
  const s = f.getSchool(id);
  if (!s) return [];
  const x = splitName(s.name).short;
  return [linkQuestion(f, id, x), ideaQuestion(f, id, x), whoQuestion(f, id, x)].filter((q): q is RecallQuestion => !!q);
}

export function questionsForField(field: FieldId): RecallQuestion[] {
  const f = getField(field);
  return f.schools.flatMap((s) => questionsForSchool(f, s.id));
}

/** Every question in every field, built once from the content (one thread across all topics, L71). */
export const QUESTION_BANK: RecallQuestion[] = FIELD_IDS.flatMap(questionsForField);
const BY_ID = new Map(QUESTION_BANK.map((q) => [q.id, q]));
export const questionById = (id: string) => BY_ID.get(id);

/** The key a school goes by across fields: "music:disco". */
export const schoolKey = (field: FieldId, school: string) => `${field}:${school}`;
