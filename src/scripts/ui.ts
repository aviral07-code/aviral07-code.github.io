/* Shared interface behaviour for every page. Small, dependency-free, and quiet when "reduce motion" is on. */

const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
const root = document.documentElement;

/* ---------- Toast ---------- */
let toastTimer = 0;
export function toast(msg: string) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove("show"), 1900);
}

/* ---------- Theme: ripple from the button ---------- */
function applyTheme(next: "light" | "dark", origin?: { x: number; y: number }) {
  if (root.dataset.theme === next) return;
  const commit = () => {
    root.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch {}
    window.dispatchEvent(new CustomEvent("themechange", { detail: next }));
  };
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } };
  if (!doc.startViewTransition || reduce.matches) return commit();
  const x = origin?.x ?? innerWidth - 60;
  const y = origin?.y ?? 32;
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  root.style.setProperty("--rx", `${x}px`);
  root.style.setProperty("--ry", `${y}px`);
  root.style.setProperty("--rr", `${r}px`);
  root.classList.add("theme-ripple");
  doc.startViewTransition(commit).finished.finally(() => root.classList.remove("theme-ripple"));
}

document.querySelectorAll<HTMLButtonElement>("[data-theme-toggle]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const b = btn.getBoundingClientRect();
    applyTheme(root.dataset.theme === "light" ? "dark" : "light", { x: b.left + b.width / 2, y: b.top + b.height / 2 });
  });
});
window.addEventListener("set-theme", (e) => applyTheme((e as CustomEvent).detail));
matchMedia("(prefers-color-scheme: light)").addEventListener("change", (e) => {
  let saved: string | null = null;
  try { saved = localStorage.getItem("theme"); } catch {}
  if (!saved) applyTheme(e.matches ? "light" : "dark");
});

/* ---------- Live clock in Lexington ---------- */
const clocks = document.querySelectorAll<HTMLElement>("[data-clock]");
if (clocks.length) {
  const fmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });
  const tick = () => clocks.forEach((c) => (c.textContent = fmt.format(new Date())));
  tick();
  setInterval(tick, 20_000);
}

/* ---------- Keyboard hint: ⌘K on Mac, Ctrl K elsewhere ---------- */
if (!/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) {
  document.querySelectorAll("[data-kbd]").forEach((k) => (k.textContent = "Ctrl K"));
}

/* ---------- Nav: glass after scroll, active section ---------- */
const nav = document.querySelector<HTMLElement>("[data-nav]");
const onScroll = () => nav?.classList.toggle("scrolled", scrollY > 12);
onScroll();
addEventListener("scroll", onScroll, { passive: true });

if (location.pathname === "/") {
  const links = new Map<string, HTMLElement>();
  document.querySelectorAll<HTMLAnchorElement>(".nav-link").forEach((a) => links.set(a.hash.slice(1), a));
  const spy = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        links.forEach((a) => a.classList.remove("active"));
        links.get((en.target as HTMLElement).id)?.classList.add("active");
      });
    },
    { rootMargin: "-45% 0px -50% 0px" },
  );
  links.forEach((_, id) => { const s = document.getElementById(id); if (s) spy.observe(s); });
}

/* ---------- Mobile menu ---------- */
const menuBtn = document.querySelector<HTMLButtonElement>("[data-menu-toggle]");
const menu = document.getElementById("mobile-menu");
if (menuBtn && menu) {
  const set = (open: boolean) => {
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    menu.hidden = !open;
    root.style.overflow = open ? "hidden" : "";
  };
  menuBtn.addEventListener("click", () => set(Boolean(menu.hidden)));
  menu.querySelectorAll("[data-menu-link]").forEach((a) => a.addEventListener("click", () => set(false)));
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) set(false); });
}

/* ---------- Reveal on scroll ---------- */
const revealEls = document.querySelectorAll<HTMLElement>("[data-reveal]");
if (reduce.matches || !("IntersectionObserver" in window)) {
  revealEls.forEach((el) => el.classList.add("in"));
} else {
  const io = new IntersectionObserver(
    (entries) => entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }),
    { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
  );
  revealEls.forEach((el) => io.observe(el));
}

/* ---------- One-shot "measure" animations (counters, strike, dots) ---------- */
const measureEls = document.querySelectorAll<HTMLElement>("[data-measure]");
if (measureEls.length) {
  const io = new IntersectionObserver(
    (entries) => entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const el = en.target as HTMLElement;
      el.classList.add("measured");
      const count = el.querySelector<HTMLElement>("[data-countdown]");
      if (count && !reduce.matches) {
        const from = Number(count.dataset.countdown);
        let n = from;
        count.textContent = String(n);
        const step = () => { n -= 1; count.textContent = String(Math.max(n, 0)); if (n > 0) setTimeout(step, 120 + (from - n) * 18); };
        setTimeout(step, 500);
      }
      io.unobserve(el);
    }),
    { threshold: 0.4 },
  );
  measureEls.forEach((el) => io.observe(el));
}

/* ---------- Magnetic buttons (desktop only) ---------- */
if (finePointer.matches && !reduce.matches) {
  document.querySelectorAll<HTMLElement>("[data-magnetic]").forEach((el) => {
    const strength = Number(el.dataset.magnetic) || 0.28;
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      el.style.transform = `translate(${dx * strength}px, ${dy * strength}px)`;
    });
    el.addEventListener("pointerleave", () => {
      el.style.transition = "transform 0.6s cubic-bezier(.16,1,.3,1)";
      el.style.transform = "";
      setTimeout(() => (el.style.transition = ""), 600);
    });
  });

  /* Card tilt with a light glare that follows the cursor */
  document.querySelectorAll<HTMLElement>("[data-tilt]").forEach((card) => {
    const max = Number(card.dataset.tilt) || 5;
    let raf = 0;
    card.addEventListener("pointermove", (e) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        card.style.setProperty("--gx", `${px * 100}%`);
        card.style.setProperty("--gy", `${py * 100}%`);
        card.style.transform = `perspective(1100px) rotateX(${(0.5 - py) * max}deg) rotateY(${(px - 0.5) * max}deg)`;
      });
    });
    card.addEventListener("pointerleave", () => {
      cancelAnimationFrame(raf);
      card.style.transform = "";
    });
  });
}

/* ---------- Copy buttons ---------- */
document.querySelectorAll<HTMLButtonElement>("[data-copy]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const v = btn.dataset.copy!;
    navigator.clipboard?.writeText(v).then(() => {
      toast(`${btn.dataset.copyLabel || "copied"} ✓`);
      btn.classList.add("copied");
      setTimeout(() => btn.classList.remove("copied"), 1600);
    });
  });
});
