// Device services for the bundled document. MealBridge connects the Swift domain rules.
(() => {
  const native = (action, args = {}) =>
    webkit.messageHandlers.device.postMessage({ action, ...args });
  const encode = (blob) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(",")[1]);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  window.api = async (name, body) => {
    if (name === "resizePhoto") return native(name, {bytes:await encode(body.file),limit:body.limit,quality:body.quality});
    if (name === "read" || name === "coordinates") {
      if (body.size > 12 * 1024 * 1024) throw Error("image too large");
      const result = await native(name, { bytes: await encode(body) });
      if (name !== "read") return result;
      Object.defineProperty(result.blocks, "readingOrder", {value:result.lines});
      return result.blocks;
    }
    return native(name, body);
  };
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: (text) => native("copy", { text }) },
  });
  if (!crypto.randomUUID)
    crypto.randomUUID = () =>
      Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) =>
        v.toString(16).padStart(2, "0"),
      ).join("");
  async function share(a) {
    try {
      const bytes = a.href.startsWith("data:image/png;base64,")
        ? a.href.split(",")[1]
        : await encode(await (await fetch(a.href)).blob());
      await native("share", { name: a.download, bytes });
    } catch {
      alert("无法导出，请重试。");
    }
  }
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (this.download) return share(this);
    return click.call(this);
  };
  document.addEventListener(
    "click",
    (e) => {
      const a = e.target.closest("a[download]");
      if (a) {
        e.preventDefault();
        share(a);
      }
    },
    true,
  );
  const style = document.createElement("style");
  style.textContent =
    "input,textarea,select{font-size:16px}body{-webkit-text-size-adjust:100%}";
  document.head.append(style);
})();

// Phone-only presentation. Swift owns page history and order state.
(() => {
  const sheet = document.createElement("link");
  sheet.rel = "stylesheet";
  sheet.href = "Phone.css";
  document.head.append(sheet);
  const paths = {
    compass:
      '<circle cx="12" cy="12" r="9"/><path d="m16 8-2.4 5.6L8 16l2.4-5.6Z"/>',
    camera:
      '<path d="M3 8a2 2 0 0 1 2-2h3l1.5-2h5L16 6h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><circle cx="12" cy="13" r="4"/>',
    star: '<path d="m12 2.7 2.85 6 6.55.95-4.75 4.65 1.12 6.55L12 17.8l-5.77 3.05 1.12-6.55L2.6 9.65l6.55-.95Z"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.7"/><path d="m16 16 5 5"/>',
    back: '<path d="m15 5-7 7 7 7"/>',
    heart:
      '<path d="M20.5 5.8a5.6 5.6 0 0 0-8.5.7 5.6 5.6 0 0 0-8.5-.7c-2 2.3-1.5 5.8.7 8L12 21l7.8-7.2c2.2-2.2 2.7-5.7.7-8Z"/>',
    route: '<path d="m20 4-6 16-3-7-7-3Z"/>',
    book: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8m-8 4h6m-10 5h16"/>',
    people:
      '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m0-15a3 3 0 0 1 0 6m2 2a5 5 0 0 1 4 5v2"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    arrow: '<path d="M4 12h16m-7-7 7 7-7 7"/>',
  };
  for (const [name, path] of Object.entries(paths)) {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' +
      path +
      "</svg>";
    document.documentElement.style.setProperty(
      "--icon-" + name,
      'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")',
    );
  }
  document.querySelectorAll("nav button").forEach((button, i) => {
    button.textContent = ["找吃的", "拍菜单", "星图"][i];
  });
})();

// Give the branch its own line below the restaurant name.
// Format before the shared reconciler runs so quantity changes preserve focus.
(() => {
  const original = window.shopIntro;
  window.shopIntro = function () {
    const html = original();
    const name = shops[s][0];
    const split = name.indexOf(" · ");
    if (split < 1) return html;
    const brand = esc(name.slice(0, split));
    const branch = esc(name.slice(split + 3));
    return html.replace(
      "<h1>" + esc(name) + "</h1>",
      () =>
        "<h1>" + brand + '<span class="phoneBranch">' + branch + "</span></h1>",
    );
  };
})();

// Reuse the shared links, handlers and source notices in the phone action sheet.
(() => {
  const actions = window.placeActions;
  const context = window.menuContext;
  function splitActions(store) {
    const template = document.createElement("template");
    template.innerHTML = actions(store);
    const row = template.content.querySelector(".actions");
    const extra = document.createElement("div");
    extra.className = "phoneExtras";
    extra.append(
      ...row.querySelectorAll("a:not([title='Google Maps']), .sendBranch"),
    );
    const source = context(personal(store));
    if (source) extra.insertAdjacentHTML("beforeend", source);
    if (extra.childElementCount) {
      row.insertAdjacentHTML(
        "beforeend",
        '<button class="phoneMore" aria-haspopup="dialog">更多</button>',
      );
    }
    return { html: template.innerHTML, extra };
  }
  window.placeActions = (store) => splitActions(store).html;
  window.menuContext = () => "";
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".phoneMore")) return;
    const { extra } = splitActions(s);
    const details = extra.querySelector("details");
    if (details) details.open = true;
    show("<h2>门店与菜单</h2>" + extra.outerHTML);
  });
})();

// Keep the existing discovery actions and their handlers, including saved plan counts.
(() => {
  const cuisines = {
    coco: "新加坡菜",
    nk: "娘惹菜",
    jumbo: "海鲜",
    sm: "肉骨茶",
    dm: "中式点心",
  };
  let cuisineFilter = "",
    pricedOnly = false,
    largeCards = false;
  const matches = window.sgMatches;
  window.sgMatches = (place, term) => {
    const source = sgSource(place);
    if (
      source &&
      city === "新加坡" &&
      feedKind === "restaurant" &&
      ((cuisineFilter && cuisineFilter !== source.family) ||
        (pricedOnly && !source.priced))
    )
      return false;
    const cuisine = cuisines[source?.family];
    return matches(place, cuisine ? term.replace(cuisine, " ") : term);
  };
  const photo = window.sgCardPhoto;
  window.sgCardPhoto = (place, term) => {
    const source = sgSource(place);
    if (!source) return photo(place, term);
    const dish =
      matchedDish(place, term) ||
      source.rows.find((x) => x.art) ||
      source.rows[0];
    const price =
      dish.price == null
        ? "<em>价格待核</em>"
        : `<strong>S$${dish.price}${dish.sizes ? " 起" : ""}</strong>`;
    return (
      photo(place, term) +
      `<span class="storeFacts" data-branch="${sgRestaurants.indexOf(place)}"><span>${cuisines[source.family]} · ${source.rows.length} 道菜</span><span class="storeDish">${esc(dish.cn)} ${price}</span></span>`
    );
  };
  const tripDay = () =>
    sessionStorage.phoneDay >= todayLocal()
      ? sessionStorage.phoneDay
      : todayLocal();
  const eligibleToday = window.availableForPlan;
  window.availableForPlan = (i) =>
    eligibleToday(i) && (!dishInfo(i).until || dishInfo(i).until >= tripDay());
  const conditions = window.planConditions;
  window.planConditions = () => conditions() + ":" + tripDay();
  function whenLabel() {
    const day = tripDay(),
      label = day === todayLocal() ? "今天" : day.slice(5).replace("-", "/");
    return n + " 人 · " + label + " " + time;
  }
  function editVisit() {
    show(
      `<h2>用餐安排</h2><form id="visitForm"><label>人数<select name="party">${[1, 2, 3, 4, 5, 6].map((v) => `<option value="${v}" ${n === v ? "selected" : ""}>${v} 人</option>`).join("")}</select></label><label>日期<input required type="date" name="day" min="${todayLocal()}" value="${tripDay()}"></label><label>时间<input required type="time" name="hour" value="${time}"></label><div class="visitTimes">${["12:00", "18:00", "19:00", "20:00"].map((v) => `<button type="button">${v}</button>`).join("")}</div><button class="blue">应用</button></form>`,
    );
    const f = document.getElementById("visitForm");
    const party = f.elements.party,
      day = f.elements.day;
    const shortcuts = document.createElement("div");
    shortcuts.className = "partyChoices";
    shortcuts.setAttribute("role", "group");
    shortcuts.setAttribute("aria-label", "用餐人数");
    party.closest("label").hidden = true;
    party.closest("label").after(shortcuts);
    const dates = document.createElement("div");
    dates.className = "dateChoices";
    day.closest("label").after(dates);
    function choice(group, input, value, text) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = text;
      b.dataset.value = value;
      b.setAttribute("aria-pressed", input.value === value);
      b.onclick = () => {
        input.value = value;
        input.dispatchEvent(new Event("input", { bubbles: true }));
      };
      input.addEventListener("input", () =>
        b.setAttribute("aria-pressed", input.value === value),
      );
      group.append(b);
    }
    for (const o of party.options)
      choice(shortcuts, party, o.value, o.textContent);
    ["今天", "明天", "后天"].forEach((text, i) => {
      const date = new Date(todayLocal() + "T12:00:00");
      date.setDate(date.getDate() + i);
      choice(dates, day, date.toLocaleDateString("sv-SE"), text);
    });
    const mark = () =>
      f
        .querySelectorAll(".visitTimes button")
        .forEach((b) =>
          b.setAttribute(
            "aria-pressed",
            b.textContent === f.elements.hour.value,
          ),
        );
    f.querySelectorAll(".visitTimes button").forEach(
      (b) =>
        (b.onclick = () => {
          f.elements.hour.value = b.textContent;
          mark();
        }),
    );
    f.elements.hour.oninput = mark;
    mark();
    f.onsubmit = (e) => {
      e.preventDefault();
      const changed =
        n !== +f.elements.party.value ||
        time !== f.elements.hour.value ||
        tripDay() !== f.elements.day.value;
      n = +f.elements.party.value;
      time = f.elements.hour.value;
      sessionStorage.phoneDay = visitDate = f.elements.day.value;
      if (pendingWish) {
        pendingWish[1] = time;
        pendingWish[2] = String(n);
      }
      remember();
      if (m.querySelector(".restaurant")) {
        if (changed) offerPlan = true;
        meal();
      } else {
        document.querySelector(".visitButton").textContent = whenLabel();
        const day = document.getElementById("sgDay");
        if (day) {
          day.value = visitDate;
          day.onchange();
        }
        d.close();
      }
    };
  }
  const savePlan = window.saveForLater,
    resume = window.resumePlan;
  window.saveForLater = function () {
    savePlan();
    const field = d.querySelector("#futureMeal [name=date]");
    if (field) field.value = tripDay();
  };
  window.resumePlan = function (i) {
    const day = savedPlans()[i]?.date;
    if (day) sessionStorage.phoneDay = visitDate = day;
    resume(i);
  };
  const plans = window.planList;
  window.planList = function () {
    plans();
    d.querySelector(".sheetHeading").insertAdjacentHTML(
      "afterend",
      '<button class="friendsLink" onclick="groupHub()">朋友约饭 ›</button>',
    );
  };
  const settings = window.appSettings;
  window.appSettings = function () {
    settings();
    d.querySelector(".settingRows").insertAdjacentHTML(
      "afterbegin",
      '<button onclick="quiz()">我的口味</button>',
    );
  };
  const nav = document.querySelector("nav");
  nav.insertAdjacentHTML(
    "beforeend",
    '<button class="planNav" onclick="planList()">计划</button><button class="savedNav" onclick="savedPlaces()">想去</button>',
  );
  const header = document.querySelector("header");
  header.insertAdjacentHTML(
    "afterbegin",
    '<button class="visitButton"></button>',
  );

  function arrangeHome() {
    const search = m.querySelector(".searchTools");
    if (!search) return;
    phoneRecentMeals(search);
    header.querySelector(".visitButton").textContent = whenLabel();
    m.querySelector(".preferences")?.remove();
    search.querySelector("input").placeholder = "搜索餐厅、菜系或街区";
    search.querySelector(".findBar button").setAttribute("aria-label", "搜索");
    const day = document.getElementById("sgDay");
    if (day) {
      day.value = visitDate = tripDay();
      const changed = day.onchange;
      day.onchange = () => {
        if (day.value) {
          sessionStorage.phoneDay = day.value;
          header.querySelector(".visitButton").textContent = whenLabel();
        }
        changed();
      };
    }
  }
  const directoryIndex = (place) =>
    catalog.places.findIndex(
      (x) => x.name === place.name && x.address === place.address,
    );
  let railX = 0,
    allBranches = false;
  function arrangeCards() {
    const active = city === "新加坡" && feedKind === "restaurant";
    let filters = m.querySelector(".branchFilters");
    if (!active) {
      filters?.remove();
      return;
    }
    if (!filters) {
      filters = document.createElement("div");
      filters.className = "branchFilters";
      filters.innerHTML = `<select aria-label="按菜系筛选"><option value="">全部菜系</option>${Object.entries(
        cuisines,
      )
        .map(([id, label]) => `<option value="${id}">${label}</option>`)
        .join(
          "",
        )}</select><button class="pricedOnly">有标价</button><button class="layoutChoice"></button>`;
      m.querySelector("#sgList").before(filters);
      function resetList() {
        feedLimit = 12;
        allBranches = false;
        railX = 0;
        renderFeed(false);
      }
      filters.querySelector("select").onchange = (e) => {
        cuisineFilter = e.target.value;
        resetList();
      };
      filters.querySelector(".pricedOnly").onclick = () => {
        pricedOnly = !pricedOnly;
        resetList();
      };
      filters.querySelector(".layoutChoice").onclick = () => {
        largeCards = !largeCards;
        resetList();
      };
    }
    filters.querySelector("select").value = cuisineFilter;
    filters
      .querySelector(".pricedOnly")
      .setAttribute("aria-pressed", pricedOnly);
    filters.querySelector(".layoutChoice").textContent = largeCards
      ? "列表"
      : "大图";
    const grid = m.querySelector(".restaurantGrid");
    if (!grid || grid.querySelector(".branchTile")) return;
    const cards = [...grid.querySelectorAll(".card")];
    if (!cards.length) {
      if (cuisineFilter || pricedOnly) {
        grid.nextElementSibling?.matches("p") &&
          grid.nextElementSibling.remove();
        grid.innerHTML =
          '<div class="noBranch">没有符合条件的餐厅<button>清除筛选</button></div>';
        grid.querySelector("button").onclick = () => {
          cuisineFilter = "";
          pricedOnly = false;
          renderFeed(false);
        };
      }
      return;
    }
    const browse = largeCards && !allBranches;
    const rail = document.createElement("div"),
      list = document.createElement("div");
    rail.className = "discoverRail";
    list.className = "branchList";
    const seen = new Set();
    for (const card of cards) {
      const facts = card.querySelector(".storeFacts");
      if (!facts) continue;
      const j = Number(facts.dataset.branch),
        place = sgRestaurants[j],
        i = directoryIndex(place);
      const brand = card.querySelector("b").textContent;
      const featured = browse && !seen.has(brand) && seen.size < 5;
      seen.add(brand);
      const tile = document.createElement("div");
      tile.className = "branchTile";
      const save = document.createElement("button");
      save.className = "saveBranch";
      save.dataset.branch = j;
      save.setAttribute("aria-label", "想去 · " + place.name);
      save.setAttribute("aria-pressed", i >= 0 && favorites.has(i + 4));
      tile.append(card, save);
      if (!featured) {
        const source = sgSource(place),
          match = matchedDish(place, query || area);
        const options = [
          ...new Set(
            [match, ...source.rows.filter((r) => r.art), ...source.rows].filter(
              Boolean,
            ),
          ),
        ].slice(0, 2);
        const links = document.createElement("div");
        links.className = "dishLinks";
        for (const dish of options) {
          const button = document.createElement("button");
          button.innerHTML =
            "<span>" +
            esc(dish.cn) +
            "</span>" +
            (dish.price == null
              ? ""
              : ` <strong>S$${dish.price}${dish.sizes ? " 起" : ""}</strong>`);
          button.onclick = () => {
            enterBranch(j);
            if (!m.querySelector(".restaurant")) return;
            const id = menu().find((k) => {
              const x = dishInfo(k);
              return (
                x.sgOriginal === dish.raw ||
                x.raw === dish.raw ||
                x.cn === dish.cn
              );
            });
            if (id != null) inspectDish(id);
            else toast("当前菜单未显示这道菜，请检查忌口设置");
          };
          links.append(button);
        }
        tile.append(links);
      }
      (featured ? rail : list).append(tile);
    }
    if (allBranches) {
      grid.insertAdjacentHTML(
        "afterbegin",
        '<div class="railTitle"><h2>全部餐厅</h2><button class="collapseBranches">返回推荐</button></div>',
      );
      grid.querySelector(".collapseBranches").onclick = () => {
        allBranches = false;
        feedLimit = 12;
        renderFeed(false);
      };
    }
    if (rail.childElementCount) {
      grid.insertAdjacentHTML(
        "beforeend",
        '<div class="railTitle"><h2>按菜找店</h2><button class="seeBranches">查看全部 ›</button></div>',
      );
      grid.append(rail);
      rail.scrollLeft = railX;
      rail.onscroll = () => {
        railX = rail.scrollLeft;
      };
      grid.querySelector(".seeBranches").onclick = () => {
        allBranches = true;
        feedLimit = sgRestaurants.length;
        renderFeed(false);
      };
    }
    if (rail.childElementCount && list.childElementCount) {
      list.insertAdjacentHTML("afterbegin", "<h2>更多分店</h2>");
    }
    grid.append(list);
  }
  const render = window.renderFeed;
  window.renderFeed = function (...args) {
    // The legacy UIKit feed consumes a snapshot and scrolls independently
    // of the web view. Include the complete small legacy catalogue in it.
    if (city === "新加坡" && feedKind === "restaurant") feedLimit = sgRestaurants.length;
    render(...args);
    arrangeCards();
  };
  const bind = window.bindFeed;
  window.bindFeed = function () {
    bind();
    arrangeHome();
  };
  if (m.querySelector(".searchTools")) {
    renderFeed();
    arrangeHome();
  }
  document.addEventListener("click", (event) => {
    if (event.target.closest(".allPhotos [data-photo]")) {
      const i = Number(event.target.closest("[data-photo]").dataset.photo);
      const y = d.scrollTop;
      inspectDish(i);
      const back = d.querySelector(".dismiss");
      back.textContent = "返回菜图";
      back.onclick = () => {
        m.querySelector(".photoCount").click();
        d.scrollTop = y;
      };
      return;
    }
    if (event.target.closest(".photoCount")) {
      const photos = menu().filter((i) => i >= 8 && imageFor(dishInfo(i)));
      show(
        '<h2>菜图</h2><div class="allPhotos">' +
          photos
            .map(
              (i) =>
                `<button data-photo="${i}">${picture(i)}<b>${esc(food[i][0])}</b><small>${esc(imageLabel(dishInfo(i)))}</small></button>`,
            )
            .join("") +
          "</div>",
      );
      return;
    }
    if (event.target.closest(".visitButton")) return editVisit();
    const button = event.target.closest(".saveBranch");
    if (!button) return;
    const place = sgRestaurants[Number(button.dataset.branch)];
    let i = directoryIndex(place);
    try {
      if (i < 0)
        mutateCatalog((data) => {
          i = data.places.push({ ...place }) - 1;
        });
      const next = new Set(favorites);
      if (next.has(i + 4)) next.delete(i + 4);
      else next.add(i + 4);
      localStorage.favorites = JSON.stringify([...next]);
      favorites.clear();
      next.forEach((id) => favorites.add(id));
      m.querySelectorAll(
        '.saveBranch[data-branch="' + button.dataset.branch + '"]',
      ).forEach((b) => b.setAttribute("aria-pressed", next.has(i + 4)));
      toast(next.has(i + 4) ? "已加入想去" : "已移出想去");
    } catch {
      toast("未能保存，请检查本机空间");
    }
  });
  const intro = window.shopIntro;
  window.shopIntro = function () {
    const html = intro();
    const source = sgSource(personal(s));
    const ids = menu();
    const withPhotos = ids.filter((i) => i >= 8 && imageFor(dishInfo(i)));
    const info = source
      ? `<div class="shopCuisine">${cuisines[source.family]} · ${ids.length} 道菜</div>`
      : "";
    const head =
      html.includes('class="phoneBranch"') && source
        ? html.replace(
            "</span></h1>",
            " · " +
              cuisines[source.family] +
              " · " +
              ids.length +
              " 道菜</span></h1>",
          )
        : html.replace("<div class=address>", info + "<div class=address>");
    const name = esc(shops[s][0].split(" · ")[0]);
    const controls = `<div class="visitRow"><button class="visitButton">${whenLabel()}</button><button class="fullMenuLink" onclick="switchMode('${mode === "table" ? "menu" : "table"}');phoneScrollToOrder()">${mode === "table" ? "查看完整菜单" : "查看这一桌"}</button></div>`;
    const count = withPhotos.length;
    const cover =
      count > 1
        ? `<button class="photoCount" aria-label="查看全部菜图">${count} 张菜图</button>`
        : "";
    const summary =
      `<div class="scrollName">${name}</div>` +
      head
        .replace("<div class=shopInfo>", () => cover + "<div class=shopInfo>")
        .replace(
          '<div class="actions">',
          () => controls + '<div class="actions">',
        );
    if (mode !== "table" || !withPhotos.length) return summary;
    const cards = withPhotos
      .map((i) => {
        const x = dishInfo(i);
        const label =
          x.generatedImage && !x.photo && !publicArt(x)
            ? "AI 示意"
            : !x.photo
              ? "参考图"
              : "";
        const price = food[i][2];
        return `<div class="stripItem" data-key="photo-${i}"><button type="button" onclick="inspectDish(${i})"><span class="stripPhoto"><img loading="lazy" src="${esc(imageFor(x))}" alt="">${label ? `<small>${label}</small>` : ""}</span><b>${esc(food[i][0])}</b></button><div class="stripPrice"><strong>${price == null ? "待核价" : esc(cash(price))}</strong>${reference(x)?.row.sizes ? `<button class="sizeChoice" onclick="inspectDish(${i})">选规格</button>` : menuQuantity(i)}</div></div>`;
      })
      .join("");
    return (
      summary +
      `<section class="dishStrip"><div><h2>看图选菜</h2></div><div class="stripRail">${cards}</div></section>`
    );
  };
})();

// The price summary stays reachable even when the dish gallery fills the screen.
(() => {
  const update = window.updateMeal;
  window.updateMeal = (html) =>
    update(
      html.replace(
        "<div aria-live=polite><b>",
        '<div class="phoneTotal" role="button" tabindex="0" aria-live=polite><b>',
      ),
    );
  window.phoneScrollToOrder = () => {
    const tabs = document.querySelector("main .tabs");
    if (!tabs) return;
    const above = tabs.previousElementSibling;
    scrollBy(
      0,
      above.getBoundingClientRect().bottom -
        52 +
        parseFloat(getComputedStyle(above).marginBottom),
    );
  };
  function pinTitle() {
    const cover = m.querySelector(".restaurant");
    document.body.classList.toggle(
      "pinTitle",
      !!cover &&
        cover.querySelector(".shopInfo").getBoundingClientRect().top < 5,
    );
  }
  window.addEventListener("scroll", pinTitle, { passive: true });
  const switchTab = window.switchMode;
  window.switchMode = (next) => {
    const pinned =
      document.querySelector("main .tabs")?.getBoundingClientRect().top <= 1;
    switchTab(next);
    if (pinned) window.phoneScrollToOrder();
  };
  function jump(event) {
    if (!event.target.closest(".phoneTotal")) return;
    if (event.type === "keydown" && !["Enter", " "].includes(event.key)) return;
    event.preventDefault();
    switchMode("table");
    window.phoneScrollToOrder();
  }
  document.addEventListener("click", jump);
  document.addEventListener("keydown", jump);
})();

// Sheet presentation is local to the phone. Retain the shared form elements,
// validation and submit handlers. Swift tracks changes for each live sheet.
(() => {
  const dialog = document.querySelector("body > dialog");
  const parents = new WeakMap();
  const formState = (action, close, extra = {}) =>
    enjoyDomain.call("form", {action, id:close ? key(close) : undefined, ...extra});
  const guarded =
    "#futureMeal,#correction,#visitForm,#newPlace,#friendVote,.sampleTaste,#incoming";
  const closeButton = () =>
    dialog.querySelector(
      ":scope > .dismiss,:scope > .sheetHeading > .dismiss,:scope > .dishBar > .dismiss",
    );
  function fold(title, nodes) {
    const group = document.createElement("details");
    group.className = "phoneFields";
    const summary = document.createElement("summary");
    summary.textContent = title;
    group.append(summary, ...nodes.filter(Boolean));
    return group;
  }
  function organizeEdit(f) {
    const field = (name) => f.elements.namedItem(name)?.closest("label");
    const raw = field("raw"),
      price = field("price"),
      cn = field("cn");
    if (!raw || !price) return;
    const basic = group(raw, ...(cn ? [cn] : []), price);
    f.prepend(basic);
    const info = fold("来源和有效期", ["period", "source", "until"].map(field));
    const foodInfo = fold(
      "食材、份量和吃法",
      ["ingredients", "serves", "description"].map(field),
    );
    const photo = fold("我的菜图", ["picture", "removePhoto"].map(field));
    const nutrition = f.querySelector("details.more");
    nutrition.before(group(photo, foodInfo, info));
    info.parentElement.append(nutrition);
    nutrition.querySelector("summary").textContent = "规格和热量";
    f.addEventListener(
      "invalid",
      (e) => {
        const group = e.target.closest("details");
        if (group) group.open = true;
      },
      true,
    );
  }
  function organizeFees(f) {
    const out = f.querySelector("output");
    f.prepend(out);
    const expanded = Number(f.elements.rate.value) > 0;
    const group = fold("换算币种", [
      f.elements.unit.closest("label"),
      f.elements.rate.closest("label"),
    ]);
    group.open = expanded;
    f.append(group);
    f.querySelector("[name=compound]")
      .closest("label")
      .classList.add("compound");
  }
  function organizeSwaps() {
    for (const button of dialog.querySelectorAll(
      'section > button[onclick^="replaceDish("]',
    )) {
      const ids = button
        .getAttribute("onclick")
        .match(/replaceDish\((\d+),\s*(\d+)\)/);
      if (!ids) continue;
      const old = +ids[1],
        i = +ids[2],
        row = button.closest("section");
      const a = food[old][2],
        b = food[i][2],
        delta = a == null || b == null ? null : b - a;
      const diff =
        delta == null
          ? ""
          : delta === 0
            ? "同价"
            : (delta > 0 ? "+" : "−") + cash(Math.abs(delta));
      const note = row.querySelector("small");
      const item = i >= 8 ? dishInfo(i) : null;
      const art = item ? imageFor(item) : i + ".jpg";
      const info = document.createElement("div");
      info.innerHTML =
        "<b>" +
        esc(food[i][0]) +
        '</b><div class="swapPrice">' +
        esc(cash(b)) +
        (diff ? " <small>" + esc(diff) + "</small>" : "") +
        "</div>";
      if (note) info.append(note);
      row.className = "phoneSwap";
      row.replaceChildren();
      if (art) {
        const thumb = document.createElement("img");
        thumb.src = art;
        thumb.alt = item ? imageLabel(item) : "示意图";
        thumb.loading = "lazy";
        row.append(thumb);
      }
      button.textContent = "换这道";
      button.setAttribute("aria-label", "换成" + food[i][0]);
      row.append(info, button);
      row.dataset.search = [food[i][0], food[i][1], item?.ingredients]
        .join(" ")
        .toLowerCase();
      row.onclick = (e) => {
        if (!e.target.closest("button")) button.click();
      };
    }
    const rows = [...dialog.querySelectorAll(".phoneSwap")];
    if (rows.length < 5) return;
    const search = document.createElement("input");
    search.type = "search";
    search.className = "swapSearch";
    search.placeholder = "搜菜名或食材";
    search.setAttribute("aria-label", "搜索替换菜品");
    const empty = document.createElement("p");
    empty.textContent = "没有匹配的菜品";
    empty.hidden = true;
    rows[0].before(search, empty);
    search.oninput = () => {
      let count = 0;
      for (const row of rows) {
        row.hidden = !row.dataset.search.includes(
          search.value.trim().toLowerCase(),
        );
        if (!row.hidden) count++;
      }
      empty.hidden = count > 0;
      dialog.scrollTop = 0;
    };
  }
  function organizeBallot(list) {
    const controls = new Map(),
      votes = new Set();
    function decorate() {
      for (const select of list.querySelectorAll("select[data-dish]")) {
        const label = select.closest("label");
        if (
          !label ||
          label.nextElementSibling?.classList.contains("voteButtons")
        )
          continue;
        const id = select.dataset.dish;
        const note = label.querySelector("small");
        if (note?.textContent.trim() === "0 人想吃") note.hidden = true;
        select.hidden = true;
        let choices = controls.get(id);
        if (!choices) {
          choices = document.createElement("div");
          controls.set(id, choices);
          choices.className = "voteButtons";
          choices.setAttribute("role", "group");
          choices.setAttribute("aria-label", label.firstChild.textContent);
          for (const value of ["yes", "", "no"]) {
            const b = document.createElement("button");
            b.type = "button";
            b.textContent = { yes: "想吃", "": "都可以", no: "不吃" }[value];
            b.dataset.vote = value;
            b.onclick = () => {
              const field = list.querySelector(
                'select[data-dish="' + id + '"]',
              );
              if (field.value === value) return;
              const voter = list.querySelector(
                "[data-person][aria-pressed=true]",
              ).dataset.person;
              const key = voter + ":" + id;
              if (value) votes.add(key);
              else votes.delete(key);
              const top = b.getBoundingClientRect().top;
              field.value = value;
              field.dispatchEvent(new Event("change", { bubbles: true }));
              decorate();
              if (!votes.size) formState("clear",closeButton());
              dialog.scrollTop += b.getBoundingClientRect().top - top;
              b.focus({ preventScroll: true });
            };
            choices.append(b);
          }
        }
        for (const b of choices.children)
          b.setAttribute("aria-pressed", select.value === b.dataset.vote);
        label.after(choices);
      }
    }
    list.addEventListener("click", (e) => {
      const person = e.target.closest("[data-person]");
      if (!person) return;
      const id = person.dataset.person;
      decorate();
      const active = list.querySelector('[data-person="' + id + '"]');
      if (!active) return;
      dialog.scrollTop = 0;
      active.parentElement.scrollLeft = Math.max(
        0,
        active.offsetLeft - active.parentElement.clientWidth / 2,
      );
      active.focus({ preventScroll: true });
    });
    decorate();
    new MutationObserver(decorate).observe(list, { childList: true });
  }
  let transition;
  function rememberParent(previous, parent) {
    transition = { previous, parent };
    setTimeout(() => {
      if (transition?.previous === previous) transition = null;
    }, 0);
  }
  function group(...nodes) {
    const box = document.createElement("div");
    box.className = "insetGroup";
    box.append(...nodes.filter(Boolean));
    return box;
  }
  function symbol(node, name, color) {
    if (!node) return;
    node.dataset.nativeIcon = name;
    node.classList.add("symbolRow");
    node.style.setProperty(
      "--glyph",
      "var(--sf-" + name.replaceAll(".", "-") + ")",
    );
    if (color) {
      const icon = document.createElement("span");
      icon.className = "settingsIcon";
      icon.setAttribute("aria-hidden", "true");
      icon.style.backgroundColor = color;
      node.prepend(icon);
    }
  }
  function settingsSheet(language) {
    const label = language.closest("label"),
      rows = dialog.querySelector(".settingRows");
    const [taste, manual, privacy] = rows.querySelectorAll("button");
    symbol(label, "textformat", "#3973e5");
    symbol(taste, "person.crop.circle", "#8a5cd6");
    symbol(manual, "square.and.pencil", "#ec8423");
    symbol(privacy, "lock.shield", "#299267");
    rows.remove();
    dialog.append(group(label, taste), group(manual), group(privacy));
    for (const button of [taste, manual, privacy])
      button.classList.add("discloseRow");
  }
  function fileRow(label) {
    const input = label.querySelector("input");
    input.classList.add("srOnly");
    input.tabIndex = -1;
    label.tabIndex = 0;
    label.setAttribute("role", "button");
    label.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        input.click();
      }
    };
    return label;
  }
  function privacySheet() {
    const notes = [...dialog.querySelectorAll(":scope > p")];
    const [clear, backup, erase] = dialog.querySelectorAll(":scope > button");
    const [importer, restore] = dialog.querySelectorAll(":scope > label");
    const status = dialog.querySelector("#restoreStatus");
    symbol(clear, "location");
    symbol(backup, "square.and.arrow.up");
    symbol(fileRow(importer), "doc.badge.plus");
    symbol(fileRow(restore), "square.and.arrow.down");
    symbol(erase, "trash");
    erase.classList.add("destructive");
    const info = fold("数据如何使用", notes.slice(0, 3));
    notes[3].textContent = "备份含照片、地址和口味，请妥善保管。";
    dialog.append(
      group(backup, restore),
      notes[3],
      status,
      group(importer),
      group(clear, info),
      group(erase),
    );
  }
  function storeForm(f, heading) {
    const edit = f.id === "branchForm",
      labels = [...f.querySelectorAll(":scope > label")];
    const required = group(...labels.slice(0, 3));
    const action = f.querySelector("button.blue");
    const out = f.querySelector("output");
    heading.textContent = edit ? "门店资料" : "添加门店";
    const secondary = edit
      ? fold("座位、预约和菜单", labels.slice(3))
      : f.querySelector("details");
    if (!edit) {
      const currency = labels[3];
      required.append(currency);
      const note = f.querySelector(":scope > small");
      if (note?.textContent.includes("手动添加")) note.remove();
    } else {
      secondary.querySelector("[name=official]").type = "url";
      secondary.querySelector("[name=official]").placeholder = "https://";
      secondary.querySelector("[name=official]").autocapitalize = "none";
      f.addEventListener(
        "invalid",
        (e) => {
          const box = e.target.closest("details");
          if (box) box.open = true;
        },
        true,
      );
    }
    for (const label of labels.slice(0, 3)) {
      const input = label.querySelector("input");
      input.placeholder = "必填";
    }
    f.prepend(required);
    if (secondary) required.after(group(secondary));
    action.textContent = edit ? "保存" : "进入门店";
    f.append(out, action);
  }
  function shareSheet(raw, heading) {
    const data = JSON.parse(raw.value);
    const copy = dialog.querySelector('[onclick="copyPacket(this)"]');
    const note = dialog.querySelector(":scope > p");
    const help = dialog.querySelector(":scope > details");
    const extra = dialog.querySelector('[onclick="groupHub()"]');
    const preview = document.createElement("div");
    preview.className = "packetCard";
    const dishes = data.dishes || [];
    const title = data.shop || data.alias || heading.textContent;
    preview.innerHTML = "<b>" + esc(title) + "</b>";
    if (dishes.length) {
      const list = document.createElement("div");
      list.className = "packetDishes";
      for (const x of dishes) {
        const row = document.createElement("div");
        const detail = x.qty
          ? "× " + x.qty
          : x.price == null
            ? ""
            : data.unit + " " + x.price;
        row.innerHTML =
          "<span>" +
          esc(x.name) +
          (x.again ? " · 想再点" : "") +
          "</span><span>" +
          esc(detail) +
          "</span>";
        list.append(row);
      }
      preview.append(fold(dishes.length + " 道菜", [list]));
      if (data.flavours?.length)
        preview.append(document.createTextNode(data.flavours.join("、")));
    } else {
      preview.insertAdjacentHTML(
        "beforeend",
        "<p>想吃 " +
          (data.yes?.length || 0) +
          " 道　不吃 " +
          (data.no?.length || 0) +
          " 道</p>",
      );
    }
    const share = document.createElement("button");
    share.className = "blue systemShare";
    share.textContent = "分享";
    symbol(share, "square.and.arrow.up");
    const status = document.createElement("output");
    status.setAttribute("role", "status");
    share.onclick = async () => {
      share.disabled = true;
      status.value = "";
      try {
        await api("shareMenu", {
          title: heading.textContent + " · " + title,
          text: raw.value,
        });
      } catch {
        status.value = "无法打开分享面板，请复制内容。";
      } finally {
        share.disabled = false;
      }
    };
    note.textContent =
      "朋友可在「计划 → 朋友约饭」中粘贴。发出的副本无法撤回。";
    copy.className = "";
    copy.textContent = "复制内容";
    symbol(copy, "doc.on.doc");
    const detail = fold("查看分享原文", [raw]);
    help?.remove();
    dialog.append(preview, note, share, status, group(copy, extra), detail);
    copy.onclick = async () => {
      await copyPacket(copy);
      if (copy.textContent === "请手动复制") {
        detail.open = true;
        raw.focus();
        raw.select();
      }
    };
  }
  function compactPlaces() {
    const buttons = [...dialog.querySelectorAll(":scope > button.place")];
    if (!buttons.length) return;
    const list = group(...buttons);
    list.classList.add("savedRows");
    for (const b of buttons) {
      b.querySelector("b").textContent = b
        .querySelector("b")
        .textContent.replace(/^♥ /, "");
      b.classList.add("discloseRow");
      const id = Number(
        b.getAttribute("onclick").match(/openShop\((\d+)\)/)?.[1],
      );
      const place = personal(id),
        src = sgSource(place);
      const art = src?.rows.find((x) => x.art)?.art;
      const photo = art
        ? "sg-" + art + ".jpg"
        : catalog.dishes.find((x) => x.store === id && imageFor(x));
      if (photo) {
        const img = new Image();
        img.alt = "参考图";
        img.src = typeof photo === "string" ? photo : imageFor(photo);
        b.prepend(img);
      } else symbol(b, "fork.knife");
    }
    dialog.append(list);
    if (buttons.length > 5) {
      const search = document.createElement("input");
      search.type = "search";
      search.placeholder = "搜索想去的店";
      search.setAttribute("aria-label", search.placeholder);
      const empty = document.createElement("p");
      empty.hidden = true;
      empty.textContent = "没有匹配的门店";
      search.oninput = () => {
        for (const b of buttons)
          b.hidden = !b.textContent
            .toLowerCase()
            .includes(search.value.trim().toLowerCase());
        empty.hidden = buttons.some((b) => !b.hidden);
      };
      list.before(search);
      list.after(empty);
    }
  }
  function organizeConditions(box) {
    const pair = box.querySelector(".pair");
    const occasion = box.querySelector("#occasion");
    const label = box.querySelector("[for=occasion]");
    label.append(occasion);
    const avoid = box.querySelector("#ban").closest("label");
    const extra = box.querySelector("details");
    pair.before(group(...pair.querySelectorAll("label"), label));
    pair.remove();
    extra.before(group(avoid));
    for (const id of ["zone", "cap"]) {
      const label = extra.querySelector('[for="' + id + '"]');
      label.append(extra.querySelector("#" + id));
    }
    extra.querySelector("[for=cap]").firstChild.textContent = "人均预算";
    extra.querySelector("#cap").placeholder = "门店币种";
    const options = group();
    extra.before(options);
    options.append(extra);
    box.querySelector("#wish").rows = 2;
  }

  // Keep the original scan title in place: the shared parser inserts its
  // full-screen review immediately after it, also when parsing a second time.
  const scans = new WeakMap();
  const openScan = window.scanMenu;
  window.scanMenu = function (quick = false, manual = false) {
    const result = openScan(quick, manual);
    prepareScan(quick);
    return result;
  };
  function prepareScan(quick = false) {
    const title = dialog.querySelector(":scope > #scanTitle");
    if (!title) return;
    const back = dialog.querySelector("button.dismiss");
    let state = scans.get(title);
    if (!state) {
      state = {
        manual: dialog.querySelector("#sourceSheet").hidden,
        quick,
        edited: false,
      };
      scans.set(title, state);
      if (state.manual) {
        const bar = document.createElement("div");
        bar.className = "sheetHeading manualBar";
        bar.dataset.secondary = "manual";
        bar.innerHTML = "<h2>手动录入菜单</h2>";
        bar.append(back);
        dialog.prepend(bar);
        const raw = dialog.querySelector("#rawMenu");
        raw.setAttribute("aria-label", "菜单原文");
        const parse = dialog.querySelector("#parseMenu");
        parse.classList.add("blue");
        parse.textContent = "预览菜单";
      }
    }
    const preview = dialog.querySelector("#reviewMenu .previewBar");
    if (!preview) return;
    dialog.querySelector(".manualBar")?.remove();
    dialog.setAttribute("aria-label", "菜单预览");
    if (state.preview === preview) return;
    state.preview = preview;
    dialog.querySelector("#parseMenu").textContent = "重新整理菜单";
    back.classList.remove("levelBack");
    const form = preview.closest("form");
    form.addEventListener("input", () => {
      state.edited = true;
    });
    form.addEventListener("change", () => {
      state.edited = true;
    });
    back.onclick = () => {
      if (
        (state.edited || !state.manual) &&
        !confirm(
          state.manual
            ? "返回录入？原文会保留，预览中的修改会丢失。"
            : "重新选图？当前菜单尚未保存。",
        )
      )
        return;
      const parent = parents.get(back);
      const raw = dialog.querySelector("#rawMenu").value;
      const language = dialog.querySelector("#language").value;
      if (parent) rememberParent(back, parent);
      scanMenu(state.quick, state.manual);
      if (state.manual) {
        dialog.querySelector("#rawMenu").value = raw;
        dialog.querySelector("#language").value = language;
      }
    };
  }
  function secondarySheets(heading) {
    if (!heading) return;
    const find = (q) => dialog.querySelector(q);
    let kind = "";
    if (find("#sourcePreference")) {
      kind = "settings";
      settingsSheet(find("#sourcePreference"));
    } else if (find("#memoryQuery")) {
      kind = "memories";
      const search = find("#memoryQuery");
      search.type = "search";
      search.setAttribute("aria-label", search.placeholder);
      find("#dimension").closest(".pair").before(search);
    } else if (find("#copyMeal")) {
      kind = "selection";
      const labels = [...dialog.querySelectorAll(":scope > label")];
      const options = group();
      labels[0].before(options);
      options.append(...labels);
      heading.textContent = "分享手记";
    } else if (find("#correction")) kind = "editor";
    else if (find(".conditions")) {
      kind = "conditions";
      organizeConditions(find(".conditions"));
    } else if (find(".tasteSave")) kind = "taste";
    else if (find("form input[name=dish][type=checkbox]")) {
      kind = "selection";
      const form = find("form");
      form.prepend(group(...form.querySelectorAll(":scope > label")));
    } else if (
      find("form:not(.journal) input[name=milestone]") &&
      heading.textContent === "用餐纪念日"
    ) {
      kind = "milestone";
      const form = find("form");
      form.prepend(group(form.querySelector("label")));
    } else if (heading.textContent === "选择一顿饭") {
      kind = "meals";
      dialog.append(group(...dialog.querySelectorAll(":scope > button.place")));
    } else if (
      heading.textContent === "导入门店菜单" &&
      find(":scope > label input[type=file]")
    ) {
      kind = "import";
      const label = fileRow(find(":scope > label"));
      symbol(label, "doc.badge.plus");
      const rows = group();
      label.before(rows);
      rows.append(label);
    } else if (find("#restoreStatus")) {
      kind = "privacy";
      privacySheet();
    } else if (find("#newPlace,#branchForm")) {
      kind = "store";
      storeForm(find("#newPlace,#branchForm"), heading);
    } else if (find("#packetText")) {
      kind = "packet";
      shareSheet(find("#packetText"), heading);
    } else if (heading.textContent === "想去的店") {
      kind = "saved";
      compactPlaces();
    } else if (find("#groupSearch")) {
      kind = "stores";
      heading.textContent = "选择餐厅";
      find("#groupChoices").classList.add("insetGroup");
    } else if (find("#friendVote,#friendFields")) {
      const form = find("#friendVote,#friendFields");
      const vote = form.id === "friendVote";
      kind = "participation";
      const labels = [...form.querySelectorAll("label")];
      const split = vote ? 1 : labels.length - 2;
      if (vote)
        heading.textContent = heading.textContent.replace(/ · 一起选菜$/, "");
      else heading.textContent = "选择分享内容";
      form.prepend(
        group(...labels.slice(0, split)),
        group(...labels.slice(split)),
      );
    } else if (find("#incoming")) {
      kind = "friends";
      const field = find("#incoming"),
        open = find("#readPacket");
      field.placeholder = "粘贴邀请、回复或菜单";
      const join = field.closest("label");
      const panel = fold("加入约饭", [open, find("#packetError")]);
      join.before(panel);
      join.firstChild.remove();
      field.setAttribute("aria-label", field.placeholder);
      open.before(join);
      panel.open = !!field.value;
      open.textContent = "打开";
      open.disabled = !field.value.trim();
      field.addEventListener("input", () => {
        open.disabled = !field.value.trim();
        find("#packetError").value = "";
      });
      const reset = find("[onclick*=\"removeItem('enjoyInvite')\"]");
      if (reset) {
        const clear = reset.onclick;
        reset.classList.add("destructive");
        reset.onclick = () => {
          if (confirm("清除本机保存的这次约饭回复？")) clear.call(reset);
        };
        const info = find(":scope > small");
        const title = find(":scope > h3");
        dialog.prepend(
          dialog.querySelector(".sheetHeading"),
          title,
          group(find("#reInvite"), find('[onclick="mergeGroup()"]'), reset),
        );
        if (info) reset.parentElement.after(info);
      }
    } else if (find(".friendsLink")) {
      kind = "plans";
      const link = find(".friendsLink");
      link.textContent = "朋友约饭";
      link.classList.add("discloseRow");
      symbol(link, "person.2", "#3479eb");
      link.before(group());
      link.previousElementSibling.append(link);
      for (const button of dialog.querySelectorAll('[onclick^="removePlan("]'))
        button.classList.add("destructive");
    }
    if (kind) heading.closest(".sheetHeading").dataset.secondary = kind;
  }

  function prepare() {
    prepareScan();
    const close = closeButton();
    if (close && transition && transition.previous !== close) {
      settleDrag();
      parents.set(close, transition.parent);
      close.textContent = "返回";
      close.classList.add("levelBack");
      dialog.scrollTop = 0;
      // The shared renderer fades the entire dialog on replacement. Keep the
      // navigation bar stationary and animate only the incoming content.
      for (const animation of dialog.getAnimations()) {
        if (
          animation.constructor === Animation &&
          animation.effect?.getKeyframes().some((frame) => frame.translate)
        )
          animation.cancel();
      }
      enterLevel(false);
      transition = null;
    }
    if (!close || close.dataset.prepared) return;
    if (close.textContent.startsWith("返回")) close.classList.add("levelBack");
    close.dataset.prepared = "1";
    const fields = dialog.querySelector(
      "#futureMeal,#visitForm,#correction,#newPlace,#branchForm,#friendVote,#friendFields,form:has(input[name=dish][type=checkbox]),form:has(input[name=milestone]):not(.journal)",
    );

    const dish = dialog.querySelector(":scope > .dishSheet");
    if (dish) {
      const bar = document.createElement("div");
      bar.className = "dishBar";
      bar.append(close);
      dialog.prepend(bar);
    }
    const ticket = dialog.querySelector(":scope > .ticket");
    if (ticket) {
      const bar = document.createElement("div");
      bar.className = "sheetHeading";
      bar.innerHTML = "<h2>给店员看</h2>";
      bar.append(close);
      dialog.prepend(bar);
    }
    const edit = dialog.querySelector("#correction"),
      fees = dialog.querySelector("#feesForm");
    if (edit) organizeEdit(edit);

    if (fees) organizeFees(fees);
    organizeSwaps();
    const ballot = dialog.querySelector("#ballot");
    if (ballot) {
      organizeBallot(ballot);
      const hint = ballot.previousElementSibling;
      if (hint?.matches("p"))
        hint.textContent = "轮流选择。有人不吃的菜会从这一桌移除。";
    }
    const journal = dialog.querySelector("form.journal");
    if (journal) {
      phoneDishFeedback(journal);
      const privacy = journal.querySelector(".returnVisit + small");
      if (privacy) privacy.textContent = "仅保存在本机";
    }
    const source = dialog.querySelector(".phoneExtras .menuSource");
    if (source) {
      const parent = source.parentElement;
      for (const button of [...source.querySelectorAll("button")])
        parent.insertBefore(button, source);
      source.open = false;
    }
    const plan = dialog.querySelector("#futureMeal");
    if (plan) {
      const note = plan.nextElementSibling;
      if (note?.matches("small")) plan.querySelector(".blue").before(note);
    }
    const heading = dialog.querySelector(":scope > .sheetHeading h2");
    secondarySheets(heading);
    const tracked =
      journal || fields || (dialog.querySelector(".tasteSave") ? dialog : null);
    if (tracked) {
      initial.set(close, tracked);
      formState("begin",close,{values:snapshot(tracked)});
    }
    if (heading) {
      const names = {
        "这一桌够吗？": "份量与费用",
        留到下次吃: "保存用餐计划",
        这顿怎么搭: "选择搭配",
        核对菜品: "编辑菜品",
      };
      heading.textContent = names[heading.textContent] || heading.textContent;
      dialog.setAttribute("aria-label", heading.textContent);
    }
  }
  new MutationObserver(prepare).observe(dialog, {
    childList:true,attributes:true,attributeFilter:["open"],
  });
  const initial = new WeakMap();
  // Compare ordered attachment identities without sending photo bytes on every keystroke.
  const attachments = new WeakMap();
  function snapshot(form) {
    if (form.matches("form.journal")) {
      if (!attachments.has(form)) attachments.set(form,new Map());
      const ids=attachments.get(form);
      const photos=[...form.querySelectorAll("#thumb,#extras img,.billImage")].map(img=>{
        const src=img.getAttribute("src") || "";
        if(!ids.has(src))ids.set(src,ids.size);
        return ids.get(src);
      });
      return JSON.stringify([Array.from(new FormData(form)).filter(([,v])=>!(v instanceof File)),photos]);
    }
    if (form === dialog) {
      return JSON.stringify(
        [...form.querySelectorAll("input,select,textarea")].map((field) => [
          field.value,
          field.checked,
        ]),
      );
    }
    return JSON.stringify(
      [...new FormData(form)].map(([k, v]) => [
        k,
        v instanceof File
          ? [v.name, v.size, v.lastModified && v.name ? v.lastModified : 0]
          : v,
      ]),
    );
  }
  // Capture the parent while the trigger is still connected, then attach it
  // immediately before the asynchronous renderer replaces the sheet.
  window.cardReturnTarget = () => {
    const previous=closeButton();
    const parent=transition?.previous===previous ? transition.parent : parents.get(previous);
    return () => { if(parent) rememberParent(previous,parent); };
  };
  const mark = (e) => {
    const close = closeButton();
    if (close && (dialog.querySelector(guarded) || e.target.closest("#ballot")))
      formState("mark",close);
  };
  dialog.addEventListener("input", mark);
  dialog.addEventListener("change", mark);
  dialog.addEventListener(
    "change",
    (e) => {
      if (!e.target.matches('select[aria-label="搭配方式"]')) return;
      const parent = parents.get(closeButton());
      if (parent) rememberParent(closeButton(), parent);
    },
    true,
  );
  dialog.addEventListener(
    "pointerdown",
    (event) => {
      if (
        document.documentElement.classList.contains("nativeMounted") &&
        event.target.closest("button:not(.dismiss)")
      )
        window.api("rememberSheet");
    },
    { capture: true, passive: true },
  );
  function captureLevel(focus) {
    const close = closeButton();
    if (!close) return;
    rememberParent(close, {
      owner: close,
      nodes: [...dialog.childNodes],
      label: dialog.getAttribute("aria-label"),
      y: dialog.scrollTop,
      cancel: dialog.oncancel,
      input: dialog.oninput,
      focus,
    });
  }
  dialog.addEventListener(
    "submit",
    (event) => {
      if (event.target.matches("#friendVote,#friendFields"))
        captureLevel(event.submitter);
    },
    true,
  );
  // Restore the actual parent nodes, including in-progress votes and scroll.
  dialog.addEventListener(
    "click",
    (e) => {
      const close = closeButton();
      if (!close) return;
      // The shared camera backdrop closes the whole dialog. Route nested
      // dismissals through the same return path as the grabber.
      if (
        e.target === dialog &&
        parents.has(close) &&
        dialog.querySelector("#sourceSheet:not([hidden])")
      ) {
        const r = dialog.getBoundingClientRect();
        if (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        ) {
          e.stopImmediatePropagation();
          close.click();
          return;
        }
      }
      if (e.target.closest(".dismiss") === close) {
        const parent = parents.get(close);
        if(dialog.querySelector("form.journal [type=submit]:disabled")){
          e.preventDefault();
          e.stopImmediatePropagation();
          return;
        }
        const changed = hasDraft(close);
        if (changed && !confirm("放弃未保存的修改？")) {
          e.preventDefault();
          e.stopImmediatePropagation();
          return;
        }
        if (parent) {
          e.preventDefault();
          e.stopImmediatePropagation();
          dialog.replaceChildren(...parent.nodes);
          dialog.setAttribute("aria-label", parent.label);
          dialog.oncancel = parent.cancel;
          dialog.oninput = parent.input;
          parent.focus?.focus({ preventScroll: true });
          dialog.scrollTop = parent.y;
          enterLevel(true);
        }
        return;
      }
      const trigger = e.target.closest("button");
      if (
        !trigger ||
        !trigger.matches(
          '[onclick^="detail("],[onclick^="shareMeal("],[onclick^="similarMeal("],[onclick^="record("],[onclick^="makeCard("],[onclick="chooseMilestone()"],[onclick^="editMilestone("],[onclick^="sharePast("],[onclick="shareBranch()"],#readPacket,[onclick="mergeGroup()"],.editDish,.phoneDishHistory button,.discloseRow:not(.place),#reInvite,.settingRows button,.friendsLink,.startGroup,[onclick^="pick("],[onclick="inviteTable()"],[onclick="comparePlans(3)"],[onclick="comparePlans(6)"],.phoneExtras button',
        )
      )
        return;
      captureLevel(trigger);
    },
    true,
  );
  function dismiss() {
    if (!dialog.open || dialog.querySelector("dialog[open]")) return;
    (
      closeButton() || dialog.querySelector("#reviewMenu .layerTools .dismiss")
    )?.click();
  }
  dialog.addEventListener("cancel", (e) => {
    if (e.target !== dialog || dialog.oncancel) return;
    e.preventDefault();
    dismiss();
  });
  dialog.addEventListener("click", (e) => {
    if (
      e.target !== dialog ||
      !dialog.querySelector(":scope > .sheetHeading,:scope > .dishSheet")
    )
      return;
    const r = dialog.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      dismiss();
  });
  // Only take over a vertical pull from the handle or the top of a sheet.
  // A scroll already in progress, a horizontal swipe and form controls stay native.
  let drag = null;
  const reducedMotion = () =>
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  function settleDrag(commit = false) {
    const current = drag;
    drag = null;
    if (!current?.active) return;
    const sheet = current.sheet;
    if (current.horizontal && !commit && !reducedMotion()) {
      const from = sheet.style.getPropertyValue("--edge");
      for (const child of sheet.children) {
        if (!child.matches(".sheetHeading,.dishBar,[hidden]"))
          child.animate([{ translate: from + " 0" }, { translate: "0 0" }], {
            duration: 190,
            easing: "ease-out",
          });
      }
    }
    sheet.classList.remove("pulling", "edgeBack");
    sheet.style.removeProperty("--edge");
    sheet.style.removeProperty("--pull");
    sheet.style.removeProperty("--shade");
    if (commit && sheet.open && current.owner === closeButton()) {
      if (sheet !== dialog) sheet.close();
      else dismiss();
    }
  }
  dialog.addEventListener(
    "touchstart",
    (e) => {
      if (document.documentElement.classList.contains("nativeMounted")) return;
      settleDrag();
      if (e.touches.length !== 1) return;
      const sheet = e.target.closest("dialog");
      if (
        !sheet?.open ||
        !sheet.querySelector(
          ":scope > .sheetHeading,:scope > .dishSheet,:scope > #sourceSheet:not([hidden]),:scope > .moreHead,:scope > #reviewMenu .previewBar",
        )
      )
        return;
      const point = e.touches[0],
        rect = sheet.getBoundingClientRect();
      if (
        point.clientY < rect.top ||
        point.clientX < rect.left ||
        point.clientX > rect.right
      )
        return;
      const handle =
        e.target.closest(".sheetHeading,.moreHead,.dishBar") ||
        (sheet.querySelector("#sourceSheet:not([hidden])") &&
          point.clientY - rect.top < 25);
      if (
        e.target.closest(
          "button,input,select,textarea,a,label,summary,[contenteditable=true]",
        )
      )
        return;
      const preview =
        sheet === dialog && !!sheet.querySelector("#reviewMenu .previewBar");
      const edge =
        sheet === dialog &&
        (preview || parents.has(closeButton())) &&
        point.clientX - rect.left <= 24;
      let canPull = !preview;
      if (!handle || edge) {
        for (let node = e.target; node; node = node.parentElement) {
          if (node.scrollTop > 0 && !handle) canPull = false;
          if (
            node !== sheet &&
            node.scrollWidth > node.clientWidth &&
            /auto|scroll/.test(getComputedStyle(node).overflowX)
          )
            return;
          if (node === sheet) break;
        }
      }
      if (!canPull && !edge) return;
      drag = {
        sheet,
        edge,
        canPull,
        owner: closeButton(),
        width: rect.width,
        samples: [[e.timeStamp, 0]],
        peak: 0,
        x: point.clientX,
        y: point.clientY,

        height: rect.height,
        active: false,
      };
    },
    { passive: true },
  );
  dialog.addEventListener(
    "touchmove",
    (e) => {
      if (!drag) return;
      if (e.touches.length !== 1 || !drag.sheet.open) return settleDrag();
      const point = e.touches[0],
        dy = point.clientY - drag.y,
        dx = point.clientX - drag.x;
      if (!drag.active) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
        drag.horizontal = drag.edge && dx > Math.abs(dy);
        if (
          !e.cancelable ||
          (!drag.horizontal && (!drag.canPull || dy <= Math.abs(dx)))
        )
          return settleDrag();
        drag.active = true;
        drag.sheet.classList.add(drag.horizontal ? "edgeBack" : "pulling");
      }
      if (e.cancelable) e.preventDefault();
      const offset = Math.max(0, drag.horizontal ? dx : dy);
      drag.peak = Math.max(drag.peak, offset);
      drag.samples.push([e.timeStamp, offset]);
      while (drag.samples.length > 1 && e.timeStamp - drag.samples[0][0] > 100)
        drag.samples.shift();
      if (drag.horizontal) {
        drag.sheet.style.setProperty("--edge", offset + "px");
        return;
      }
      drag.sheet.style.setProperty("--pull", offset + "px");
      drag.sheet.style.setProperty(
        "--shade",
        String(Math.max(0.18, 1 - offset / drag.height)),
      );
    },
    { passive: false },
  );
  dialog.addEventListener(
    "touchend",
    (e) => {
      if (!drag) return;
      const point = e.changedTouches[0];
      const distance = drag.horizontal
        ? point.clientX - drag.x
        : point.clientY - drag.y;
      const [at, previous] = drag.samples[0];
      const speed = (distance - previous) / Math.max(1, e.timeStamp - at);
      const threshold = drag.horizontal
        ? drag.width * 0.35
        : Math.min(155, drag.height * 0.3);
      // A deliberate reversal cancels even after crossing the distance threshold.
      settleDrag(
        distance >= drag.peak - 32 &&
          speed > -0.25 &&
          (distance > threshold || (distance > 38 && speed > 0.65)),
      );
    },
    { passive: true },
  );
  dialog.addEventListener("touchcancel", () => settleDrag(), { passive: true });
  dialog.addEventListener("close", () => settleDrag(), true);
  function enterLevel(back) {
    if (document.documentElement.classList.contains("nativeMounted")) return;
    if (reducedMotion()) return;
    for (const child of dialog.children) {
      if (child.matches(".sheetHeading,.dishBar,[hidden]")) continue;
      child.animate(
        [
          { opacity: 0.35, translate: (back ? "-16px" : "16px") + " 0" },
          { opacity: 1, translate: "0 0" },
        ],
        { duration: 180, easing: "cubic-bezier(.2,.8,.2,1)" },
      );
    }
  }
  function hasDraft(close) {
    if (!close) return false;
    const fields = initial.get(close);
    return formState("sync",close,{
      values:fields ? snapshot(fields) : undefined,
      manual:!!(dialog.querySelector(".manualBar") && dialog.querySelector("#rawMenu")?.value.trim())
    });
  }

  // Keep one live document. UIKit temporarily hosts it inside the sheet,
  // while the underlying page stays visible as a noninteractive snapshot.
  let lastSheet = "", lastPath = "";
  const root = document.documentElement;
  const nativeMore = () => dialog.querySelector(".previewMore[open]");
  window.enjoyReturn = (count = 1) => {
    const more = nativeMore();
    if (more) more.close();
    else while (count-- > 0 && dialog.open) dismiss();
  };
  window.enjoyMounted = (mounted) => {
    root.classList.toggle("nativeMounted", mounted);
    root.classList.remove("nativePending");
    reportSheet();
  };
  // Stable identities let UIKit keep the first responder and scroll position
  // while the existing menu model recalculates prices, filters and validation.
  const ids = new WeakMap();
  let serial = 0,
    revision = 0,
    invalid = null;
  let controls = new Map();
  function key(node) {
    if (!ids.has(node)) ids.set(node, String(++serial));
    return ids.get(node);
  }
  const clean = (value) => (value || "").replace(/\s+/g, " ").trim();
  const directText = (node) =>
    clean(
      [...node.childNodes]
        .filter((n) => n.nodeType === 3)
        .map((n) => n.data)
        .join(" "),
    );
  function nativeRows(panel) {
    const rows = [],
      live = new Map();
    function add(node, type, title, data = {}) {
      const id = key(node);
      live.set(id, node);
      const section = node.parentElement?.closest(
        ".insetGroup,.conditions > details,#correction > details,.previewMore,.visitTimes",
      );
      rows.push({
        id,
        type,
        title,
        section: section ? key(section) : "",
        ...data,
      });
    }
    function visit(node, inherited = "") {
      if (node.nodeType === 3) {
        if (clean(node.data)) add(node, "note", clean(node.data));
        return;
      }
      if (
        !(node instanceof HTMLElement) ||
        node.hidden ||
        node.matches(
          ".sheetHeading,.dishBar,.dismiss,.moreHead,script,style,option,input[type=hidden],#scanTitle,.settingsIcon",
        ) ||
        getComputedStyle(node).display === "none"
      )
        return;
      const aria = node.getAttribute("aria-label") || "";
      const title = clean(inherited || aria);
      const icon =
        node.dataset.nativeIcon ||
        node.closest("label")?.dataset.nativeIcon ||
        "";
      if (node.matches("input,textarea,select")) {
        const type = node.matches("select")
          ? "select"
          : node.matches("textarea")
            ? "memo"
            : node.type;
        add(node, type, title, {
          field: node.name || node.id,
          value: type === "file" ? node.files[0]?.name || "" : node.value,
          hint: node.placeholder || "",
          checked: !!node.checked,
          disabled: node.disabled,
          readOnly: !!node.readOnly,
          required: node.required,
          min: node.min || "",
          max: node.max || "",
          accept: node.accept || "",
          icon,
          limit: node.maxLength || 0,
          options:
            type === "select"
              ? [...node.options].map((o) => ({
                  title: o.text,
                  value: o.value,
                  disabled: o.disabled,
                }))
              : [],
        });
        return;
      }
      if (node.matches("label")) {
        const field = node.querySelector("input,select,textarea");
        if (field && !field.hidden) {
          visit(field, directText(node) || aria);
          for (const child of node.children)
            if (
              child !== field &&
              !child.contains(field) &&
              !child.matches(".settingsIcon")
            )
              visit(child);
          return;
        }
      }
      if (node.matches("details")) {
        const summary = node.querySelector(":scope > summary");
        if (summary && getComputedStyle(summary).display !== "none")
          add(summary, "disclosure", clean(summary.textContent), {
            checked: node.open,
          });
        if (node.open)
          for (const child of node.childNodes)
            if (child !== summary) visit(child);
        return;
      }
      if (node.matches(".planPhotos")) {
        const options = [...node.querySelectorAll("img")].map((img) => {
          live.set(key(img), img);
          return { value: key(img), title: img.alt };
        });
        if (options.length) add(node, "photos", "", { options });
        return;
      }
      if (node.matches(".phoneSwap")) {
        const button = node.querySelector("button"),
          img = node.querySelector("img");
        if (img) live.set(key(img), img);
        add(button, "button", clean(node.querySelector("b").textContent), {
          subtitle: clean(
            node
              .querySelector(":scope > div")
              .innerText.replace(node.querySelector("b").innerText, ""),
          ),
          image: img ? key(img) : "",
          aria: button.getAttribute("aria-label"),
          arrow: true,
        });
        return;
      }
      if (node.matches(".ticket section.row")) {
        add(node, "order", clean(node.querySelector("div b").textContent), {
          subtitle: clean(node.querySelector("small").textContent),
          quantity: node.lastElementChild.textContent,
        });
        return;
      }
      if (node.matches(".dishFoot")) {
        const action = node.querySelector("button");
        if (action)
          add(action, "button", clean(action.innerText), {
            price: clean(node.querySelector("strong")?.textContent),
            primary: action.matches(".blue"),
            destructive: !action.matches(".blue"),
            footer: true,
            disabled: action.disabled,
          });
        return;
      }
      if (node.matches("button,a[href]")) {
        const img = node.querySelector("img");
        const label = clean(node.innerText) || aria || node.title;
        add(node, "button", label, {
          icon,
          aria,
          disabled: !!node.disabled,
          primary: node.matches(".blue"),
          destructive: node.matches(".destructive"),
          arrow: node.matches(".discloseRow,.place"),
          checked: node.getAttribute("aria-pressed") === "true",
          image: img ? key(img) : "",
        });
        if (img) live.set(key(img), img);
        return;
      }
      if (node.matches("img")) {
        if (node.getAttribute("src"))
          add(node, "image", node.alt, {
            image: key(node),
            cover: !!node.closest(".dishSheet"),
            sourceVersion: node.src.length + node.src.slice(-48),
          });
        return;
      }
      if (
        node.matches(
          ".partyChoices,.visitTimes,.dateChoices,.voteButtons,.phoneFeedback [role=group]",
        ) ||
        (node.querySelector(":scope > [data-person]") &&
          node.querySelectorAll("button").length <= 6)
      ) {
        const buttons = [...node.querySelectorAll("button")];
        if (buttons.length) {
          for (const b of buttons) live.set(key(b), b);
          add(
            node,
            node.closest(".phoneFeedback") ? "chips" : "segments",
            node.querySelector("b")?.textContent ||
              (node.matches(".partyChoices") ? "人数" : ""),
            {
              options: buttons.map((b) => ({
                title: b.textContent,
                value: key(b),
                checked: b.getAttribute("aria-pressed") === "true",
              })),
            },
          );
          return;
        }
      }
      if (
        node.matches(".chips") &&
        node.querySelector("input[type=checkbox]")
      ) {
        const fields = [...node.querySelectorAll("input[type=checkbox]")];
        for (const f of fields) live.set(key(f), f);
        add(node, "chips", "", {
          options: fields.map((f) => ({
            title: clean(f.closest("label").textContent),
            value: key(f),
            checked: f.checked,
          })),
        });
        return;
      }
      if (
        !node.querySelector(
          "input,textarea,select,button,a[href],details,img",
        ) &&
        !node.matches("form,fieldset")
      ) {
        const text = clean(node.innerText);
        if (text)
          add(
            node,
            node.matches("h2,h3,legend,strong,b") ? "heading" : "note",
            text,
          );
        return;
      }
      for (const child of node.childNodes) visit(child);
    }
    for (const child of panel.childNodes) visit(child);
    controls = live;
    if (invalid && !live.has(invalid.id)) invalid = null;
    const primary = rows.filter((r) => r.primary);
    if (primary.length === 1 && !panel.querySelector(".proposal,.phoneSwap"))
      primary[0].footer = true;
    return rows;
  }
  window.enjoyImage = async (id) => {
    const src = controls.get(id)?.src || "";
    if (!src.startsWith("blob:")) return src;
    const blob = await (await fetch(src)).blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  };
  dialog.addEventListener(
    "invalid",
    (event) => {
      if (!root.classList.contains("nativeMounted")) return;
      event.preventDefault();
      const field = event.target;
      for (let p = field.parentElement; p && p !== dialog; p = p.parentElement)
        if (p.matches("details")) p.open = true;
      invalid = { id: key(field), message: field.validationMessage };
      queueMicrotask(reportSheet);
    },
    true,
  );
  window.enjoyControl = (id, action, value, version) => {
    const node = controls.get(id);
    revision = Math.max(revision,version);
    if (!node?.isConnected || !dialog.open || node.disabled) {
      queueMicrotask(reportSheet);
      return;
    }
    invalid = null;
    if (action === "toggle") { if(node.checked!==value) node.click(); }
    else if (action === "click") node.click();
    else {
      if (action === "file") {
        const bytes = Uint8Array.from(atob(value.data), (c) => c.charCodeAt(0));
        const transfer = new DataTransfer();
        transfer.items.add(new File([bytes], value.name, { type: value.mime }));
        node.files = transfer.files;
      } else if (action !== "commit") node.value = value;
      if (action !== "commit")
        node.dispatchEvent(new Event("input", { bubbles: true }));
      if (action !== "edit")
        node.dispatchEvent(new Event("change", { bubbles: true }));
    }
    queueMicrotask(reportSheet);
  };

  function reportSheet() {
    const more = nativeMore();
    const close = closeButton();
    const heading = dialog.querySelector(":scope > .sheetHeading");
    const source = !!dialog.querySelector(
      ":scope > #sourceSheet:not([hidden])",
    );
    const active =
      dialog.open &&
      !!(
        more ||
        (close &&
          (heading || source || dialog.querySelector(":scope > .dishSheet")))
      );
    let request = { open: false };
    if (active) {
      let depth = 0;
      for (
        let parent = parents.get(close);
        parent;
        parent = parents.get(parent.owner)
      )
        depth++;
      const panel = more || dialog;
      request = {
        open: true,
        rows: source ? [] : nativeRows(panel),
        revision,
        invalid,
        panelID: key(more || close),
        depth,
        source,
        grouped: !!(more || heading?.dataset.secondary),
        status: source ? dialog.querySelector("#scanStatus").value : "",
        busy: source && dialog.querySelector("#openCamera").disabled,
        dirty: !more && (!!dialog.querySelector("form.journal [type=submit]:disabled") || hasDraft(close)),
        title: more
          ? "更多"
          : heading?.querySelector("h2")?.textContent || (source ? "" : "菜品"),
        height: Math.ceil(
          panel.scrollHeight -
            (root.classList.contains("nativeMounted")
              ? 0
              : panel.querySelector(
                  ":scope > .sheetHeading,:scope > .dishBar,:scope > .moreHead",
                )?.offsetHeight || 0),
        ),
      };
      if (!root.classList.contains("nativeMounted"))
        root.classList.add("nativePending");
    } else {
      controls.clear();
      invalid = null;
      root.classList.remove("nativePending");
    }
    const path=[];
    for(let node=dialog.open && close;node;node=parents.get(node)?.owner) path.push(key(node));
    const pathKey=path.join("/");
    if(pathKey!==lastPath){
      formState("prune",null,{path});
      lastPath=pathKey;
    }
    const fingerprint = JSON.stringify(request);
    if (fingerprint === lastSheet) return;
    lastSheet = fingerprint;
    window.api("nativeSheet", request).catch(() => {
      root.classList.remove("nativePending", "nativeMounted");
      lastSheet = "";
    });
  }
  const sheetSize = new ResizeObserver(reportSheet);
  function observeSheet() {
    sheetSize.disconnect();
    if (dialog.open) {
      sheetSize.observe(dialog);
      for (const child of (nativeMore() || dialog).children)
        sheetSize.observe(child);
    }
    reportSheet();
  }
  new MutationObserver(observeSheet).observe(dialog, {
    childList: true,
    subtree: true,
    attributes: true,
    characterData: true,
    attributeFilter: ["open", "hidden", "disabled", "aria-pressed", "src"],
  });
  for (const event of ["input", "change", "toggle", "load", "click"])
    dialog.addEventListener(event, () => queueMicrotask(reportSheet), true);
  observeSheet();
  const viewport = window.visualViewport;
  function fitSheet() {
    if (!viewport) return;
    const inset = Math.max(
      0,
      innerHeight - viewport.height - viewport.offsetTop,
    );
    document.documentElement.style.setProperty("--keyboard", inset + "px");
    document.documentElement.style.setProperty(
      "--visible-height",
      viewport.height + "px",
    );
    const field = document.activeElement;
    if (
      !dialog.open ||
      !dialog.contains(field) ||
      !field.matches("input,textarea,select")
    )
      return;
    requestAnimationFrame(() => {
      const r = field.getBoundingClientRect(),
        box = dialog.getBoundingClientRect();
      if (r.top < box.top + 65 || r.bottom > box.bottom - 74)
        field.scrollIntoView({ block: "center" });
    });
  }
  viewport?.addEventListener("resize", fitSheet);
  viewport?.addEventListener("scroll", fitSheet);
  dialog.addEventListener("focusin", fitSheet);
  fitSheet();
})();

// Keep recent visits within reach without moving the search field or duplicating drafts.
function phoneRecentMeals(search) {
  m.querySelector(".phoneRecent")?.remove();
  if (!logs.length) return;
  const recent = logs
    .map((meal, index) => ({ meal, index }))
    .sort((a, b) => b.meal.date.localeCompare(a.meal.date))
    .slice(0, 3);
  const section = document.createElement("section");
  section.className = "phoneRecent";
  section.innerHTML = `<div class="railTitle"><h2>最近吃过</h2><button onclick="stars()">全部 ›</button></div>
    <div class="recentRail">${recent
      .map(({ meal, index }) => {
        const names = meal.table.map((i) => pastDish(meal, i)[0]).join("、");
        const image = meal.image
          ? `<img loading="lazy" alt="" src="${esc(meal.image)}">`
          : "";
        return `<button onclick="detail(${index})">${image}<span><b>${esc(shops[meal.s][0])}</b>
        <small>${esc(meal.date)} · ${esc(names)}</small></span></button>`;
      })
      .join("")}</div>`;
  search.after(section);
}

// Keep the existing journal fields authoritative for old entries, exports and recommendations.
function phoneDishFeedback(form) {
  const fields = [...form.querySelectorAll('select[name^="rating"]')];
  if (!fields.length) return;
  const group = document.createElement("div");
  group.className = "phoneFeedback";
  group.innerHTML = "<h3>下次还点吗？</h3>";
  const reviews = fields[0].closest("details");
  const extras = form.elements.paid.closest("details");
  extras.querySelector("summary").textContent = "实付、同行人、场合和旅行";
  extras.append(form.elements.trip.closest("label"));
  const likes = [...extras.querySelectorAll("[name=liked]")];
  for (const box of likes) box.closest("label").hidden = true;
  for (const label of extras.querySelectorAll("p"))
    if (label.textContent === "下次还想点") label.hidden = true;
  for (const field of fields) {
    const name = field.closest("label").firstChild.textContent;
    const row = document.createElement("div");
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", name);
    const title = document.createElement("b");
    title.textContent = name;
    row.append(title);
    const sync = () => {
      for (const button of row.querySelectorAll("button"))
        button.setAttribute(
          "aria-pressed",
          String(field.value === button.value),
        );
    };
    for (const option of field.options) {
      if (!option.value) continue;
      const button = document.createElement("button");
      button.type = "button";
      button.value = button.textContent = option.value;
      button.onclick = () => {
        field.value = field.value === option.value ? "" : option.value;
        field.dispatchEvent(new Event("change", { bubbles: true }));
        field.dispatchEvent(new Event("input", { bubbles: true }));
        sync();
      };
      row.append(button);
    }
    sync();
    group.append(row);
  }
  reviews.hidden = true;
  extras.before(group);
}

(() => {
  let source, store, history;
  function dishHistory(id) {
    if (source !== logs || store !== s) {
      source = logs;
      store = s;
      history = new Map();
      const visits = logs
        .filter((x) => x.s === store)
        .sort((a, b) => b.date.localeCompare(a.date));
      for (const visit of visits)
        for (const dish of visit.table) {
          if (!history.has(dish)) history.set(dish, []);
          history.get(dish).push(visit);
        }
    }
    return history.get(id) || [];
  }
  const review = (meal, id) =>
    meal.ratings?.[id] || (meal.liked?.includes(id) ? "还想吃" : "");
  const originalDish = window.dish;
  window.dish = function (id) {
    const html = originalDish(id),
      visits = dishHistory(id);
    if (!visits.length) return html;
    const last = visits.find((x) => review(x, id));
    const label = last ? " · " + esc(review(last, id)) : "";
    return html.replace(
      "</b>",
      `</b><small class="phonePast">点过 ${visits.length} 次${label}</small>`,
    );
  };
  const inspect = window.inspectDish;
  window.inspectDish = function (id) {
    inspect(id);
    const visits = dishHistory(id);
    const title = d.querySelector(".dishBody h2");
    if (!visits.length || !title) return;
    const history = document.createElement("details");
    history.className = "phoneDishHistory";
    history.innerHTML =
      `<summary>点过 ${visits.length} 次 · 最近 ${visits[0].date}</summary>` +
      visits
        .map((meal) => {
          const [, , price] = pastDish(meal, id);
          const info = [
            meal.portions?.[id],
            (meal.counts?.[id] || 1) + " 份",
            price == null ? "" : "单价 " + cash(price, meal.s),
            review(meal, id),
          ].filter(Boolean);
          return `<button onclick="detail(${logs.indexOf(meal)})"><b>${esc(meal.date)}</b><small>${esc(info.join(" · "))}</small></button>`;
        })
        .join("");
    title.after(history);
  };

  const showLarge = window.largeTicket;
  window.largeTicket = function () {
    showLarge();
    const back = d.querySelector("#backToTicket");
    const actions = document.createElement("div");
    actions.className = "phoneTicketActions";
    const confirm = document.createElement("button");
    confirm.className = "blue";
    confirm.textContent = matchingOrder() ? "继续补记" : "已点菜";
    confirm.onclick = () => keepOrder(confirm);
    back.before(actions);
    actions.append(back, confirm);
  };

  let lastVisible;
  function syncTicket() {
    const visible =
      d.open && !document.hidden && !!d.querySelector(".largeTicket");
    if (visible === lastVisible) return;
    lastVisible = visible;
    webkit.messageHandlers.device
      .postMessage({ action: "ticketVisibility", visible })
      .catch(() => {
        lastVisible = undefined;
      });
  }
  new MutationObserver(syncTicket).observe(d, {
    childList: true,
    attributes: true,
    attributeFilter: ["open"],
  });
  document.addEventListener("visibilitychange", syncTicket);
  window.addEventListener("pageshow", syncTicket);
  syncTicket();
})();
