import profile from "./profile.json";
import projects from "./projects.json";
import experience from "./experience.json";
import skills from "./skills.json";
import certs from "./certs.json";

export { profile, projects, experience, skills, certs };

export type Project = (typeof projects)[number];
export type Role = (typeof experience)[number];

/** Case-study pages that exist right now. Cards only link to pages in this list. */
export const caseStudies = new Set<string>();

export function registerCaseStudies(slugs: string[]) {
  slugs.forEach((s) => caseStudies.add(s));
}

export interface Evidence {
  id: string;
  kind: "project" | "role" | "certificate" | "site";
  label: string;
  detail: string;
  href: string | null;
}

/** Resolve an evidence id (project, role, certificate) into something a chip can show and link to. */
export function resolveEvidence(id: string, built: Set<string>): Evidence | null {
  const p = projects.find((x) => x.id === id);
  if (p) {
    const href = built.has(p.id) ? `/work/${p.id}` : p.repo ?? "/#work";
    return { id, kind: "project", label: p.title, detail: p.when, href };
  }
  const r = experience.find((x) => x.id === id);
  if (r) return { id, kind: "role", label: `${r.title} · ${r.org}`, detail: r.dates, href: `/#experience` };
  if (id === "ibm-cert")
    return { id, kind: "certificate", label: certs.program.name, detail: certs.program.earned, href: certs.program.verify };
  if (id === "portfolio")
    return { id, kind: "site", label: "This site", detail: "hand-built, 2026", href: "https://github.com/aviral07-code/aviral07-code.github.io" };
  return null;
}

export function formatDate(iso: string) {
  const d = new Date(iso + "T12:00:00Z");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}
