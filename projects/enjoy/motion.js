// Short, interruptible feedback. Never defer a state change until animation ends.
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const running = new Map();
function move(el, frames, ms = 180) {
  if (!el || reduced.matches || !el.animate) return;
  const previous = running.get(el);
  if (previous) {
    const style = getComputedStyle(el);
    for (const prop of Object.keys(frames[0])) frames[0][prop] = style[prop];
    previous.cancel();
  }
  const a = el.animate(frames, {
    duration: ms,
    easing: "cubic-bezier(.2,.78,.22,1)",
  });
  running.set(el, a);
  a.onfinish = a.oncancel = () => {
    if (running.get(el) === a) running.delete(el);
  };
}
reduced.addEventListener("change", () => {
  for (const a of running.values()) a.cancel();
});
function reveal(el, dy = 5) {
  move(el, [
    { opacity: 0.48, translate: "0 " + dy + "px" },
    { opacity: 1, translate: "0 0" },
  ]);
}
function pulse(el) {
  move(
    el,
    [
      { opacity: 0.55, scale: 0.97 },
      { opacity: 1, scale: 1 },
    ],
    135,
  );
}
document.addEventListener(
  "toggle",
  (e) => {
    if (e.target.matches("details[open]")) reveal(e.target.lastElementChild, 3);
  },
  true,
);
document.addEventListener("change", (e) => {
  if (e.target.matches("select,input[type=checkbox]")) pulse(e.target);
});
document.addEventListener(
  "load",
  (e) => {
    if (e.target.matches?.("img") && !e.target.complete) return;
    if (e.target.matches?.("img") && e.target.loading === "lazy")
      move(e.target, [{ opacity: 0.55 }, { opacity: 1 }], 150);
  },
  true,
);
new MutationObserver((changes) => {
  for (const c of changes) {
    const el = c.target.closest?.("output,[role=status]");
    if (el?.textContent) reveal(el, 2);
  }
}).observe(document.body, { subtree: true, childList: true });
// Preserve the menu, focused control and decoded images while the order changes.
function reconcile(parent, source) {
  const key = (node) =>
    node.nodeType === 1
      ? node.dataset.key || node.id || node.tagName + ":" + node.classList[0]
      : "#text";
  let at = parent.firstChild;
  for (const next of [...source.childNodes]) {
    let current = at;
    if (
      !current ||
      key(current) !== key(next) ||
      current.nodeName !== next.nodeName
    ) {
      current = [...parent.childNodes]
        .slice(
          at ? [...parent.childNodes].indexOf(at) : parent.childNodes.length,
        )
        .find((x) => key(x) === key(next) && x.nodeName === next.nodeName);
      if (!current) {
        parent.insertBefore(next, at);
        continue;
      }
      parent.insertBefore(current, at);
    }
    if (current.nodeType === 3) {
      if (current.data !== next.data) current.data = next.data;
    } else if (!current.isEqualNode(next)) {
      for (const a of [...current.attributes])
        if (!next.hasAttribute(a.name)) current.removeAttribute(a.name);
      for (const a of next.attributes)
        if (current.getAttribute(a.name) !== a.value)
          current.setAttribute(a.name, a.value);
      reconcile(current, next);
      if (current.tagName === "SELECT")
        current.value =
          current.querySelector("[selected]")?.value ||
          current.options[0]?.value;
    }
    at = current.nextSibling;
  }
  while (at) {
    const next = at.nextSibling;
    at.remove();
    at = next;
  }
}
function updateMeal(html) {
  if (!m.querySelector(".restaurant")) {
    page(html);
    return;
  }
  if (d.open) d.close();
  const old = new Map(
    [...m.querySelectorAll(".course")].map((el) => [
      el,
      el.getBoundingClientRect().top,
    ]),
  );
  const active = m.querySelector(".tabs .active"),
    left = active.getBoundingClientRect().left;
  const amount = m.querySelector(".tray [aria-live]").textContent;
  const t = document.createElement("template");
  t.innerHTML = html;
  reconcile(m, t.content);
  const tab = m.querySelector(".tabs .active");
  if (active !== tab) {
    const dx = left - tab.getBoundingClientRect().left;
    move(tab, [{ opacity: 0.55 }, { opacity: 1 }]);
    if (!reduced.matches && CSS.supports("selector(::after)")) {
      try {
        tab.animate(
          [{ transform: "translateX(" + dx + "px)" }, { transform: "none" }],
          { pseudoElement: "::after", duration: 165, easing: "ease-out" },
        );
      } catch {}
    }
  }
  const price = m.querySelector(".tray [aria-live]");
  if (price.textContent !== amount) pulse(price);
  const positions = [...m.querySelectorAll(".course")].map((el) => [
    el,
    el.getBoundingClientRect().top,
  ]);
  for (const [el, top] of positions) {
    if (top > innerHeight || top < -300) continue;
    if (!old.has(el)) {
      reveal(el);
      continue;
    }
    const prev = running.get(el);
    if (prev) prev.cancel();
    const dy = old.get(el) - el.getBoundingClientRect().top;
    if (Math.abs(dy) > 1)
      move(el, [
        { translate: "0 " + Math.max(-70, Math.min(70, dy)) + "px" },
        { translate: "0 0" },
      ]);
  }
}
