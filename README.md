# aviral07-code.github.io

Portfolio of Aviral Garg, AI & software engineer. Live at [aviral07-code.github.io](https://aviral07-code.github.io).

Static site built with [Astro](https://astro.build): MDX case studies, a WebGL2 "signal from noise" particle field, a hidden command terminal (press `` ` `` or Ctrl/⌘ K), light and dark themes. Every page works without JavaScript and respects reduced motion.

## Commands

```bash
npm install
npm run dev          # local dev server at http://localhost:4321
npm run build        # static site into dist/
npm run check        # type-check .astro and .ts files
```

Two exports are generated from the built site and committed under `public/assets/`. Build, start `npx astro preview --port 4321` in another shell, then:

```bash
npm run resume:pdf   # /resume page -> public/assets/resume.pdf (one Letter page)
npm run og           # link-preview cards -> public/assets/og/*.jpg (home + each case study)
```

Both need Playwright with Chromium installed; it is not a project dependency on purpose. Re-run them whenever the resume data or a case study's title, summary or glance numbers change.

## Where things live

| Path | What |
| --- | --- |
| `src/data/*.json` | Profile, projects, experience, skills, certificates, resume |
| `src/content/work/*.mdx` | Case studies (one file each; the slug is the file name) |
| `src/components/home/` | Home page sections |
| `src/components/case/` | Case-study figures (ladder, architecture, results table) |
| `src/scripts/signal/` | WebGL2 particle engine and its shapes |
| `src/pages/404.astro` | Not-found page that suggests the closest real page |

## Content rules

- Every number on the site and resume comes from the master portfolio guide. No new metrics.
- Prefer the honest framing: say what didn't work and how it was caught.
- Nothing private: no phone number, ID numbers, grades, salary or immigration dates.

## Deploy

Pushing to the default branch (`claude/portfolio-recruiter-appeal-1qrrrh`, or `main` if the repository moves to one) runs `.github/workflows/deploy.yml`, which builds and publishes to GitHub Pages. In the repository settings, **Pages → Source** must be set to **GitHub Actions**.

## Notes

- The particle field is skipped on machines without a hardware GPU (software WebGL), where it would cost more than it adds; those visitors see a static glow. Add `?webgl` to any URL to force it on.
- Fonts are self-hosted through Fontsource, with metric-matched local fallbacks so the page doesn't shift when they load.
