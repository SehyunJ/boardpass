// Tick ruler slider for the Body step (Dec 17), after Sehyun's reference
// (`design/ui-explore/ruler-slider/ref-tick-ruler.png`): a label on the left, a row of tick marks that the rider
// grabs and drags under a fixed center needle, and the value in a box on the right.
//
// It is a drop-in replacement for createWheel: same options ({ label, onPick }) and same API
// ({ setItems, setValue, relayout }), so app.js keeps one path for rules, checks and share links.
// Click and drag, trackpad and touch swipe, mouse wheel and the keyboard (arrows, Page Up/Down, Home/End) all work.
// It stays "unset" (muted) until the rider touches it, so a default never passes as an answer.

// px between two ticks. Set in CSS as `--rule-pitch` so phones can tighten it (20 desktop, 16 phone): on a
// 190 px phone track 20 px showed only nine ticks and every answer took a longer drag
const MAJOR = 5;  // every 5th tick is taller and darker

// Only one ruler is "live" (in hand) at a time: the one under the pointer or holding keyboard focus.
// It is drawn in the accent, every answered ruler behind it goes black.
let live = null;
function setLive(r) { if (live && live !== r) live.classList.remove("is-live"); live = r; r.classList.add("is-live"); }
function clearLive(r) { if (live === r) { live = null; r.classList.remove("is-live"); } }

// Options for other uses of the same ruler (the Board length board ruler, Dec 17):
// tickClass(item, i) names each tick instead of the every-5th major tick, onPaint(pos, item) runs on every frame the
// ticks move (pos = ticks from the first, with the fraction, so a label can glide with them), and valueBox: false
// leaves out the value box when the caller shows the value somewhere else.
export function createRuler(root, { label, onPick, tickClass = null, onPaint = null, valueBox = true }) {
  let PITCH = 20;
  root.classList.add("rule", "is-unset");

  const track = document.createElement("div");
  track.className = "rule-track";
  track.setAttribute("role", "spinbutton");
  track.setAttribute("tabindex", "0");
  track.setAttribute("aria-label", label);

  const ticks = document.createElement("div");
  ticks.className = "rule-ticks";
  const knob = document.createElement("i");
  knob.className = "rule-knob";
  knob.setAttribute("aria-hidden", "true");
  track.append(ticks, knob);

  const val = document.createElement("div");
  val.className = "rule-val";

  root.append(track);
  if (valueBox) root.append(val);

  let items = [], idx = 0, set = false, settleT = 0, raf = 0;
  // the tick last handed to onPick. go() moves idx on its own, so idx cannot tell a real move from a repeat
  let sent = -1;

  // padding so the first and last ticks can reach the needle, whatever the track's width
  function pad() {
    const p = parseFloat(getComputedStyle(root).getPropertyValue("--rule-pitch"));
    if (p > 0) PITCH = p;
    const w = track.clientWidth;
    if (w) ticks.style.paddingInline = `${(w - PITCH) / 2}px`;
  }

  function paint() {
    const i = Math.round(ticks.scrollLeft / PITCH);
    [...ticks.children].forEach((el, k) => {
      el.classList.toggle("is-on", k === i);
    });
    const it = items[Math.max(0, Math.min(items.length - 1, i))];
    if (it) val.textContent = it.label;
    if (onPaint && items.length) onPaint(ticks.scrollLeft / PITCH, it);
  }

  function aria() {
    const it = items[idx];
    if (!it) return;
    track.setAttribute("aria-valuenow", String(it.v));
    track.setAttribute("aria-valuetext", set ? it.label : `${it.label}, not set yet`);
    track.setAttribute("aria-valuemin", String(items[0].v));
    track.setAttribute("aria-valuemax", String(items[items.length - 1].v));
  }

  function go(i, { smooth = false } = {}) {
    idx = Math.max(0, Math.min(items.length - 1, i));
    const smoothly = smooth && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    ticks.scrollTo({ left: idx * PITCH, behavior: smoothly ? "smooth" : "auto" });
    // The ruler is first placed while its step is still hidden and its padding has just changed, so the browser
    // can clamp this scroll to 0 and leave every value at its lowest tick. Put it right on the next frame.
    if (!smoothly) requestAnimationFrame(() => {
      if (!drag && !user && Math.abs(ticks.scrollLeft - idx * PITCH) > 0.5) { ticks.scrollLeft = idx * PITCH; paint(); }
    });
    paint(); aria();
  }

  // The one place a value becomes the rider's answer. It also parks the ticks exactly on the landed tick and
  // turns snapping back on there, so the value box can never show a different number than the one committed
  // (CSS snap and our own scrollTo were racing for the last few pixels).
  // `at` is the tick a move already aims at. Without it the landed tick is read back from the scroll position,
  // which is only safe once the scrolling has stopped: reading it mid-glide committed a different number than
  // the value box ended up showing.
  function commit(at = null) {
    const i = Math.max(0, Math.min(items.length - 1, at ?? Math.round(ticks.scrollLeft / PITCH)));
    const changed = i !== sent || !set;
    idx = i; sent = i;
    user = false;
    ticks.style.scrollSnapType = "";
    if (at == null && Math.abs(ticks.scrollLeft - idx * PITCH) > 0.5) ticks.scrollTo({ left: idx * PITCH });
    paint();
    if (!set) { set = true; root.classList.remove("is-unset"); }
    aria();
    if (changed) onPick(items[idx]);
  }

  // Only a scroll the rider started may commit. Placing the ruler (first layout, a units switch, a share link)
  // scrolls it too, and snap can fire those scroll events late, so a timer alone would read them as an answer
  // and fill the whole step in before the rider touched it.
  let user = false;
  ticks.addEventListener("scroll", () => {
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; paint(); });
    if (!user || drag) return; // a drag commits when the rider lets go, not between two moves
    clearTimeout(settleT);
    settleT = setTimeout(commit, 110);
  }, { passive: true });
  for (const ev of ["pointerdown", "wheel", "touchstart"]) track.addEventListener(ev, () => { user = true; }, { passive: true });

  // a mouse wheel or a vertical trackpad swipe over the ruler moves it sideways
  track.addEventListener("wheel", (e) => {
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return; // a sideways swipe already scrolls natively
    e.preventDefault();
    ticks.style.scrollSnapType = "none";
    ticks.scrollLeft += e.deltaY;
    clearTimeout(settleT);
    settleT = setTimeout(commit, 110);
  }, { passive: false });

  // On a phone there is no hover, so a touched ruler stays the live one until another is touched. Only a mouse
  // leaving the track gives the live mark back, otherwise the accent would flash for as long as a finger is down.
  track.addEventListener("pointerenter", () => setLive(root));
  track.addEventListener("pointerdown", () => setLive(root));
  track.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse" && document.activeElement !== track) clearLive(root);
  });
  track.addEventListener("focus", () => setLive(root));
  track.addEventListener("blur", () => clearLive(root));

  // grab and drag with a mouse (touch and trackpads scroll natively)
  // Drag gain: a slow drag stays 1:1 so the rider can land on an exact tick, a fast one multiplies, because
  // weight is 271 ticks (60 to 330 lb) and at 1:1 that is about 5400 px of dragging end to end. Speed is the
  // pointer's own travel in px per ms, measured between two moves and smoothed so one jumpy frame cannot throw it.
  const SLOW = 0.4, FAST = 2.0, MAX_GAIN = 6;
  // letting go while still moving carries on this long at the release speed, so a flick overshoots a little
  const THROW_MS = 120;

  let drag = null;
  track.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse") return;
    drag = { x: e.clientX, pos: ticks.scrollLeft, moved: 0, t: performance.now(), v: 0 };
    root.classList.add("is-dragging");
    track.setPointerCapture(e.pointerId);
  });
  track.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const now = performance.now();
    const dx = e.clientX - drag.x;
    const v = dx / Math.max(1, now - drag.t); // signed, px per ms
    drag.v = drag.v * 0.6 + v * 0.4;
    const gain = 1 + Math.min(1, Math.max(0, (Math.abs(v) - SLOW) / (FAST - SLOW))) * (MAX_GAIN - 1);
    drag.moved += Math.abs(dx);
    drag.x = e.clientX; drag.t = now;
    ticks.style.scrollSnapType = "none";
    // keep our own position: reading scrollLeft back would lose the fraction and clamp at both ends
    drag.pos = Math.max(0, Math.min((items.length - 1) * PITCH, drag.pos - dx * gain));
    ticks.scrollLeft = drag.pos;
  });
  function endDrag(e) {
    if (!drag) return;
    const moved = drag.moved > 3;
    // a pointer that sat still before the button came up is not a throw, and neither is a slow careful drag:
    // below SLOW the ruler stays 1:1, so letting go lands on the tick under the knob and nowhere else
    const v = performance.now() - drag.t > 80 || Math.abs(drag.v) < SLOW ? 0 : drag.v;
    const pos = drag.pos;
    drag = null;
    root.classList.remove("is-dragging");
    clearTimeout(settleT);
    // a plain click jumps to the tick under the pointer, a drag lands on the tick nearest the needle plus its throw
    const mid = track.getBoundingClientRect().left + track.clientWidth / 2;
    const i = moved ? Math.round((pos - v * THROW_MS) / PITCH) : idx + Math.round((e.clientX - mid) / PITCH);
    go(i, { smooth: true });
    commit(i);
  }
  track.addEventListener("pointerup", endDrag);
  track.addEventListener("pointercancel", () => { drag = null; root.classList.remove("is-dragging"); ticks.style.scrollSnapType = ""; });

  // tap on a tick (touch)
  track.addEventListener("click", (e) => {
    if (e.pointerType === "mouse" || e.detail) return;
    const mid = track.getBoundingClientRect().left + track.clientWidth / 2;
    clearTimeout(settleT);
    const i = idx + Math.round((e.clientX - mid) / PITCH);
    go(i, { smooth: true });
    commit(i);
  });

  track.addEventListener("keydown", (e) => {
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10, Home: -1e6, End: 1e6 }[e.key];
    if (step == null) {
      if ((e.key === "Enter" || e.key === " ") && !set) { e.preventDefault(); commit(); }
      return;
    }
    e.preventDefault();
    const i = Math.max(0, Math.min(items.length - 1, idx + (set ? step : 0)));
    go(i, { smooth: true });
    commit(i);
  });

  // the ruler may be built while its step is hidden: place it again once it has a size
  new ResizeObserver(() => { if (track.clientWidth) { pad(); go(idx); } }).observe(track);

  return {
    // the slot in the label column, so the caller can put a unit word or the boot system select in it
    get unit() { return root.querySelector(".rule-unit"); },
    // the focusable part, for callers that move focus to the ruler
    get track() { return track; },
    // whether the rider has answered it
    get isSet() { return set; },
    // draw it as the one in hand without focus or a pointer, to show where to start (Body, Dec 17). The first
    // ruler the rider hovers or touches takes the mark over, as usual
    hint() { setLive(root); },

    // items: [{ v, label }]. keep: the value to stay on (nearest wins)
    setItems(next, keep) {
      items = next;
      ticks.replaceChildren(...items.map((it, i) => {
        const el = document.createElement("i");
        el.className = tickClass ? `rule-tick ${tickClass(it, i)}`.trim() : i % MAJOR === 0 ? "rule-tick is-major" : "rule-tick";
        return el;
      }));
      pad();
      // with no value to keep, stay where the ruler already is instead of snapping to the lowest tick
      this.setValue(keep ?? items[Math.min(idx, items.length - 1)]?.v, set);
    },

    // move to the nearest value without telling the app. isSet: show it as the rider's answer
    setValue(v, isSet = set) {
      if (!items.length) return;
      let best = 0;
      if (v != null) items.forEach((it, i) => { if (Math.abs(it.v - v) < Math.abs(items[best].v - v)) best = i; });
      set = !!isSet;
      root.classList.toggle("is-unset", !set);
      requestAnimationFrame(() => { pad(); go(best); });
      idx = best; sent = best; aria();
    },

    relayout() { pad(); go(idx); },
  };
}
