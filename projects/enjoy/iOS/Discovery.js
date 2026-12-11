// The existing catalog supplies the filtered records and actions. UIKit lays out
// the standard restaurant feed independently of web coordinates.
(() => {
  const keys = new WeakMap();
  let serial = 0,
    controls = new Map(),
    previous = "",
    scheduled = false;
  const text = (node) => node?.textContent.trim() || "";
  const all = (root, selector) => [...root.querySelectorAll(selector)];
  const visible = (node) => node && node.getClientRects().length > 0;
  function report() {
    scheduled = false;
    const next = new Map();
    function key(node) {
      if (!node) return "";
      if (!keys.has(node)) keys.set(node, String(++serial));
      const id = keys.get(node);
      next.set(id, node);
      return id;
    }
    const button = (node) => ({
      id: key(node),
      title: text(node),
      label: node.getAttribute("aria-label") || "",
      selected:
        node.getAttribute("aria-pressed") === "true" ||
        node.hasAttribute("aria-current"),
    });
    const buttons = (root, selector = "button") =>
      all(root, selector).filter(visible).map(button);
    const find = (selector) => document.querySelector(selector);
    const disclosure = (node) =>
      node
        ? { ...button(node.querySelector("summary")), expanded: node.open }
        : {};
    const personal = (b) => ({
      ...button(b),
      title: text(b.querySelector("b")) || text(b),
      detail: all(b, "small").map(text).join("\n"),
    });
    const input = find("#sgQuery"),
      filters = find(".branchFilters"),
      grid = find(".restaurantGrid");
    const select = filters?.querySelector("select");
    let model = { open: false };
    if (
      input &&
      select &&
      grid &&
      !grid.querySelector(".discoverRail,.railTitle") &&
      !find("#mapResults")?.childElementCount &&
      !find("#mapResults")?.textContent.trim()
    ) {
      const rows = all(grid, ".branchList .branchTile").map((tile) => {
        const card = tile.querySelector(".card"),
          img = card.querySelector("img");
        return {
          id: key(card),
          title: text(card.querySelector("b")),
          branch: text(card.querySelector("b + small")),
          facts: text(card.querySelector(".storeFacts > span:first-child")),
          photo: img?.getAttribute("src") || "",
          badge: text(card.querySelector("img + small")),
          save: button(tile.querySelector(".saveBranch")),
          dishes: all(tile, ".dishLinks button").map((b) => ({
            id: key(b),
            title: text(b.querySelector("span")),
            price: text(b.querySelector("strong")),
          })),
        };
      });
      const notice = find("#toast");
      model = {
        open: true,
        source: key(input),
        query: input.value,
        placeholder: input.placeholder,
        city: {
          id: key(find("#locationPicker")),
          title: text(find("#locationPicker span")) || city,
        },
        visit: button(find("header .visitButton")),
        settings: button(find("header .settingsLink")),
        help: button(find(".searchTools > .blue")),
        tabs: buttons(find(".feedTabs")),
        filter: key(select),
        selected: select.value,
        choices: [...select.options].map((o) => ({
          id: o.value,
          title: o.text,
        })),
        priced: button(filters.querySelector(".pricedOnly")),
        layout: button(filters.querySelector(".layoutChoice")),
        rows,
        empty:
          text(grid.querySelector(".noBranch")?.firstChild) ||
          text(find("#sgList > p")),
        footer: buttons(find("#sgList"), ".noBranch button,:scope > button"),
        drafts: disclosure(find("main > details.previous")),
        unfinished: all(m, ":scope > details.previous[open] button").map(
          button,
        ),
        personalTitle: text(find("#personalList h2")),
        personal: all(find("#personalList"), ":scope > button").map(personal),
        remaining: disclosure(find("#personalList details")),
        others: all(find("#personalList"), "details[open] button").map(
          personal,
        ),
        add: button(find(".addBranch")),
        inbox: all(m, ".memoryInbox > *").map((item) => ({
          detail: text(item.querySelector("small")),
          actions: item.matches("button") ? [button(item)] : buttons(item),
        })),
        recent: all(m, ".recentRail button").map((b) => ({
          id: key(b),
          title: text(b.querySelector("b")),
          detail: text(b.querySelector("small")),
          image: key(b.querySelector("img")),
        })),
        more: key(find(".phoneRecent .railTitle button")),
        dock: [
          "button:first-child",
          ".planNav",
          ".blue",
          ".savedNav",
          "button:nth-child(3)",
        ].map((selector) => button(find("body > nav " + selector))),
        notice: notice?.firstChild?.textContent || "",
        undo: key(notice?.querySelector("button")),
      };
    }
    controls = next;
    const signature = JSON.stringify(model);
    const y = window.discoveryRestoreY ?? scrollY;
    window.discoveryRestoreY = undefined;
    if (signature === previous) return;
    previous = signature;
    window.webkit.messageHandlers.device
      .postMessage({ action: "discovery", model, y })
      .catch(() => {
        previous = "";
      });
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(report);
  }
  window.discoveryImage = (id) => controls.get(id)?.src || "";
  window.discoveryAction = (id, action, value, y) => {
    const node = controls.get(id);
    if (!node?.isConnected || d.open) return;
    scrollTo(0, y);
    window.discoveryScroll = y;
    try {
      if (action === "input" || action === "select") {
        node.value = value;
        node.dispatchEvent(
          new Event(action === "input" ? "input" : "change", { bubbles: true }),
        );
      } else if (action === "search") {
        node.value = value;
        node.form.requestSubmit();
      } else node.click();
    } finally {
      window.discoveryScroll = undefined;
      schedule();
    }
  };
  new MutationObserver((changes) => {
    if (changes.some((change) => !d.contains(change.target))) schedule();
  }).observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["aria-pressed", "aria-current", "hidden", "open"],
  });
  document.addEventListener("input", schedule, true);
  document.addEventListener("change", schedule, true);
  report();
})();
