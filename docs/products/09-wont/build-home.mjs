// Builds home.html (Wonty's one page) from roadmap.md, prd.md, risks.md and decisions.md.
import { readFileSync, writeFileSync } from "node:fs";
const dir = new URL("./", import.meta.url);
const read = (f) => readFileSync(new URL(f, dir), "utf8");
const inline = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/`(.+?)`/g, "<code>$1</code>");
const sections = (md) => md.split(/^## /m).slice(1).map((s) => {
  const [title, ...rest] = s.split("\n");
  return { title: title.trim(), lines: rest.map((l) => l.trim()).filter(Boolean) };
});
const field = (lines, name) => lines.find((l) => l.startsWith(`${name}: `))?.slice(name.length + 2) ?? "";
const list = (lines) => `<ul>${lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join("")}</ul>`;

const road = read("roadmap.md");
const top = (name) => road.match(new RegExp(`^\\*\\*${name}:\\*\\* (.+)$`, "m"))[1];
const all = sections(road);
const stages = all.filter((s) => /^\d/.test(s.title)).map((s) => {
  const tasks = s.lines.filter((l) => /^- \[/.test(l)).map((l) => {
    const m = l.match(/^- \[(.)\] (.*)$/);
    const [text, who = "", when = ""] = m[2].split("|").map((x) => x.trim());
    return { state: { x: "Done", "~": "Doing", " ": "To do" }[m[1]], text, who, when };
  });
  return { title: s.title, when: field(s.lines, "When"), done: field(s.lines, "Done when"), tasks,
    left: tasks.filter((t) => t.state !== "Done").length };
});
const now = stages.findIndex((s) => s.left);
const cls = { Done: "done", Doing: "doing", "To do": "todo" };
const stageHtml = stages.map((s, i) => {
  const n = s.tasks.length, d = n - s.left;
  return `<details class="stage"${i === now ? " open" : ""}><summary><span class="t"><b>${inline(s.title)}</b>${i === now ? '<span class="tag">Now</span>' : ""}<small>${inline(s.when)}</small></span><span class="count">${d} of ${n} done</span><span class="bar" aria-hidden="true"><i style="width:${(100 * d) / n}%"></i></span></summary><p class="dw"><b>Done when:</b> ${inline(s.done)}</p><ul class="tasks">${s.tasks.map((t) => `<li class="${cls[t.state]}"><span class="state">${t.state}</span><span>${inline(t.text)}</span><small>${[t.who, t.when].filter(Boolean).map(inline).join(", ")}</small></li>`).join("")}</ul></details>`;
}).join("");
const track = all.find((s) => s.title.startsWith("How we stay"));

const prd = sections(read("prd.md")).map((s) => {
  const b = s.lines.filter((l) => l.startsWith("- ")), p = s.lines.filter((l) => !l.startsWith("- "));
  return `<section><h3>${inline(s.title)}</h3>${p.map((l) => `<p>${inline(l)}</p>`).join("")}${b.length ? list(b) : ""}</section>`;
}).join("");

const risks = read("risks.md").split("\n").filter((l) => l.startsWith("| ")).slice(2).map((l) => {
  const [risk, level, what, plan, when] = l.split("|").slice(1, -1).map((c) => inline(c.trim()));
  return `<section><h3>${risk}<span class="tag${level === "High" ? " high" : ""}">${level}</span></h3><p>${what}.</p><p><b>What we do:</b> ${plan}.</p><small>${when}</small></section>`;
}).join("");

// Wonty's own decisions start at L32 (the web version's came before).
const decisions = read("decisions.md").split("\n").map((l) => l.match(/^\| L(\d+) \| ([^|]+) \| ([^|]+) \|/))
  .filter((m) => m && +m[1] >= 32).sort((a, b) => b[1] - a[1])
  .map((m) => `<li><small>L${m[1]}, ${m[2].trim()}</small><p>${inline(m[3].trim())}</p></li>`).join("");

writeFileSync(new URL("home.html", dir), `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Wonty roadmap</title>
<meta name="claude:search" content="The home page for the Wonty habit app project. It holds a roadmap of six stages that open to show their tasks, a one-page product requirements document (PRD), a short list of risks with what is being done about each, and a log of decisions. Similar to a project tracker or product plan.">
<style>
:root{color-scheme:light dark;--bg:light-dark(#f6f1e7,#1f1a17);--ink:light-dark(#2a2420,#f1e9dc);--soft:light-dark(#665a50,#b9ab9b);--card:light-dark(#fffdf8,#2a2420);--line:light-dark(#e3d8c6,#453a33);--band:light-dark(#b9d0db,#3f5a67);--deep:light-dark(#35596b,#9cc3d5)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,sans-serif;overflow-x:clip}
main{max-width:860px;margin:0 auto;padding:28px 18px 60px}
h1{font-size:clamp(32px,6vw,44px);line-height:1.05;margin:0 0 16px}h2{font-size:26px;margin:32px 0 12px}h3{font-size:18px;margin:0 0 4px}
p{margin:0 0 8px}ul{margin:0;padding-left:20px}small{color:var(--soft);font-size:14px}a{color:var(--deep)}
nav{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:20px}
nav a{padding:10px 16px;min-height:44px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--ink);text-decoration:none;font-weight:600}
nav a[aria-current]{background:var(--ink);color:var(--bg)}
a:focus-visible,summary:focus-visible{outline:3px solid var(--deep);outline-offset:2px}
.now{background:var(--band);border-radius:14px;padding:16px 18px;margin-bottom:18px}.now p:last-child{margin:0}
.stage,.sheet section,.log li{background:var(--card);border:1px solid var(--line);border-radius:14px;margin-bottom:10px;padding:14px 16px}
summary{cursor:pointer;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px 12px;align-items:center;list-style:none}
summary::-webkit-details-marker{display:none}
summary .t b{font-size:18px}summary .t small{display:block}.count{color:var(--soft)}.count::after{content:" +"}[open] .count::after{content:" \\2212"}
.tag{background:var(--band);border-radius:8px;padding:2px 8px;margin-left:8px;font-size:14px;font-weight:600}
.high{background:var(--ink);color:var(--bg)}
.bar{grid-column:1/-1;height:6px;border-radius:3px;background:var(--line);overflow:hidden}.bar i{display:block;height:100%;background:var(--deep)}
.dw{margin:14px 0 6px}
.tasks{list-style:none;padding:0}.tasks li{display:grid;grid-template-columns:56px minmax(0,1fr) auto;gap:10px;padding:9px 0;border-top:1px solid var(--line)}
.state{font-size:14px;font-weight:600;color:var(--soft)}.doing .state{color:var(--deep)}.done>span:nth-child(2){color:var(--soft)}
.log{list-style:none;padding:0}.log p{margin:2px 0 0}code{overflow-wrap:anywhere}
@media(max-width:560px){.tasks li{grid-template-columns:52px minmax(0,1fr)}.tasks small{grid-column:2}}
</style></head><body><main>
<h1>Wonty roadmap</h1>
<nav aria-label="Sections"><a href="#roadmap">Roadmap</a><a href="#prd">PRD</a><a href="#risks">Risks</a><a href="#decisions">Decisions</a><a href="https://miro.com/app/board/uXjVEAEn6Do=/">Miro board</a></nav>
<div class="view" data-view="roadmap"><div class="now"><p><b>Now:</b> ${inline(top("Now"))}</p><p><b>Launch target:</b> ${inline(top("Launch target"))}</p></div>${stageHtml}<h2>${inline(track.title)}</h2>${list(track.lines)}</div>
<div class="view sheet" data-view="prd"><h2>One-page PRD (draft)</h2>${prd}</div>
<div class="view sheet" data-view="risks"><h2>Risks, biggest first</h2>${risks}</div>
<div class="view" data-view="decisions"><h2>Decisions, newest first</h2><ul class="log">${decisions}</ul></div>
</main><script>{
const views=[...document.querySelectorAll(".view")];
const show=()=>{const h=location.hash.slice(1),id=views.some(v=>v.dataset.view===h)?h:"roadmap";
views.forEach(v=>v.hidden=v.dataset.view!==id);
document.querySelectorAll("nav a").forEach(a=>a.getAttribute("href")==="#"+id?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current"))};
addEventListener("hashchange",show);show();}</script></body></html>
`);
console.log(`home.html: ${stages.length} stages, ${stages.reduce((n, s) => n + s.tasks.length, 0)} tasks`);
