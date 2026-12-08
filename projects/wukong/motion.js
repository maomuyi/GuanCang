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
// Keep unfinished feedback separate from saved entries.
function openDB(name, table) {
  return new Promise((resolve, reject) => {
    const q = indexedDB.open(name, 1);
    q.onupgradeneeded = () => q.result.createObjectStore(table);
    q.onsuccess = () => resolve(q.result);
    q.onerror = () => reject(q.error);
  });
}
const draftDB = openDB("wukong-local-drafts", "forms").catch(() => null);
let savedDB;
function savedIdeas() {
  return (savedDB ??= openDB("ideas", "inbox").catch((error) => {
    savedDB = null;
    throw error;
  }));
}
async function writeIdea(key, value) {
  const db = await savedIdeas();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("inbox", "readwrite"),
      table = tx.objectStore("inbox");
    if (value) table.put(value, key);
    else table.delete(key);
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
  });
}
// Serialize one editor's writes. Fork only if a different tab changed its version.
function draftEditor(product) {
  const pref = "draft:" + product;
  let key = sessionStorage.getItem(pref) || product,
    version = null,
    queue = Promise.resolve();
  return (action, value) => {
    const job = queue.then(async () => {
      const db = await draftDB;
      if (!db) throw Error("storage");
      return new Promise((resolve, reject) => {
        const tx = db.transaction("forms", action === "get" ? "readonly" : "readwrite"),
          store = tx.objectStore("forms");
        let result,
          nextKey = key,
          nextVersion = version;
        if (action === "get") {
          const q = store.openCursor();
          let best = -1;
          q.onsuccess = () => {
            const c = q.result;
            if (!c) return;
            if (c.key === product || c.value.source === product) {
              const score =
                c.key === key && typeof key === "string" ? Infinity : c.value.updated || 0;
              if (score > best) {
                best = score;
                result = c.value;
                nextKey = c.key;
                nextVersion = result.version || "legacy";
              }
            }
            c.continue();
          };
        } else {
          const q = store.get(key);
          q.onsuccess = () => {
            const actual = q.result ? q.result.version || "legacy" : null;
            if (action === "delete") {
              if (actual === version) store.delete(key);
              nextVersion = null;
              nextKey = product;
              return;
            }
            if (actual !== version || typeof key !== "string") {
              if (actual === version && q.result) store.delete(key);
              nextKey = crypto.randomUUID();
            }
            nextVersion = crypto.randomUUID();
            store.put(
              {
                ...value,
                source: product,
                updated: Date.now(),
                version: nextVersion,
              },
              nextKey,
            );
          };
        }
        tx.oncomplete = () => {
          key = nextKey;
          version = nextVersion;
          if (typeof key === "string") sessionStorage.setItem(pref, key);
          else sessionStorage.removeItem(pref);
          resolve(result);
        };
        tx.onabort = () => reject(tx.error);
      });
    });
    queue = job.catch(() => {});
    return job;
  };
}
function undoBar(host, message, restore) {
  host.querySelector(".undoBar")?.remove();
  const bar = document.createElement("div"),
    button = document.createElement("button");
  bar.className = "undoBar";
  bar.setAttribute("role", "status");
  bar.append(message, button);
  button.textContent = "撤销";
  button.type = "button";
  button.onclick = () => {
    bar.remove();
    restore();
  };
  host.append(bar);
  reveal(bar);
  setTimeout(() => bar.remove(), 6000);
}
