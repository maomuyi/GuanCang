// Swift owns layout and scrolling. Reuse the catalog's established commands,
// including links, validation, nested sheets and the native order reducer.
(() => {
  const ids = new WeakMap();
  let serial = 0,
    actions = new Map(),
    images = new Map(),
    imageKeys = new Map(),
    last = "",
    jump = "",
    queued = false;
  const text = (node) => node?.textContent.trim() || "";
  const all = (node, selector) => [...node.querySelectorAll(selector)];
  const visible = (node) =>
    !node.hidden && getComputedStyle(node).display !== "none";
  function key(node) {
    if (!ids.has(node)) ids.set(node, String(++serial));
    return ids.get(node);
  }
  function report() {
    queued = false;
    const shop = m.querySelector(".restaurant"),
      tray = m.querySelector(".tray"),
      tabs = m.querySelector(".tabs");
    const next = new Map(),
      photos = new Map(),
      sources = new Map();
    function action(node, stable) {
      if (!node) return {};
      const id = stable ? String(s) + ":" + stable : key(node);
      next.set(id, node);
      return {
        id,
        title: text(node),
        label: node.getAttribute("aria-label") || "",
        link: node.matches("a[href]") ? node.href : "",
        selected: node.getAttribute("aria-pressed") === "true",
        primary: node.classList.contains("blue"),
        disabled: !!node.disabled,
      };
    }
    const buttons = (root, selector) =>
      all(root, selector)
        .filter(visible)
        .map((node) => action(node));
    function image(root) {
      const src = root.querySelector("img")?.getAttribute("src");
      if (!src) return "";
      if (!src.startsWith("data:")) return src;
      const id = sources.get(src) || imageKeys.get(src) || "photo:" + ++serial;
      sources.set(src, id);
      photos.set(id, src);
      return id;
    }
    function dish(row) {
      const food = row.querySelector(".food,:scope > button"),
        quantity = row.querySelector(".quantity");
      const name = row.dataset.key;
      return {
        key: name,
        open: action(food),
        name: text(food.querySelector("b")),
        photo: image(food),
        badge: text(food.querySelector(".photoTag,.stripPhoto small")),
        past: text(food.querySelector(".phonePast")),
        original: text(food.querySelector("small[lang]")),
        note: text(food.querySelector("em")),
        price: text(row.querySelector(".priceLine strong,.stripPrice strong")),
        amount: text(quantity?.querySelector("b")),
        minus: action(
          quantity?.querySelector("button:not(:only-child):first-child"),
          name + "-minus",
        ),
        plus: action(
          quantity?.querySelector("button:last-child"),
          name + "-plus",
        ),
        size: action(row.querySelector(".sizeChoice")),
        ops: buttons(row, ".ops button"),
      };
    }
    // Keep optional warnings, provenance, previous visits and empty-menu actions.
    function blocks(nodes) {
      const result = [];
      for (const node of nodes) {
        if (node.nodeType === 3) {
          if (text(node)) result.push({ kind: "text", title: text(node) });
          continue;
        }
        if (node.nodeType !== 1 || !visible(node)) continue;
        if (node.matches("details")) {
          const summary = node.querySelector("summary");
          result.push({
            kind: "disclosure",
            ...action(summary),
            expanded: node.open,
          });
          if (node.open)
            result.push(
              ...blocks([...node.childNodes].filter((n) => n !== summary)),
            );
        } else if (node.matches("button,a"))
          result.push({ kind: "button", ...action(node) });
        else if (node.matches(".decision"))
          result.push({ kind: "tools", buttons: buttons(node, "button") });
        else if (node.querySelector("button,a,details"))
          result.push(...blocks(node.childNodes));
        else if (text(node))
          result.push({
            kind: "text",
            title: text(node),
            small: node.matches("small") || !!node.querySelector("small"),
          });
      }
      return result;
    }
    let model = { open: false };
    if (shop && tray && tabs) {
      const info = shop.querySelector(".shopInfo"),
        title = info.querySelector("h1"),
        grid = m.querySelector(".ordered,.menuGrid");
      const nodes = [...m.children],
        split = nodes.indexOf(tabs),
        end = nodes.indexOf(grid);
      const search = m.querySelector("#dishSearch"),
        notice = document.querySelector("#toast");
      model = {
        open: true,
        store: s,
        menu: mode === "menu",
        title: title.firstChild?.textContent.trim() || text(title),
        branch: text(title.querySelector(".phoneBranch")),
        address: text(info.querySelector(".address span")),
        meta: text(info.querySelector(".shopMeta,.shopCuisine")),
        back: action(shop.querySelector(".backShop")),
        save: action(info.querySelector(".actions button[aria-pressed]")),
        more: action(info.querySelector(".phoneMore")),
        covers: all(shop, ".plating button").map((b) => ({
          ...action(b),
          photo: image(b),
        })),
        credit: text(shop.querySelector(".credit")),
        gallery: action(shop.querySelector(".photoCount")),
        visit: buttons(info, ".visitRow button"),
        actions: buttons(
          info,
          ".actions > :not(.phoneMore):not([aria-pressed])",
        ),
        extra: blocks(
          [...info.childNodes].filter(
            (n) =>
              !n.matches?.(
                ".tableHead,.address,.visitRow,.actions,.shopMeta,.shopCuisine",
              ),
          ),
        ),
        strip: all(m, ".stripItem").map(dish),
        stripTitle: text(m.querySelector(".dishStrip h2")),
        before: blocks(
          nodes
            .slice(0, split)
            .filter((n) => !n.matches(".restaurant,.dishStrip,.scrollName")),
        ),
        tabs: buttons(tabs, "button:not(.exitMenu)"),
        tools: blocks(nodes.slice(split + 1, end).filter((n) => n !== search)),
        search: action(search, "search"),
        query: search?.value || "",
        placeholder: search?.placeholder || "",
        categories: buttons(grid, ".menuRail button"),
        rows: all(grid, ".course:not([hidden])").map(dish),
        empty: blocks(all(grid, ".items > :not(.course)")),
        after: blocks(nodes.slice(end + 1).filter((n) => n !== tray)),
        total: {
          ...action(tray.querySelector(".phoneTotal")),
          title: text(tray.querySelector("b")),
          detail: text(tray.querySelector("small")),
        },
        checkout: buttons(tray, "button"),
        notice: notice?.firstChild?.textContent || "",
        undo: action(notice?.querySelector("button")),
      };
    }
    actions = next;
    images = photos;
    imageKeys = sources;
    const signature = JSON.stringify(model),
      target = jump,
      y = window.restaurantRestoreY;
    jump = "";
    window.restaurantRestoreY = undefined;
    if (signature === last && !target && y == null) return;
    last = signature;
    window.webkit.messageHandlers.device
      .postMessage({ action: "restaurant", model, target, y: y ?? scrollY })
      .catch(() => {
        last = "";
      });
  }
  function schedule() {
    if (!queued) {
      queued = true;
      queueMicrotask(report);
    }
  }
  window.restaurantImage = (id) => images.get(id) || "";
  window.restaurantAction = (id, value, y, pinned) => {
    const node = actions.get(id);
    if (!node?.isConnected || node.disabled || d.open) return;
    window.discoveryScroll = y;
    try {
      if (node.matches("#dishSearch")) {
        node.value = value;
        node.dispatchEvent(new Event("input", { bubbles: true }));
      } else {
        if (node.matches(".fullMenuLink,.phoneTotal,.tray > button,.tabs button"))
          jump = "tabs";
        if (node.closest(".menuRail") && pinned) jump = "tabs";
        node.click();
      }
    } finally {
      window.discoveryScroll = undefined;
      schedule();
    }
  };
  new MutationObserver((changes) => {
    if (changes.some((c) => !d.contains(c.target))) schedule();
  }).observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["open", "hidden", "disabled", "aria-pressed", "src"],
  });
  m.addEventListener("input", schedule, true);
  report();
})();
