/* Hidden terminal + command palette.
   Open with ⌘K / Ctrl+K / backtick. Known commands run; anything else fuzzy-searches the site. */

interface Item { label: string; hint: string; href: string; external?: boolean; id?: string; tags?: string }
interface Data {
  name: string; role: string; location: string; email: string; workAuth: string; headline: string; currently: string;
  principles: { title: string; body: string }[];
  resume: string; linkedin: string; github: string;
  roles: { title: string; org: string; dates: string }[];
  index: Item[];
}

const root = document.getElementById("term");
const dataEl = document.getElementById("term-data");
if (root && dataEl) init(root, JSON.parse(dataEl.textContent || "{}") as Data);

function init(root: HTMLElement, data: Data) {
  const input = root.querySelector<HTMLInputElement>("#term-input")!;
  const log = root.querySelector<HTMLElement>("#term-log")!;
  const list = root.querySelector<HTMLUListElement>("#term-suggest")!;
  let lastFocus: Element | null = null;
  let matches: Item[] = [];
  let cursor = 0;
  const history: string[] = [];
  let hIdx = -1;
  let booted = false;

  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  const print = (html: string, cls = "") => {
    const div = document.createElement("div");
    div.className = "line " + cls;
    div.innerHTML = html;
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
  };

  const commands: Record<string, { help: string; run: (args: string[]) => void }> = {
    help: {
      help: "list commands",
      run: () => {
        Object.entries(commands).forEach(([k, v]) => print(`<span class="acc">${k.padEnd(10)}</span><span class="dim">${v.help}</span>`));
        print(`<span class="dim">…or just type to search pages and projects.</span>`);
      },
    },
    whoami: {
      help: "who is this?",
      run: () => {
        print(`<span class="ok">${esc(data.name)}</span> · ${esc(data.role)} · ${esc(data.location)}`);
        print(esc(data.headline));
        print(`<span class="dim">work auth:</span> ${esc(data.workAuth)}`);
      },
    },
    ls: {
      help: "list work (ls work) or roles (ls roles)",
      run: (args) => {
        if (args[0] === "roles" || args[0] === "experience") {
          data.roles.forEach((r) => print(`<span class="acc">${esc(r.dates.padEnd(22))}</span>${esc(r.title)} <span class="dim">· ${esc(r.org)}</span>`));
          return;
        }
        data.index.filter((i) => i.id).forEach((i) => print(`<span class="${i.hint === "case study" ? "ok" : "dim"}">${i.hint === "case study" ? "▸" : "·"}</span> ${esc(i.id!.padEnd(22))}<span class="dim">${esc(i.hint)}</span>`));
        print(`<span class="dim">open &lt;name&gt; to jump there</span>`);
      },
    },
    open: {
      help: "open a project or section, e.g. open risk",
      run: (args) => {
        const q = args.join(" ");
        if (!q) return print(`usage: open &lt;name&gt;`, "warn");
        const best = rank(q)[0];
        if (!best) return print(`open: nothing matches “${esc(q)}”`, "err");
        print(`opening <span class="acc">${esc(best.label)}</span>…`, "dim");
        go(best);
      },
    },
    cat: {
      help: "cat principles | cat now",
      run: (args) => {
        if (args[0] === "now") return print(esc(data.currently));
        if (args[0] === "principles" || !args[0]) {
          data.principles.forEach((p, i) => print(`<span class="acc">${i + 1}.</span> <span class="ok">${esc(p.title)}</span> ${esc(p.body)}`));
          return;
        }
        print(`cat: ${esc(args[0])}: no such file`, "err");
      },
    },
    resume: { help: "open the resume PDF", run: () => { print("opening resume.pdf…", "dim"); window.open(data.resume, "_blank", "noopener"); } },
    email: {
      help: "copy my email address",
      run: () => {
        navigator.clipboard?.writeText(data.email).then(
          () => print(`<span class="ok">copied</span> ${esc(data.email)}`),
          () => print(esc(data.email)),
        );
      },
    },
    theme: {
      help: "theme light | theme dark",
      run: (args) => {
        const t = args[0] === "light" || args[0] === "dark" ? args[0] : document.documentElement.dataset.theme === "light" ? "dark" : "light";
        window.dispatchEvent(new CustomEvent("set-theme", { detail: t }));
        print(`theme → <span class="acc">${t}</span>`);
      },
    },
    sudo: {
      help: "try it",
      run: (args) => {
        const what = args.join(" ");
        if (/hire/.test(what)) {
          print(`[sandbox] <span class="warn">denied</span>: “${esc(what)}” needs human approval.`);
          print(`[policy] escalating to a human… opening a direct line to Aviral.`, "dim");
          setTimeout(() => (location.href = `mailto:${data.email}?subject=${encodeURIComponent("Let's talk")}`), 900);
          return;
        }
        print(`[sandbox] <span class="err">blocked</span>: sudo is not on the allowlist.`);
        print(`<span class="dim">My voice agent blocked 14/14 escape attempts. This terminal is stricter. Try </span><span class="acc">sudo hire aviral</span>`);
      },
    },
    clear: { help: "clear the screen", run: () => { log.innerHTML = ""; } },
    exit: { help: "close the terminal", run: () => close() },
  };

  function score(item: Item, q: string): number {
    const hay = (item.label + " " + (item.id ?? "") + " " + (item.tags ?? "") + " " + item.hint).toLowerCase();
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    let s = 0;
    for (const t of terms) {
      const i = hay.indexOf(t);
      if (i === -1) {
        // subsequence fallback: "rsk" matches "risk"
        let j = 0;
        for (const ch of hay) if (ch === t[j]) j++;
        if (j < t.length) return 0;
        s += 1;
      } else s += i === 0 || hay[i - 1] === " " || hay[i - 1] === "-" ? 6 : 3;
    }
    if (item.hint === "case study") s += 1;
    return s;
  }
  const rank = (q: string) =>
    data.index.map((it) => ({ it, s: score(it, q) })).filter((r) => r.s > 0).sort((a, b) => b.s - a.s).map((r) => r.it);

  function go(item: Item) {
    if (item.external) { window.open(item.href, "_blank", "noopener"); return; }
    close();
    location.href = item.href;
  }

  function renderSuggest() {
    const q = input.value.trim();
    const first = q.split(/\s+/)[0]?.toLowerCase() ?? "";
    if (!q) {
      matches = data.index.filter((i) => i.hint === "case study" || i.hint === "section").slice(0, 7);
    } else if (commands[first]) {
      matches = [];
    } else {
      matches = rank(q).slice(0, 8);
    }
    cursor = Math.min(cursor, Math.max(matches.length - 1, 0));
    list.innerHTML = "";
    matches.forEach((m, i) => {
      const li = document.createElement("li");
      li.id = `term-opt-${i}`;
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", String(i === cursor));
      li.innerHTML = `<span>${esc(m.label)}</span><span class="h">${esc(m.hint)}${m.external ? " ↗" : ""}</span>`;
      li.addEventListener("mousemove", () => { if (cursor !== i) { cursor = i; paint(); } });
      li.addEventListener("click", () => go(m));
      list.appendChild(li);
    });
    input.setAttribute("aria-expanded", String(matches.length > 0));
    paint();
  }
  function paint() {
    list.querySelectorAll("li").forEach((li, i) => li.setAttribute("aria-selected", String(i === cursor)));
    const cur = list.children[cursor] as HTMLElement | undefined;
    if (cur) { input.setAttribute("aria-activedescendant", cur.id); cur.scrollIntoView({ block: "nearest" }); }
    else input.removeAttribute("aria-activedescendant");
  }

  function run(raw: string) {
    const line = raw.trim();
    if (!line) return;
    history.unshift(line);
    hIdx = -1;
    const [cmd, ...args] = line.split(/\s+/);
    const c = commands[cmd.toLowerCase()];
    if (c) {
      print(esc(line), "cmd");
      c.run(args);
    } else if (matches[cursor]) {
      go(matches[cursor]);
    } else {
      print(esc(line), "cmd");
      print(`command not found: ${esc(cmd)} · try <span class="acc">help</span>`, "err");
    }
    input.value = "";
    renderSuggest();
  }

  function open() {
    if (!root.hidden) return;
    lastFocus = document.activeElement;
    root.hidden = false;
    document.documentElement.style.overflow = "hidden";
    if (!booted) {
      booted = true;
      print(`<span class="dim">portfolio shell · type</span> <span class="acc">help</span> <span class="dim">for commands, or start typing to search.</span>`);
    }
    renderSuggest();
    requestAnimationFrame(() => input.focus());
  }
  function close() {
    if (root.hidden) return;
    root.hidden = true;
    document.documentElement.style.overflow = "";
    (lastFocus as HTMLElement | null)?.focus?.();
  }

  input.addEventListener("input", () => { cursor = 0; renderSuggest(); });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (matches.length) { cursor = (cursor + 1) % matches.length; paint(); }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!input.value && history.length) {
        hIdx = Math.min(hIdx + 1, history.length - 1);
        input.value = history[hIdx];
        return;
      }
      if (matches.length) { cursor = (cursor - 1 + matches.length) % matches.length; paint(); }
    } else if (e.key === "Enter") {
      e.preventDefault();
      run(input.value);
    } else if (e.key === "Tab" && !e.shiftKey) {
      const v = input.value.trim().toLowerCase();
      const cmd = Object.keys(commands).find((k) => k.startsWith(v) && v);
      const hit = matches[cursor]?.id;
      if (!cmd && !hit) return; // nothing to complete: Tab moves focus, handled below
      e.preventDefault();
      e.stopPropagation();
      input.value = cmd ? cmd + " " : "open " + hit;
      renderSuggest();
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  });

  // Keep focus inside the dialog: Tab cycles through the input, the output and the close button
  root.addEventListener("keydown", (e) => {
    if (e.key !== "Tab" || e.defaultPrevented) return;
    const items = [...root.querySelectorAll<HTMLElement>('input, button, [tabindex="0"]')].filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    e.preventDefault();
    const i = items.indexOf(document.activeElement as HTMLElement);
    const next = e.shiftKey ? (i <= 0 ? items.length - 1 : i - 1) : (i + 1) % items.length;
    items[next].focus();
  });

  root.querySelectorAll("[data-term-close]").forEach((el) => el.addEventListener("click", close));
  document.querySelectorAll("[data-term-open]").forEach((el) => el.addEventListener("click", open));

  document.addEventListener("keydown", (e) => {
    const t = e.target as HTMLElement;
    const typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      root.hidden ? open() : close();
    } else if (e.key === "`" && !typing && root.hidden) {
      e.preventDefault();
      open();
    }
  });
}
