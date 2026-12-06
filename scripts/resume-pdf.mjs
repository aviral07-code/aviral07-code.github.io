// Export /resume to public/assets/resume.pdf so the PDF and the web page never disagree.
// Usage: npm run build && npx astro preview --port 4321 (in another shell), then:
//   node scripts/resume-pdf.mjs [http://localhost:4321/resume/]
// Needs Playwright with Chromium installed (not a project dependency on purpose).
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");

const url = process.argv[2] ?? "http://localhost:4321/resume/";
const out = fileURLToPath(new URL("../public/assets/resume.pdf", import.meta.url));

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(url, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
const pages = await page.evaluate(() => {
  const sheet = document.querySelector(".sheet");
  return sheet ? Math.ceil(sheet.getBoundingClientRect().height / (11 * 96)) : 0;
});
await page.pdf({ path: out, format: "Letter", printBackground: true, preferCSSPageSize: true });
await browser.close();
console.log(`wrote ${out}${pages > 1 ? ` (warning: sheet may run to ${pages} pages)` : ""}`);
