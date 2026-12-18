// Scroll wheel picker (iOS style) for the Body step: a snapping list with the picked value in a band in the middle.
// Mouse wheel, trackpad, touch, drag, click and keyboard (arrows, Page Up/Down, Home/End) all work.
// It stays "unset" (muted, no value) until the rider touches it, so a default never passes as an answer.

const ROW = 36; // px, a multiple of 4 like every other size in the system

export function createWheel(root, { label, onPick }) {
  root.classList.add("wheel", "is-unset");
  root.setAttribute("role", "spinbutton");
  root.setAttribute("tabindex", "0");
  root.setAttribute("aria-label", label);
  const list = document.createElement("div");
  list.className = "wheel-list";
  root.append(list);

  let items = [], idx = 0, set = false, prog = 0, settleT = 0, raf = 0;

  // padding so the first and last rows can reach the middle band, whatever the wheel's height
  function pad() { const h = root.clientHeight; if (h) list.style.paddingBlock = `${(h - ROW) / 2}px`; }
  function paint() {
    const i = Math.round(list.scrollTop / ROW);
    [...list.children].forEach((el, k) => {
      const d = Math.abs(k - i);
      el.classList.toggle("is-on", d === 0);
      el.style.opacity = d === 0 ? "" : String(Math.max(0.18, 1 - d * 0.28));
    });
  }
  function aria() {
    const it = items[idx];
    if (!it) return;
    root.setAttribute("aria-valuenow", String(it.v));
    root.setAttribute("aria-valuetext", set ? it.label : `${it.label}, not set yet`);
    root.setAttribute("aria-valuemin", String(items[0].v));
    root.setAttribute("aria-valuemax", String(items[items.length - 1].v));
  }
  function go(i, { smooth = false, user = false } = {}) {
    idx = Math.max(0, Math.min(items.length - 1, i));
    if (!user) prog++;
    list.scrollTo({ top: idx * ROW, behavior: smooth && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "auto" });
    if (!user) setTimeout(() => prog--, smooth ? 400 : 50);
    paint(); aria();
  }
  function commit() {
    const i = Math.max(0, Math.min(items.length - 1, Math.round(list.scrollTop / ROW)));
    const changed = i !== idx || !set;
    idx = i;
    if (!set) { set = true; root.classList.remove("is-unset"); }
    aria();
    if (changed) onPick(items[idx]);
  }

  let user = false; // the next scroll comes from the rider
  list.addEventListener("scroll", () => {
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; paint(); });
    if (prog > 0 && !user) return;
    clearTimeout(settleT);
    settleT = setTimeout(() => { user = false; commit(); }, 110);
  }, { passive: true });
  for (const ev of ["pointerdown", "wheel", "touchstart"]) root.addEventListener(ev, () => { user = true; }, { passive: true });

  // drag with a mouse (touch and trackpads scroll natively)
  let drag = null;
  list.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse") return;
    drag = { y: e.clientY, top: list.scrollTop, moved: false };
    list.setPointerCapture(e.pointerId);
  });
  list.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dy = e.clientY - drag.y;
    if (Math.abs(dy) > 3) drag.moved = true;
    list.style.scrollSnapType = "none";
    list.scrollTop = drag.top - dy;
  });
  list.addEventListener("pointerup", (e) => {
    if (!drag) return;
    const moved = drag.moved; drag = null;
    list.style.scrollSnapType = "";
    if (moved) { user = true; go(Math.round(list.scrollTop / ROW), { smooth: true, user: true }); return; }
    // the list holds the pointer capture, so find the row under the pointer itself
    const row = document.elementFromPoint(e.clientX, e.clientY)?.closest(".wheel-item");
    if (row && list.contains(row)) { user = true; go(Number(row.dataset.i), { smooth: true, user: true }); setTimeout(commit, 260); }
  });
  // touch tap on a row
  list.addEventListener("click", (e) => {
    if (e.pointerType === "mouse") return;
    const row = e.target.closest(".wheel-item");
    if (row) { user = true; go(Number(row.dataset.i), { smooth: true, user: true }); setTimeout(commit, 260); }
  });

  root.addEventListener("keydown", (e) => {
    const step = { ArrowUp: -1, ArrowDown: 1, PageUp: -10, PageDown: 10, Home: -1e6, End: 1e6 }[e.key];
    if (step == null) {
      if ((e.key === "Enter" || e.key === " ") && !set) { e.preventDefault(); commit(); }
      return;
    }
    e.preventDefault();
    go(idx + (set ? step : 0), { smooth: true });
    commit();
  });

  // the wheel may be built while its step is hidden: place it again once it has a size
  new ResizeObserver(() => { if (root.clientHeight) { pad(); go(idx); } }).observe(root);

  return {
    // items: [{ v, label }]. keep: the value to stay on (nearest wins)
    setItems(next, keep) {
      items = next;
      list.replaceChildren(...items.map((it, i) => {
        const el = document.createElement("div");
        el.className = "wheel-item"; el.dataset.i = i; el.textContent = it.label;
        return el;
      }));
      pad();
      this.setValue(keep, set);
    },
    // move to the nearest value without telling the app. isSet: show it as the rider's answer
    setValue(v, isSet = set) {
      if (!items.length) return;
      let best = 0;
      if (v != null) items.forEach((it, i) => { if (Math.abs(it.v - v) < Math.abs(items[best].v - v)) best = i; });
      set = !!isSet;
      root.classList.toggle("is-unset", !set);
      requestAnimationFrame(() => { pad(); go(best); });
      idx = best; aria();
    },
    relayout() { pad(); go(idx); },
  };
}
