// Contact sheet: one row per direction (laptop ask, laptop reveal, phone). node sheet.mjs <dir>
import { chromium } from "/Users/ante/Workplace/build-sprint/node_modules/.pnpm/playwright-core@1.64.1/node_modules/playwright-core/index.mjs";
import { existsSync, writeFileSync, unlinkSync } from "node:fs";
import { resolve } from "node:path";
const DIR = resolve(process.argv[2] ?? ".");
const names = { t1: "Panel", t2: "Quiet line", t3: "Edge card", t4: "Rings", t5: "Page", t6: "Strand", t7: "Timeline", t8: "Deck", t9: "Talk", t10: "Ledger" };
const rows = Object.entries(names).map(([id, n]) => {
  const pick = (...f) => f.map((x) => `${id}-${x}.png`).find((x) => existsSync(`${DIR}/${x}`));
  const imgs = [pick("laptop-ask"), pick("laptop-reveal"), pick("phone", "phone-ask")].filter(Boolean);
  return `<section><h2>${id.toUpperCase()} · ${n}</h2><div>${imgs.map((f) => `<figure><img src="file://${DIR}/${f}"><figcaption>${f}</figcaption></figure>`).join("")}</div></section>`;
});
const half = (a) => `<!doctype html><meta charset=utf-8><style>
body{margin:0;padding:28px;background:#0b1211;color:#e9e2d4;font:14px -apple-system,sans-serif}
h1{font:400 26px Georgia,serif;margin:0 0 18px} section{margin-bottom:22px} h2{font:400 17px Georgia,serif;margin:0 0 8px;color:#d3a66c}
section>div{display:flex;gap:14px;align-items:flex-start} figure{margin:0} img{display:block;height:330px;border:1px solid #2a3633;border-radius:6px}
figcaption{font-size:11px;color:#8a938f;margin-top:4px}</style><h1>Your thread · ten directions (${a})</h1>`;
const b = await chromium.launch({ channel: "chrome" });
for (const [part, rs] of [["1 of 2", rows.slice(0, 5)], ["2 of 2", rows.slice(5)]]) {
  const p = await b.newPage({ viewport: { width: 1500, height: 900 } });
  const tmp = `${DIR}/_sheet.html`;
  writeFileSync(tmp, half(part) + rs.join(""));
  await p.goto(`file://${tmp}`, { waitUntil: "load" });
  unlinkSync(tmp);
  await p.waitForTimeout(500);
  await p.screenshot({ path: `${DIR}/contact-sheet-${part[0]}.png`, fullPage: true });
}
await b.close();
