import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

/**
 * Case studies. One MDX file per flagship project in src/content/work/.
 * The file name is the URL: risk-aware-portfolio.mdx → /work/risk-aware-portfolio
 */
const work = defineCollection({
  loader: glob({ pattern: "**/*.mdx", base: "./src/content/work" }),
  schema: z.object({
    title: z.string(),
    seoTitle: z.string(),
    description: z.string().max(170),
    oneLine: z.string(),
    order: z.number(),
    when: z.string(),
    role: z.string(),
    area: z.string(),
    stack: z.array(z.string()),
    links: z.array(z.object({ label: z.string(), href: z.string(), note: z.string().optional() })).default([]),
    glance: z.array(z.object({ value: z.string(), label: z.string() })).default([]),
    quote: z.string().optional(),
    /** Particle shape behind the page header: network, bars, pods, noise or monogram. */
    signal: z.enum(["hero", "network", "bars", "pods", "dim", "monogram"]).default("dim"),
  }),
});

export const collections = { work };
