// Your thread's question bank (L72, T150): recall questions made only from content that is already graded and in the
// app. Three per school, in this order: one about its links, one about its ideas (music: hallmarks), one about its
// thinkers (music: artists). Every answer item names the content field it was read from, so nothing is invented, and
// nothing here is hand-written or made by a model: the wording is a fixed template per kind and field. Built from the
// content at load, so a school or genre added to the content gets its questions with no list to update.
import { andList, getField, reasonFor, splitName, FIELD_IDS, firstSentence, type Field, type FieldId, type Link, type Source, type Theme } from "./content";

export type QuestionKind = "link" | "idea" | "who";

/** Which way round a link question asks, always from the question's own school:
 * - `roots`: what it grew out of (it is the newer end of a "built" or "built-then-against" link)
 * - `against`: what it pushed against (it is the newer end of an "against" or "built-then-against" link)
 * - `offspring`: what grew out of it (it is the older end of a "built" or "built-then-against" link)
 * - `opposed-by`: what pushed against it (it is the older end of an "against" or "built-then-against" link)
 * - `fused` (music): what it fused with, either end of a "fused" link; asked only when a genre has no other link.
 * A "fused" link never counts as grew-out-of (T168): the card says "fused with it", and asking it as a root taught
 * wrong history (House ← Ambient, Techno → K-pop). */
export type LinkWay = "roots" | "against" | "offspring" | "opposed-by" | "fused";

/** What the reader is asked to recall: every item, one of them, two of them, or what a hallmark is about. */
export type RecallAsk = "all" | "one" | "two" | "explain";

/** One part of an answer, read from one place in the content. */
export type AnswerItem = {
  /** What the reader should have recalled: a school's name, an idea's name, a person's name, a hallmark's line. */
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
  recall: RecallAsk;
  ask: string;
  /** Every right answer; recalling one or some is "partly" or "got it", as the reader judges (L73). */
  answers: AnswerItem[];
  /** The answer as one plain statement, for the rows of what you kept. */
  fact: string;
  /** Music idea questions only: the question about one hallmark, by its name. `forReader` swaps it in once the reader
   * has opened that hallmark (its text shows on the card only when opened). */
  byTheme?: Record<string, { ask: string; answers: AnswerItem[]; fact: string }>;
  /** The hallmark a resolved idea question is about. */
  theme?: string;
};

const WAYS: Exclude<LinkWay, "fused">[] = ["roots", "against", "offspring", "opposed-by"];
/** Up to this many answers the question asks for them all; past it, it asks for two (S3). */
const MAX_ANSWERS = 4;

// ---------- names inside sentences ----------

/** A name inside a sentence: "The Enlightenment and Kant" → "the Enlightenment and Kant"; a philosophy school named
 * for its people as a plural ("Presocratics") and a revival or movement take "the" (S7). Genre names keep their
 * capitals. */
function inline(name: string, field: FieldId): string {
  if (/^The /.test(name)) return name.replace(/^The /, "the ");
  if (field === "philosophy" && /^[A-Z][a-z]+(ics|ists|ians)$/.test(name)) return `the ${name}`;
  // a name for an event, not a style ("American folk music revival") takes "the" too
  if (/ (revival|movement)$/i.test(name)) return `the ${name}`;
  return name;
}
/** A genre's name in a question or answer. Most use the short name ("Disco"); one that could be read as another kind
 * of music keeps the content's own qualifier (Y8): when that qualifier is itself a genre in the app ("Hardcore
 * (techno)", not hardcore punk), or when the short name plus "s" is another genre ("Afrobeat (Fela Kuti era)" beside
 * Afrobeats). A rule on the content, so new genres are covered without a list. */
export function recallName(f: Field, id: string): string {
  const s = f.getSchool(id);
  if (!s) return id;
  const { short, aside } = splitName(s.name);
  if (f.id !== "music") return f.nameOf(s);
  if (!aside) return short;
  const shorts = new Set(f.schools.map((o) => splitName(o.name).short.toLowerCase()));
  return shorts.has(aside.toLowerCase()) || shorts.has(`${short.toLowerCase()}s`) ? s.name : short;
}
/** A genre whose card name is an adjective or era label reads wrong inside a sentence ("What grew out of Baroque?"),
 * so it gets its sentence form here. A small explicit list, by genre id, since no rule on the name gets these right. */
const IN_SENTENCE: Record<string, string> = {
  "baroque-music": "the Baroque",
  "classical-period-music": "the Classical period",
  "romantic-music": "Romantic music",
  "20th-century-classical-music": "20th-century classical music",
  "regional-mexican-music": "regional Mexican music",
};
/** A school's name inside a sentence (questions and fact lines); answer chips keep `recallName`'s card name. */
function inSentence(f: Field, id: string): string {
  return IN_SENTENCE[id] ?? inline(recallName(f, id), f.id);
}
/** The who question's name: a genre whose card adds a second style ("Trap (with drill)") names both, since its artists
 * include that style's ("trap and drill"). A first word with only its first letter capital is lowercased, like the
 * aside; "Hi-NRG" keeps its capitals. */
function whoName(f: Field, id: string): string {
  const s = f.getSchool(id);
  if (!s) return id;
  if (f.id !== "music") return inline(splitName(s.name).short, f.id);
  const { short, aside } = splitName(s.name);
  if (!/^with /.test(aside)) return inSentence(f, id);
  const first = short.split(" ")[0];
  const lower = /^[A-Z][^A-Z]*$/.test(first) ? short.charAt(0).toLowerCase() + short.slice(1) : short;
  return `${lower} and ${aside.replace(/^with /, "")}`;
}
const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** A list in a sentence: "A, B and C"; with semicolons when a name has its own "and" ("Socrates and Plato;
 * Epicureanism") or a comma ("A big, costly sound"), so "Rhythm and blues, Rock and roll and Soul music" can't
 * read as five things (S8). */
const listOf = (names: string[]) => (names.some((n) => / and |,/.test(n)) ? names.join("; ") : andList(names));
const possessive = (x: string) => (/s$/.test(x) ? `${x}’` : `${x}’s`);

// ---------- link questions ----------

const isAgainst = (l: Link) => l.type === "against" || l.type === "built-then-against";
/** Grew out of: "built" or "built-then-against", and not marked as an influence only (L171). */
const isBuilt = (l: Link) => (l.type === "built" || l.type === "built-then-against") && !l.notRoot;

function linksFor(f: Field, id: string, way: LinkWay): { link: Link; index: number }[] {
  return f.links
    .map((link, index) => ({ link, index }))
    .filter(({ link }) =>
      way === "roots" ? link.to === id && isBuilt(link)
        : way === "against" ? link.to === id && isAgainst(link)
          : way === "offspring" ? link.from === id && isBuilt(link)
            : way === "opposed-by" ? link.from === id && isAgainst(link)
              : (link.from === id || link.to === id) && link.type === "fused");
}

type AskWay = LinkWay | "both";
/** The question's wording per field and way. The question's school is always the subject or object as the link reads
 * (T43: a link is shown from both ends, so the question must name the right end as the root). `both` is a
 * "built-then-against" link alone: the question says both halves, as the link does. */
const ASK: Record<FieldId, Record<AskWay, { all: (x: string) => string; two: (x: string) => string }>> = {
  philosophy: {
    roots: { all: (x) => `What did ${x} grow out of?`, two: (x) => `Name two schools ${x} grew out of.` },
    both: { all: (x) => `What did ${x} grow out of, then push against?`, two: (x) => `Name two schools ${x} grew out of, then pushed against.` },
    against: { all: (x) => `What did ${x} push against?`, two: (x) => `Name two schools ${x} pushed against.` },
    offspring: { all: (x) => `What grew out of ${x}?`, two: (x) => `Name two schools that grew out of ${x}.` },
    "opposed-by": { all: (x) => `What pushed back on ${x}?`, two: (x) => `Name two schools that pushed back on ${x}.` },
    fused: { all: (x) => `What did ${x} fuse with?`, two: (x) => `Name two schools ${x} fused with.` },
  },
  music: {
    roots: { all: (x) => `Where did ${x} come from?`, two: (x) => `Name two genres ${x} came from.` },
    both: { all: (x) => `What did ${x} grow out of, then react against?`, two: (x) => `Name two genres ${x} grew out of, then reacted against.` },
    against: { all: (x) => `What did ${x} react against?`, two: (x) => `Name two genres ${x} reacted against.` },
    offspring: { all: (x) => `What grew out of ${x}?`, two: (x) => `Name two genres that grew out of ${x}.` },
    "opposed-by": { all: (x) => `What reacted against ${x}?`, two: (x) => `Name two genres that reacted against ${x}.` },
    fused: { all: (x) => `What did ${x} fuse with?`, two: (x) => `Name two genres ${x} fused with.` },
  },
};

function factFor(field: FieldId, way: AskWay, xi: string, names: string[]): string {
  const list = listOf(names);
  const pushed = field === "music" ? "reacted" : "pushed";
  if (way === "both") return `${sentence(xi)} grew out of ${list}, then ${pushed} against ${names.length > 1 ? "them" : "it"}`;
  if (way === "against") return `${sentence(xi)} ${pushed} against ${list}`;
  if (way === "roots") return `${sentence(xi)} grew out of ${list}`;
  if (way === "offspring") return `${sentence(list)} grew out of ${xi}`;
  if (way === "fused") return `${sentence(xi)} fused with ${list}`;
  return `${sentence(list)} ${pushed} against ${xi}`;
}

/** The link question (T168): the first way, roots → against → offspring → opposed-by, with 1 to MAX_ANSWERS answers;
 * if every way has more, the one with the fewest, asked as "Name two". A genre with only fused links asks what it
 * fused with. */
function linkQuestion(f: Field, id: string, xi: string): RecallQuestion | null {
  const options = WAYS.map((way) => ({ way: way as LinkWay, ls: linksFor(f, id, way) })).filter((o) => o.ls.length > 0);
  if (!options.length) {
    const fused = linksFor(f, id, "fused");
    if (fused.length) options.push({ way: "fused", ls: fused });
  }
  if (!options.length) return null;
  const pick = options.find((o) => o.ls.length <= MAX_ANSWERS) ?? [...options].sort((a, b) => a.ls.length - b.ls.length)[0];
  const answers: AnswerItem[] = pick.ls.map(({ link, index }) => {
    // roots and against: the answers are the older ends; offspring and opposed-by the newer; fused the other end
    const other = pick.way === "roots" || pick.way === "against" ? link.from
      : pick.way === "fused" ? (link.from === id ? link.to : link.from) : link.to;
    return {
      text: recallName(f, other),
      detail: link.reason ?? "",
      gloss: reasonFor(link, id) || undefined,
      from: `${f.id}/links.json links[${index}]`,
      school: other,
      sources: link.sources,
    };
  });
  const both = (pick.way === "against" || pick.way === "roots") && pick.ls.every(({ link }) => link.type === "built-then-against");
  const way: AskWay = both ? "both" : pick.way;
  const two = answers.length > MAX_ANSWERS;
  return {
    id: `${f.id}:${id}:link`, field: f.id, school: id, kind: "link", order: 0, way: pick.way,
    recall: two ? "two" : "all",
    ask: two ? ASK[f.id][way].two(xi) : ASK[f.id][way].all(xi),
    answers,
    fact: factFor(f.id, way, xi, answers.map((a) => (a.school ? inSentence(f, a.school) : a.text))),
  };
}

// ---------- idea questions ----------

/** A theme's name is a fair "name one" answer only if it names something; "Who was the real Socrates?" doesn't (S6). */
const nameable = (t: Theme) => !!t.name && !!t.text && !/\?\s*$/.test(t.name);

/** Philosophy: "Name one big idea of Stoicism." Any of its themes' names is an answer, and the names show on the card
 * without opening anything. Music: "Name one of Disco's hallmarks." by default; once the reader has opened a hallmark
 * (whose text shows on the card only then), `forReader` asks what that one is about, answered by its own text (S4). */
function ideaQuestion(f: Field, id: string, xi: string): RecallQuestion | null {
  const s = f.getSchool(id)!;
  const themes = s.themes.filter(nameable);
  if (!themes.length) return null;
  const path = (t: Theme) => `${f.id}/schools.json ${id}.themes[${s.themes.indexOf(t)}]`;
  const names: AnswerItem[] = themes.map((t) => ({ text: t.name, detail: firstSentence(t.text), from: path(t), sources: t.sources }));
  const base = { id: `${f.id}:${id}:idea`, field: f.id, school: id, kind: "idea" as const, order: 1 as const, recall: "one" as const };
  if (f.id !== "music") {
    return { ...base, ask: `Name one big idea of ${xi}.`, answers: names, fact: `Big ideas of ${xi}: ${listOf(themes.map((t) => t.name))}` };
  }
  const byTheme: NonNullable<RecallQuestion["byTheme"]> = {};
  for (const t of themes) {
    const first = firstSentence(t.text);
    byTheme[t.name] = {
      ask: `In ${xi}, what is “${t.name}” about?`,
      answers: [{ text: first, detail: t.text.trim().slice(first.length).trim(), from: path(t), sources: t.sources }],
      fact: `${t.name}: ${first}`,
    };
  }
  return {
    ...base,
    ask: xi.endsWith(")") ? `Name one of the hallmarks of ${xi}.` : `Name one of ${possessive(xi)} hallmarks.`,
    answers: names,
    fact: `Hallmarks of ${xi}: ${listOf(themes.map((t) => t.name))}`,
    byTheme,
  };
}

/** The question as this reader gets it: a music idea question asks about the first hallmark they opened (progress
 * `ideas`, in the order first opened, so it stays the same question up the ladder); otherwise it's the bank's. */
export function forReader(q: RecallQuestion, openedIdeas: string[] = []): RecallQuestion {
  if (!q.byTheme) return q;
  const theme = openedIdeas.find((n) => q.byTheme![n]);
  return theme ? { ...q, ...q.byTheme[theme], recall: "explain", theme } : q;
}

// ---------- thinker and artist questions ----------

/** "Epicurus" is given away by "Epicureanism", "Marx" by "Marxism", "Kant" by "The Enlightenment and Kant": a name whose
 * stem (all but its last two letters, at least four) starts a word of the school's name (S5). */
function inName(short: string, schoolName: string): boolean {
  const n = short.toLowerCase().replace(/^the /, "");
  const stem = n.slice(0, Math.max(4, n.length - 2));
  return schoolName.toLowerCase().split(/[^\p{L}]+/u).some((w) => w.length >= 4 && w.startsWith(stem));
}

function whoQuestion(f: Field, id: string): RecallQuestion | null {
  const s = f.getSchool(id)!;
  const people = s.thinkers.map((t) => f.getThinker(t)).filter((t) => !!t);
  const given = people.filter((t) => inName(t.short || t.name, s.name));
  const rest = people.filter((t) => !given.includes(t));
  if (!rest.length) return null;
  const music = f.id === "music";
  const xi = whoName(f, id);
  // the Classical family's who question asks for a composer, not an artist
  const composers = music && s.family === "classical";
  const maker = composers ? "a composer" : "an artist";
  const other = given.length ? ` other than ${andList(given.map((t) => t.short || t.name))}` : "";
  return {
    id: `${f.id}:${id}:who`, field: f.id, school: id, kind: "who", order: 2, recall: "one",
    ask: music ? `Name ${maker} who shaped ${xi}${other}.` : `Name a thinker of ${xi}${other}.`,
    answers: rest.map((t) => ({
      text: t.name,
      detail: firstSentence(t.summary),
      from: `${f.id}/thinkers.json ${t.id}`,
      sources: t.sources,
    })),
    fact: `${music ? (composers ? "Composers" : "Artists") : "Thinkers"} of ${xi}: ${listOf(people.map((t) => t.name))}`,
  };
}

// ---------- the bank ----------

/** A school's questions, in T150's order; a kind the content has nothing fair for is left out. */
export function questionsForSchool(f: Field, id: string): RecallQuestion[] {
  const s = f.getSchool(id);
  if (!s) return [];
  const xi = f.id === "music" ? inSentence(f, id) : inline(splitName(s.name).short, f.id);
  return [linkQuestion(f, id, xi), ideaQuestion(f, id, xi), whoQuestion(f, id)].filter((q): q is RecallQuestion => !!q);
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
