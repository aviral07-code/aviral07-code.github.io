// Render 1200×630 JPEG link-preview cards (LinkedIn, Slack, X, iMessage) into public/assets/og/.
// Each card is built from the live page's own text, so a card never says something the page doesn't.
// Usage: npm run build && npx astro preview --port 4321 (in another shell), then:
//   node scripts/og-image.mjs [http://localhost:4321]
// Needs Playwright with Chromium installed (not a project dependency on purpose).
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { mkdirSync, readFileSync } from "node:fs";

const { chromium } = createRequire(import.meta.url)("playwright");

const origin = (process.argv[2] ?? "http://localhost:4321").replace(/\/$/, "");
const outDir = fileURLToPath(new URL("../public/assets/og/", import.meta.url));
mkdirSync(outDir, { recursive: true });

/* Every built case study gets a card; the home card is the default for all other pages. */
const sitemap = await fetch(`${origin}/sitemap-0.xml`).then((r) => r.text()).catch(() => "");
const work = [...sitemap.matchAll(/<loc>[^<]*?\/work\/([^/<]+)\/?<\/loc>/g)].map((m) => m[1]);
if (!sitemap) {
  const files = readFileSync(fileURLToPath(new URL("../dist/sitemap-0.xml", import.meta.url)), "utf8");
  work.push(...[...files.matchAll(/\/work\/([^/<]+)\/?<\/loc>/g)].map((m) => m[1]));
}
const cards = [{ name: "home", path: "/" }, ...work.map((id) => ({ name: id, path: `/work/${id}/` }))];

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, reducedMotion: "reduce", colorScheme: "dark" });
const page = await ctx.newPage();

for (const card of cards) {
  await page.goto(origin + card.path, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(({ path }) => {
    const $ = (s) => document.querySelector(s);
    const txt = (s) => ($(s)?.textContent ?? "").replace(/\s+/g, " ").trim();
    const isCase = path.startsWith("/work/");

    const data = isCase
      ? {
          eyebrow: txt("header.hero .eyebrow"),
          title: txt("header.hero h1"),
          sub: txt("header.hero .one"),
          stats: [...document.querySelectorAll("header.hero .glance li")].slice(0, 4).map((li) => ({
            b: (li.querySelector("b")?.textContent ?? "").trim(),
            s: (li.querySelector("span")?.textContent ?? "").replace(/\s+/g, " ").trim(),
          })),
        }
      : {
          eyebrow: "AI & software engineer · Lexington, KY",
          title: "Aviral Garg",
          sub: txt(".hero-headline"),
          stats: null,
        };

    /* Signal from noise: scattered on the left, settled onto one clean line on the right. Seeded, so cards are stable. */
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const W = 1200, H = 630, N = 900;
    const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    let dots = "";
    for (let i = 0; i < N; i++) {
      const x = rnd() * W;
      const t = x / W;
      const line = H * 0.5 + Math.sin(t * Math.PI * 1.7 + 0.4) * 46 - t * 70;
      const amp = (1 - smooth(0.5, 0.92, t)) * H * 0.5;
      const y = line + (rnd() * 2 - 1) * amp;
      const settled = smooth(0.5, 0.95, t);
      const r = 0.8 + settled * 1.1 + rnd() * 0.6;
      const o = 0.1 + settled * 0.75;
      const c = rnd() < 0.85 - settled * 0.7 ? "#e8627f" : "#8fa0ff";
      dots += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${c}" opacity="${o.toFixed(2)}"/>`;
    }

    const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    const stats = data.stats?.length
      ? `<ul class="stats">${data.stats.map((x) => `<li><b>${esc(x.b)}</b><span>${esc(x.s)}</span></li>`).join("")}</ul>`
      : `<ul class="chips"><li>LLM agents</li><li>RAG</li><li>Reinforcement learning</li><li>Agent guardrails</li></ul>
         <p class="auth"><i></i>Authorized to work in the U.S. now · open to relocation</p>`;

    document.documentElement.setAttribute("data-theme", "dark");
    document.documentElement.style.cssText = "overflow:hidden;background:#090a12";
    document.body.className = "";
    document.body.innerHTML = `
      <div class="og ${isCase ? "case" : "home"}">
        <svg class="field" viewBox="0 0 ${W} ${H}" aria-hidden="true">${dots}</svg>
        <div class="veil"></div>
        <header><span class="logo"><em>~/</em>ag</span><span class="url">aviral07-code.github.io${path === "/" ? "" : esc(path.replace(/\/$/, ""))}</span></header>
        <main>
          <p class="eyebrow">${esc(data.eyebrow)}</p>
          <h1>${esc(data.title)}</h1>
          <p class="sub">${esc(data.sub)}</p>
        </main>
        <footer>${stats}</footer>
      </div>
      <style>
        body { margin: 0; }
        .og { position: relative; width: 1200px; height: 630px; overflow: hidden; background: radial-gradient(120% 90% at 85% 20%, #151632 0%, #090a12 60%); color: #ece9f3; font-family: var(--font-body); display: grid; grid-template-rows: auto 1fr auto; padding: 52px 64px 50px; box-sizing: border-box; }
        .og::after { content: ""; position: absolute; inset: 0; background-image: linear-gradient(rgba(255,255,255,.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.035) 1px, transparent 1px); background-size: 48px 48px; pointer-events: none; }
        .field { position: absolute; inset: 0; width: 100%; height: 100%; }
        .veil { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(9,10,18,.94) 0%, rgba(9,10,18,.8) 44%, rgba(9,10,18,.1) 74%, transparent 100%); }
        header, main, footer { position: relative; z-index: 1; }
        header { display: flex; justify-content: space-between; align-items: center; font-family: var(--font-mono); }
        .logo { padding: 7px 13px; border: 1px solid rgba(236,233,243,.22); border-radius: 10px; font-size: 22px; font-weight: 600; }
        .logo em { font-style: normal; color: #e8627f; }
        .url { font-size: 18px; color: #a59fb5; }
        main { align-self: center; max-width: ${isCase ? 860 : 820}px; }
        .eyebrow { margin: 0 0 18px; font-family: var(--font-mono); font-size: 19px; letter-spacing: .08em; text-transform: uppercase; color: #e8627f; }
        h1 { margin: 0; font-family: var(--font-display); font-weight: 400; font-size: ${isCase ? (data.title.length > 34 ? 62 : 72) : 112}px; line-height: .98; letter-spacing: -0.02em; }
        .sub { margin: 20px 0 0; font-size: ${isCase ? 25 : 30}px; line-height: 1.32; color: #c9c4d6; max-width: 760px; }
        .home .sub { font-family: var(--font-display); font-style: italic; font-size: 38px; line-height: 1.2; background: linear-gradient(115deg, #f08aa1 0%, #e8627f 40%, #8fa0ff 100%); -webkit-background-clip: text; background-clip: text; color: transparent; }
        .stats { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, 1fr); gap: 1px; background: rgba(236,233,243,.14); border: 1px solid rgba(236,233,243,.14); border-radius: 14px; overflow: hidden; }
        .stats li { display: grid; gap: 6px; align-content: start; padding: 16px 18px; background: rgba(13,14,25,.92); }
        .stats b { font-family: var(--font-mono); font-weight: 500; font-size: 27px; letter-spacing: -0.03em; background: linear-gradient(115deg, #f08aa1, #8fa0ff); -webkit-background-clip: text; background-clip: text; color: transparent; white-space: nowrap; }
        .stats span { font-size: 15px; line-height: 1.35; color: #a59fb5; }
        .chips { list-style: none; margin: 0 0 18px; padding: 0; display: flex; gap: 10px; font-family: var(--font-mono); font-size: 18px; }
        .chips li { padding: 7px 14px; border: 1px solid rgba(236,233,243,.2); border-radius: 999px; color: #d9d5e3; background: rgba(13,14,25,.7); }
        .auth { margin: 0; display: flex; align-items: center; gap: 10px; font-family: var(--font-mono); font-size: 18px; color: #a59fb5; }
        .auth i { width: 10px; height: 10px; border-radius: 50%; background: #7fd1b0; box-shadow: 0 0 0 5px rgba(127,209,176,.18); }
      </style>`;
  }, { path: card.path });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  const file = `${outDir}${card.name}.jpg`;
  await page.screenshot({ path: file, type: "jpeg", quality: 88, clip: { x: 0, y: 0, width: 1200, height: 630 } });
  console.log(`wrote ${file}`);
}

await browser.close();
