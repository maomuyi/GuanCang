// Personal places and dishes are append-only so saved meals keep stable references.
let catalog = JSON.parse(localStorage.catalog || '{"places":[],"dishes":[]}'),
  counts = {},
  nearby = null,
  results = [];
const currencies = [
  "CNY",
  "SGD",
  "USD",
  "EUR",
  "JPY",
  "HKD",
  "GBP",
  "THB",
  "KRW",
  "AUD",
  "CAD",
  "TWD",
  "MYR",
  "VND",
  "IDR",
  "CHF",
];
const favorites = new Set(JSON.parse(localStorage.favorites || "[]"));
function hydrate() {
  shops.length = 4;
  food.length = groups.length = tags.length = tips.length = 8;
  for (const place of catalog.places)
    shops.push([place.name, place.address, "", "", "", 0]);
  for (const dish of catalog.dishes) {
    food.push([
      dish.cn || dish.raw,
      dish.raw,
      dish.price,
      dish.cn ? "译名供参考" : "原菜单",
    ]);
    groups.push(dish.group);
    tags.push(dish.cn || "");
    tips.push("请向店员确认配方和份量。");
  }
}
function mutateCatalog(change) {
  const next = JSON.parse(localStorage.catalog || '{"places":[],"dishes":[]}');
  change(next);
  localStorage.catalog = JSON.stringify(next);
  catalog = next;
  hydrate();
}
function personal(i) {
  return catalog.places[i - 4];
}
function currency(i = s) {
  return personal(i)?.currency || "SGD";
}
function cash(value, i = s) {
  return value == null
    ? "价格待核"
    : (currency(i) === "SGD" ? "S$" : currency(i) + " ") +
        Number(value.toFixed(2));
}
function qty(i) {
  return counts[i] || 1;
}
function subtotal() {
  return table.reduce((sum, i) => sum + qty(i) * (food[i][2] || 0), 0);
}
function changeQty(i, delta) {
  const value = qty(i) + delta;
  if (value < 1 || value > 99) return;
  undo.push([table, locks, offerPlan, { ...counts }]);
  if (undo.length > 30) undo.shift();
  counts[i] = value;
  if (!locks.includes(i)) locks = [...locks, i];
  meal();
}
function quantity(i) {
  return `<div class=quantity><button aria-label="减少${esc(food[i][0])}份数" onclick="changeQty(${i},-1)" ${qty(i) <= 1 ? "disabled" : ""}>−</button><b aria-live=polite>${qty(i)} 份</b><button aria-label="增加${esc(food[i][0])}份数" onclick="changeQty(${i},1)">＋</button></div>`;
}
function repeatScore(i) {
  const rating = latestRatings().get(i);
  if (rating === "不会再点") return 0;
  return logs.reduce((score,meal)=>{
    if (!meal.table.includes(i)) return score;
    return score + (rating === "还想吃" && meal.liked?.includes(i) ? 3 : 0.2);
  },0);
}
function availableForPlan(i) {
  const x = catalog.dishes[i - 8];
  if (x.until && new Date(x.until + "T23:59:59") < new Date()) return false;
  const hour = Number(time.split(":")[0]);
  if (/^(午市|午餐)$/.test(x.period)) return hour >= 10 && hour < 17;
  if (/^(晚市|晚餐)$/.test(x.period)) return hour >= 17 || hour < 3;
  return true;
}
function personalPlan() {
  return compose(0);
}
function toggleFavorite(i, button) {
  if (favorites.has(i)) favorites.delete(i);
  else favorites.add(i);
  localStorage.favorites = JSON.stringify([...favorites]);
  button.textContent = favorites.has(i) ? "♥ 已想去" : "♡ 想去";
  button.setAttribute("aria-pressed", favorites.has(i));
  pulse(button);
}
function savedPlaces() {
  const ids = [...favorites].filter((i) => shops[i]);
  show(
    "<h2>想去的店</h2>" +
      (ids.map((i) => placeButton(i)).join("") ||
        '<div class=emptyAction><p>还没有想去的店</p><button class=blue onclick="browseShops()">浏览餐厅</button></div>' ),
  );
}
function placeButton(i, reason = "") {
  return `<button class=place onclick="openShop(${i})"><b>${favorites.has(i) ? "♥ " : ""}${esc(shops[i][0])}</b><small>${esc(shops[i][1])}</small>${typeof reason === "string" && reason ? "<small>" + esc(reason) + "</small>" : ""}</button>`;
}
function mapsLink(place, route = false) {
  const coordinate = (v, max) =>
    (typeof v === "number" || (typeof v === "string" && v.trim())) &&
    Number.isFinite(Number(v)) && Math.abs(Number(v)) <= max;
  let target;
  if (coordinate(place.lat, 90) && coordinate(place.lon, 180)) {
    target = Number(place.lat) + "," + Number(place.lon);
  } else {
    const name = place.name?.startsWith("随手拍 · ") ? "" : place.name;
    const address = place.address === "分店待补" ? "" : place.address;
    const city = place.city === "城市待补" ? "" : place.city;
    if (!name && !address) return "";
    const cityName = city === "新加坡" ? "Singapore" : city;
    const hasCity = cityName && (address?.includes(city) ||
      address?.toLowerCase().includes(cityName.toLowerCase()));
    const [brand, branch] = (name || "").split(" · ");
    target = [branch && address?.includes(branch) ? brand : name, address, hasCity ? "" : cityName]
      .filter(Boolean).join(" ");
  }
  // Let Google Maps resolve the origin and travel mode on the user's device.
  const url = new URL(route ? "https://www.google.com/maps/dir/" : "https://www.google.com/maps/search/");
  url.searchParams.set("api", "1");
  url.searchParams.set(route ? "destination" : "query", target);
  if (route) url.searchParams.set("dir_action", "navigate");
  return url.href;
}
function mapAction(place, route = true) {
  const url = mapsLink(place, route);
  if (!url) return "";
  const label = route ? "导航" : "地图";
  return `<a target="_blank" rel="noopener noreferrer" href="${esc(url)}" aria-label="Google Maps ${label}" title="Google Maps">${label}</a>`;
}
function placeActions(i) {
  const x = personal(i),
    last = logs
      .filter((v) => v.s === i)
      .sort((a, b) => b.date.localeCompare(a.date))[0];
  const web =
    x && /^https:\/\//i.test(x.url)
      ? '<a target=_blank rel=noreferrer href="' + esc(x.url) + '">门店网站</a>'
      : "";
  const phone = x?.phone
    ? '<a href="tel:' + x.phone.replace(/[^+0-9]/g, "") + '">电话订位</a>'
    : "";
  return `<div class=actions><button aria-pressed="${favorites.has(i)}" onclick="toggleFavorite(${i},this)">${favorites.has(i) ? "♥ 已想去" : "♡ 想去"}</button>${x ? mapAction(x) + phone + web + '<button onclick="scanMenu()">录入菜单</button><button class=sendBranch onclick="shareBranch()">分享门店菜单</button>' : ""}${n > 1 && menu().length ? '<button onclick="together()">一起选菜</button>' : ""}</div>${last ? "<details class=previous><summary>上次吃了什么 · " + last.date + "</summary><p>" + last.table.map((j) => esc(pastDish(last, j)[0]) + (last.liked?.includes(j) ? " ♥" : "")).join("、") + '</p><button onclick="repeatLast()">再来这一桌</button></details>' : ""}`;
}
function repeatLast() {
  const last = logs
    .filter((v) => v.s === s)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const next = [
    ...new Set([
      ...locks,
      ...last.table.filter((i) => menu().includes(i) && eligible(i)),
    ]),
  ];
  const old = { ...counts };
  change(next, next.slice());
  counts = {
    ...last.counts,
    ...Object.fromEntries(undo.at(-1)[1].map((i) => [i, old[i] || 1])),
  };
  meal();
  if (last.table.some((i) => !next.includes(i)))
    toast("已跳过不符合当前条件的菜");
}
function waiter() {
  show(
    `<div class=ticket><small>${esc(shops[s][0])}</small><h2>Order for ${n}</h2>${table.map((i) => "<section class=row><div><b>" + esc(food[i][1] + sizeSuffix(i)) + "</b><br><small>" + esc(food[i][0]) + "</small></div><b>× " + qty(i) + "</b></section>").join("")}<button onclick="largeTicket()">大字展示</button><p>请向店员确认份量、价格和忌口。</p>${languageTools()}<button onclick="copyOrder(this)">复制点单清单</button><button class=blue onclick="keepOrder(this)">${matchingOrder() ? "继续补记这顿饭" : "已点菜，留到餐后记"}</button>${matchingOrder() ? '<button onclick="keepOrder(this,true)">同样的菜，另记一顿</button>' : ''}</div>`,
  );
  renderPhrases();
}
async function copyOrder(button) {
  const value = table
    .map((i) => qty(i) + " × " + food[i][1] + sizeSuffix(i))
    .join("\n");
  try {
    await navigator.clipboard.writeText(value);
    button.textContent = "已复制";
  } catch {
    prompt("复制清单", value);
  }
}
async function api(name, body) {
  const r = await fetch("/api/" + name, {
    method: "POST",
    body: body instanceof Blob ? body : JSON.stringify(body),
    headers: {
      "Content-Type": body instanceof Blob ? body.type : "application/json",
    },
  });
  if (!r.ok) throw Error("服务暂时不可用");
  return r.json();
}
function distance(x) {
  if (!nearby || x.lat == null) return "";
  const rad = Math.PI / 180,
    dy = (x.lat - nearby.lat) * rad,
    dx = (x.lon - nearby.lon) * rad;
  const km =
    12742 *
    Math.asin(
      Math.min(
        1,
        Math.hypot(
          Math.sin(dy / 2),
          Math.sqrt(Math.cos(x.lat * rad) * Math.cos(nearby.lat * rad)) *
            Math.sin(dx / 2),
        ),
      ),
    );
  return "直线 " + km.toFixed(1) + " km · ";
}
function addPlace(index = -1) {
  const x = results[index] || {},
    existing = catalog.places.findIndex(
      (y) => y.name === x.name && y.address === x.address,
    );
  if (existing >= 0) return openShop(existing + 4);
  const initial = /中国|深圳|上海|北京/.test(x.address) ? "CNY" : "SGD";
  show(
    `<h2>确认门店</h2><form id=newPlace>${x.lat == null ? '<details class=more><summary>从照片读取门店位置</summary><small>在本机读取拍摄坐标。请核对后再保存。</small><input type=file accept="image/*" id=placePhoto><label hidden id=usePoint><input type=checkbox>使用这个位置 <span></span></label></details>' : ''}<label>店名<input required maxlength=100 name=title value="${esc(x.name || "")}"></label><label>城市<input required maxlength=100 name=city value="${esc(x.city || "")}"></label><label>分店或地址<input required maxlength=200 name=address value="${esc(x.address || "")}"></label><label>菜单币种<select name=currency>${currencies.map((v) => "<option " + (v === initial ? "selected" : "") + ">" + v + "</option>").join("")}</select></label><small>${x.lat != null ? "将门店地址和坐标保存在本机，用于导航和食旅星图。" : "手动添加的门店可按地址导航。"}</small><output></output><button class=blue>进入门店</button></form>`,
  );
  const picker = newPlace.querySelector("#placePhoto");
  const point = newPlace.querySelector("#usePoint");
  let coordinates;
  if (picker) picker.onchange = async () => {
    const file = picker.files[0], status = picker.form.querySelector("output");
    point.hidden = true;
    point.querySelector("input").checked = false;
    coordinates = null;
    if (!file) return;
    picker.disabled = true;
    try {
      const result = await api("coordinates", file);
      if (!Number.isFinite(result.lat) || !Number.isFinite(result.lon)) throw Error();
      coordinates = result;
      point.querySelector("span").textContent = result.lat.toFixed(5)+", "+result.lon.toFixed(5);
      point.hidden = false;
      status.value = "";
    } catch { status.value = "未读到拍摄位置，请填写地址或换一张带定位的照片。"; }
    finally { picker.disabled = false; }
  };
  newPlace.onsubmit = (e) => {
    e.preventDefault();
    const f = e.target,
      v = Object.fromEntries(new FormData(f));
    if (coordinates && point.querySelector("input").checked) Object.assign(v,coordinates);
    if (!v.title.trim() || !v.city.trim() || !v.address.trim()) return;
    let i;
    try {
      mutateCatalog((data) => {
        i = data.places.findIndex(
          (y) => y.name === v.title.trim() && y.address === v.address.trim(),
        );
        if (i < 0)
          i = data.places.push({ ...x, ...v, name: v.title.trim() }) - 1;
      });
      openShop(i + 4);
    } catch {
      f.querySelector("output").value = "保存失败，请检查本机空间";
    }
  };
}
function readLines(blocks) {
  const lines = [];
  for (const block of blocks.sort((a, b) => b.y - a.y)) {
    let row = lines.find(
      (r) => Math.abs(r.y - block.y) < Math.max(0.004, block.height * 0.55),
    );
    if (!row) {
      row = { y: block.y, parts: [] };
      lines.push(row);
    }
    row.parts.push(block);
  }
  return lines
    .map((row) =>
      row.parts
        .sort((a, b) => a.x - b.x)
        .map((x) => x.text)
        .join(" "),
    )
    .join("\n");
}
const glossary = {
  salmon: "三文鱼",
  chicken: "鸡肉",
  beef: "牛肉",
  pork: "猪肉",
  prawns: "虾",
  shrimp: "虾",
  rice: "米饭",
  soup: "汤",
  noodles: "面",
  tomato: "番茄",
  grilled: "烤",
  fried: "煎炸",
  salad: "沙拉",
  fish: "鱼",
  steak: "牛排",
  mushroom: "蘑菇",
  pasta: "意面",
  lemon: "柠檬",
  vegetables: "蔬菜",
  egg: "蛋",
  tofu: "豆腐",
  curry: "咖喱",
  roasted: "烤",
  duck: "鸭肉",
  cheese: "奶酪",
};
function hintName(raw) {
  return raw
    .toLowerCase()
    .split(/[^a-z]+/)
    .map((w) => glossary[w])
    .filter(Boolean)
    .join(" · ");
}
function groupFor(line) {
  if (/汤|soup/i.test(line)) return "汤品";
  if (/饭|面|rice|pasta|noodle/i.test(line)) return "主食";
  if (/蔬|沙拉|salad|vegetable/i.test(line)) return "蔬菜";
  if (/茶|饮|酒|tea|juice|wine|coffee/i.test(line)) return "饮品";
  if (/甜|蛋糕|cake|dessert/i.test(line)) return "甜品";
  return "主菜";
}
const menuLanguages = {
  zh: "中文",
  en: "English",
  ja: "日本語",
  ko: "한국어",
  fr: "Français",
  it: "Italiano",
  es: "Español",
  de: "Deutsch",
};
function menuLanguageOptions(selected) {
  return Object.entries(menuLanguages)
    .map(
      ([code, label]) =>
        `<option value="${code}" ${code === selected ? "selected" : ""}>${label}</option>`,
    )
    .join("");
}
function layerControls(target) {
  return `<div class="layerTools"><button type=button aria-pressed=true data-layer="words">翻译</button><button type=button aria-pressed=true data-layer="art">菜图</button><select aria-label="翻译语言">${menuLanguageOptions(target)}</select></div><output class="layerStatus" role=status></output>`;
}
function layerPreview() {
  return '<div class="layerPreview"><div class="artLayer"><img hidden alt="AI 示意图"><button type=button>生成中…</button><small></small></div><div class="wordLayer"><input name=cn aria-label="译名" placeholder="填写译名"></div></div>';
}
// Requests own only their layer. Late replies cannot replace edits or newer results.
function bindLayers(form, source, seeds) {
  const tools = form.querySelector(".layerTools"),
    target = tools.querySelector("select"),
    status = form.querySelector(".layerStatus");
  let translating = false;
  let version = 0,
    queue = Promise.resolve();
  const alive = () => form.isConnected && d.open;
  const save = form.querySelector(":scope > button.blue");
  const skip = document.createElement("button");
  skip.type = "button";
  skip.textContent = "仅保存已完成的内容";
  skip.onclick = () => {
    save.disabled = false;
    form.requestSubmit();
    sync();
  };
  save.after(skip);
  function sync() {
    const busy =
      !!form.querySelector(".artLayer button:disabled") || translating;
    save.disabled = busy;
    if (form.closest("#reviewMenu"))
      save.textContent = busy ? "处理中…" : "加入菜单";
    skip.hidden = !busy;
    form.refreshPaper?.();
  }
  form.addEventListener("click", () => queueMicrotask(sync));
  const cards = [...form.querySelectorAll(".layerPreview")].map((box, i) => {
    const scope = box.closest("fieldset") || form,
      raw = scope.querySelector("[name=raw]"),
      input = box.querySelector("[name=cn]"),
      img = box.querySelector("img"),
      retry = box.querySelector("button"),
      note = box.querySelector("small"),
      seed = seeds[i];
    const state = {
      raw,
      input,
      box,
      names: { ...seed.translations },
      image: seed.generatedImage || "",
      name: raw.value.trim(),
    };
    if (seed.cn) state.names[target.value] = seed.cn;
    scope.layer = state;
    input.oninput = () => (state.names[target.value] = input.value);
    function paint() {
      img.hidden = !state.image;
      if (state.image) img.src = state.image;
      else img.removeAttribute("src");
      retry.textContent = state.image ? "重新生成" : "生成菜图";
      retry.disabled = false;
    }
    paint();
    function generate() {
      const name = raw.value.trim(),
        token = Symbol();
      state.job = token;
      retry.disabled = true;
      sync();
      retry.textContent = "生成中…";
      note.textContent = "";
      queue = queue.then(async () => {
        const valid = () =>
          alive() &&
          box.isConnected &&
          state.job === token &&
          raw.value.trim() === name;
        if (!valid()) return;
        try {
          const { jpeg } = await api("illustrate", { dish: name });
          const blob = await (
            await fetch("data:image/jpeg;base64," + jpeg)
          ).blob();
          const result = await dishPhoto(blob, 480);
          if (valid()) state.image = result;
        } catch {
          if (valid())
            note.textContent = state.image
              ? "生成失败，已保留原图"
              : "本机暂时无法生图";
        } finally {
          if (valid()) {
            paint();
            sync();
          }
        }
      });
    }
    retry.onclick = generate;
    raw.onchange = () => {
      if (state.name === raw.value.trim()) return;
      state.name = raw.value.trim();
      state.names = {};
      state.image = "";
      state.job = null;
      paint();
      if (state.name) generate();
      translate();
    };
    if (!state.image && scope !== form) generate();
    return state;
  });
  async function translate() {
    const id = ++version,
      lang = target.value,
      from = source.value;
    const pending = [];
    for (const c of cards.filter((c) => c.box.isConnected)) {
      if (lang === from && !(lang in c.names))
        c.names[lang] = c.raw.value.trim();
      c.input.value = c.names[lang] ?? "";
      if (!(lang in c.names)) pending.push(c);
    }
    translating = !!pending.length;
    status.value = pending.length ? "翻译中…" : "";
    sync();
    if (!pending.length) return;
    let lines = [];
    try {
      lines = await api("translate", {
        language: from === "zh" ? "zh-Hans" : from,
        target: lang === "zh" ? "zh-Hans" : lang,
        lines: pending.map((c) => c.raw.value.trim()),
      });
    } catch {}
    if (id !== version || !alive()) return;
    translating = false;
    status.value =
      lines.length === pending.length ? "" : "翻译不可用 · 可点菜名修改";
    sync();
    pending.forEach((c, i) => {
      if (lang in c.names) return;
      if (lines[i]) c.names[lang] = lines[i];
      c.input.value = c.names[lang] || "";
      c.input.placeholder =
        lang === "zh" && hintName(c.raw.value)
          ? "食材 · " + hintName(c.raw.value)
          : "填写译名";
    });
    form.refreshPaper?.();
  }
  source.onchange = () => {
    for (const c of cards) c.names = {};
    translate();
  };
  target.onchange = () => {
    sessionStorage.menuTarget = target.value;
    translate();
  };
  tools.querySelectorAll("button").forEach(
    (b) =>
      (b.onclick = () => {
        const hide = b.getAttribute("aria-pressed") === "true";
        b.setAttribute("aria-pressed", String(!hide));
        form.classList.toggle("hide-" + b.dataset.layer, hide);
        if (b.dataset.layer === "words") target.disabled = hide;
      }),
  );
  translate();
  return (scope) => ({
    language: source.value,
    target: target.value,
    translations: scope.layer.names,
    generatedImage: scope.layer.image,
    cn: scope.layer.input.value.trim(),
  });
}
function menuPaper(title) {
  return `<section class="menuPaper"><div class="paperHeading">${esc(title)}</div><div class="paperGrid"></div><small class="paperCredit" hidden>AI 示意图</small></section>`;
}
function paperDish(
  button,
  raw,
  name,
  price,
  unit,
  image,
  pending,
  description = "",
) {
  if (!button.firstChild)
    button.innerHTML =
      '<span class="paperPhoto"></span><b></b><strong></strong><small></small>';
  const [photo, title, cost, caption] = button.children;
  if (image) {
    if (photo.firstElementChild?.src !== image) {
      const img = new Image();
      img.alt = "";
      img.src = image;
      photo.replaceChildren(img);
    }
  } else photo.textContent = pending ? "绘制中…" : "暂无菜图";
  title.textContent = name || raw;
  const symbol =
    {
      SGD: "S$",
      CNY: "¥",
      JPY: "JP¥",
      USD: "US$",
      EUR: "€",
      GBP: "£",
      HKD: "HK$",
      KRW: "₩",
      THB: "฿",
    }[unit] || unit + " ";
  cost.textContent =
    price === "" || price == null ? "待核价" : symbol + Number(price);
  caption.textContent = description || (name && name !== raw ? raw : "");
}
function savedPaper() {
  show(menuPaper(shops[s][0]));
  const grid = d.querySelector(".paperGrid");
  for (const i of menu()) {
    const x = dishInfo(i),
      button = document.createElement("button");
    button.className = "paperDish";
    paperDish(
      button,
      x.raw,
      x.cn,
      food[i][2],
      currency(),
      x.photo || x.generatedImage || "",
      false,
      x.ingredients,
    );
    button.onclick = () => inspectDish(i);
    grid.append(button);
    if (x.generatedImage && !x.photo)
      d.querySelector(".paperCredit").hidden = false;
  }
  grid.classList.toggle("textMenu",!grid.querySelector("img"));
}
function bindPaper(form, store, quick) {
  const grid = form.querySelector(".paperGrid"),
    credit = form.querySelector(".paperCredit");
  function refresh() {
    if (!form.isConnected) return;
    const unit = quick
      ? form.elements.branch.value === ""
        ? form.elements.money.value
        : currency(+form.elements.branch.value)
      : currency(store);
    let generated = false;
    for (const button of [...grid.children]) {
      const row = button.editor;
      if (!row.isConnected) {
        button.remove();
        continue;
      }
      const state = row.layer;
      const name = form.classList.contains("hide-words")
        ? ""
        : state.input.value.trim();
      paperDish(
        button,
        state.raw.value,
        name,
        row.elements.price.value,
        unit,
        state.image,
        row.querySelector(".artLayer button").disabled,
      );
      generated ||= !!state.image;
    }
    credit.hidden = !generated;
    grid.classList.toggle("textMenu", !generated && !form.querySelector(".artLayer button:disabled"));
    form.querySelector(":scope .menuPaper").classList.toggle("editingDish",!!form.querySelector(".scanDish:not([hidden])"));
    const branch = quick
      ? form.elements.branch.value === ""
        ? form.elements.branchName.value.trim()
        : shops[+form.elements.branch.value][0]
      : shops[store][0];
    form.querySelector(".paperHeading").textContent = branch || "我的菜单";
  }
  for (const row of form.querySelectorAll(".scanDish")) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "paperDish";
    button.editor = row;
    row.hidden = true;
    const done = document.createElement("button");
    done.type = "button";
    done.className = "finishDish";
    done.textContent = "完成";
    done.onclick = () => {
      if (!row.elements.raw.reportValidity()) return;
      row.hidden = true;
      refresh();
      button.focus();
    };
    row.append(done);
    button.onclick = () => {
      for (const other of form.querySelectorAll(".scanDish"))
        other.hidden = other !== row;
      refresh();
      const body = row.closest(".previewBody");
      body.scrollTop += row.getBoundingClientRect().top - body.getBoundingClientRect().top;
      done.focus({ preventScroll: true });
    };
    row.addEventListener(
      "invalid",
      () => {
        row.hidden = false;
      },
      true,
    );
    grid.append(button);
  }
  form.refreshPaper = refresh;
  for (const event of ["input", "change", "click"])
    form.addEventListener(event, refresh);
  refresh();
}

function appSettings() {
  show(
    `<h2>设置</h2><label>菜单原文语言<select id=sourcePreference><option value="">自动识别</option>${menuLanguageOptions("")}</select></label><div class=settingRows><button onclick="scanMenu(true,true)">手动录入菜单</button><button onclick="diningPrivacy()">数据与权限</button></div>`,
  );
  sourcePreference.value = localStorage.menuSource || "";
  sourcePreference.onchange = (e) => (localStorage.menuSource = e.target.value);
}
function arrangePreview(form, settings) {
  const top = form.querySelector(".layerTools"),
    save = form.querySelector(":scope > .blue"),
    skip = save.nextElementSibling,
    back = d.querySelector(".dismiss");
  const more = document.createElement("dialog");
  more.className = "previewMore";
  more.setAttribute("aria-label", "更多");
  more.innerHTML =
    '<div class="moreHead"><b>更多</b><button type="button">完成</button></div>';
  more.querySelector("button").onclick = () => more.close();
  more.onclick = (e) => {
    const r = more.getBoundingClientRect();
    if (
      e.target === more &&
      (e.clientY < r.top || e.clientX < r.left || e.clientX > r.right)
    )
      more.close();
  };
  const bar = document.createElement("div");
  bar.className = "previewBar";
  bar.append(...top.querySelectorAll("[data-layer]"), save);
  save.textContent = save.disabled ? "处理中…" : "加入菜单";
  back.type = "button";
  back.setAttribute("aria-label", "返回");
  back.innerHTML =
    '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 4-8 8 8 8" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
  top.prepend(back);
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "openMore";
  trigger.setAttribute("aria-label", "更多");
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.textContent = "•••";
  trigger.onclick = () => more.showModal();
  top.append(trigger);
  const body = document.createElement("div");
  body.className = "previewBody";
  body.append(
    form.querySelector(".menuPaper"),
    ...form.querySelectorAll(".scanDish"),
  );
  const info = form.querySelector(".paperSettings");
  if (settings) info.replaceChildren(...settings.childNodes);
  more.append(info, originals, scanSettings, scanStatus, skip);
  form.querySelector(".layerStatus").classList.add("previewStatus");
  const error = form.querySelector(":scope > output:last-of-type");
  error.className = "saveError";
  form.append(body, error, bar, more);
  form.refreshPaper();
  body.scrollTop = 0;
}

function scanMenu(quick = false, manual = false) {
  const originalStore = s;
  show(
    `<h2 id=scanTitle>${manual ? "手动录入菜单" : "拍菜单"}</h2><input hidden id=menuPhoto type=file accept="image/*" capture="environment"><input hidden id=albumPhoto type=file accept="image/*"><div id=sourceSheet ${manual ? "hidden" : ""}><button id=openCamera>拍照</button><button id=openAlbum>相册</button></div><output id=scanStatus role=status></output><div id=originals></div><details id=scanSettings ${manual ? "open" : "hidden"}><summary>菜单设置</summary><textarea id=rawMenu rows=5 placeholder="每行一道菜和价格"></textarea><label>原文语言<select id=language>${menuLanguageOptions(localStorage.menuSource || "en")}</select></label><button type=button id=parseMenu>整理菜名和价格</button></details><div id=reviewMenu></div>`,
  );
  const raw = rawMenu,
    status = scanStatus,
    review = reviewMenu,
    parse = parseMenu,
    photo = menuPhoto;
  const album = albumPhoto,
    camera = openCamera;
  const choose = async (action) => {
    status.value = "";
    if (!window.webkit?.messageHandlers?.device)
      return (action === "camera" ? photo : album).click();
    try {
      const jpeg = await api(action, {});
      if (!jpeg || !photo.isConnected || !d.open) return;
      await readPhoto(
        await (await fetch("data:image/jpeg;base64," + jpeg)).blob(),
      );
    } catch {
      status.value =
        action === "camera"
          ? "相机不可用，请检查权限或从相册选择。"
          : "无法打开相册，请重试。";
    }
  };
  camera.onclick = () => choose("camera");
  openAlbum.onclick = () => choose("album");
  photo.onchange = album.onchange = (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    readPhoto(file);
  };
  async function readPhoto(file) {
    if (!file) return;
    status.value = "正在本机识别…";
    camera.disabled =
      openAlbum.disabled =
      album.disabled =
      parse.disabled =
      photo.disabled =
        true;
    try {
      const blocks = await api("read", file);
      if (!photo.isConnected || !d.open) return;
      const preview = document.createElement("details"),
        summary = document.createElement("summary"),
        img = document.createElement("img");
      const uncertain = blocks.filter((x) => x.confidence < 0.7);
      summary.textContent = uncertain.length ? "对照原图 · " + uncertain.length + " 处待核对" : "对照原图";
      img.src = await dishPhoto(file);
      img.className = "detailPhoto";
      preview.append(
        summary,
        img,
        document.createTextNode(uncertain.map((x) => x.text).join(" · ")),
      );
      if (photo.isConnected)
        document.getElementById("originals").append(preview);
      raw.value = [raw.value, readLines(blocks)].filter(Boolean).join("\n");
      if (blocks.length && photo.isConnected && d.open) {
        const text = raw.value;
        language.value =
          localStorage.menuSource ||
          (/[ぁ-ヿ]/.test(text)
            ? "ja"
            : /[가-힣]/.test(text)
              ? "ko"
              : /[一-龥]/.test(text)
                ? "zh"
                : "en");
        parse.onclick();
      }
      status.value = blocks.length
        ? ""
        : "未读到文字，请换图重试。";
    } catch {
      status.value =
        "识别失败。请使用清晰、低于 12 MB 的图片，或在设置中手动录入。";
    } finally {
      camera.disabled =
        openAlbum.disabled =
        album.disabled =
        parse.disabled =
        photo.disabled =
          false;
    }
  }
  parse.onclick = async () => {
    const rows = raw.value
      .split(/\n/)
      .map((v) => v.trim())
      .filter(Boolean)
      .map((line) => {
        const match = line.match(
          /(?:\s+|[.$¥€£]{1,}|\s+[A-Z]{1,3}\$)\s*(\d+(?:[.,]\d{1,2})?)\s*(?:元|円)?$/,
        );
        return {
          raw: match
            ? line
                .slice(0, match.index)
                .replace(/[A-Z]?[\s.$¥€£]+$/, "")
                .trim()
            : line,
          price: match ? match[1].replace(",", ".") : "",
        };
      })
      .filter((x) => x.raw);
    if (!rows.length) {
      status.value = "请先添加菜单文字。";
      return;
    }
    const old = new Map(
      [...review.querySelectorAll("fieldset")].map((el) => [
        el.layer.name,
        el.layer,
      ]),
    );
    for (const row of rows) {
      const previous = old.get(row.raw);
      if (previous)
        Object.assign(row, {
          translations: previous.names,
          generatedImage: previous.image,
        });
    }
    status.value = "";
    const settings = review.querySelector(".paperSettings");
    if (settings) {
      review.querySelector(".previewMore").close();
      d.prepend(d.querySelector(".dismiss"));
      d.append(originals, scanSettings, scanStatus);
    }
    review.innerHTML =
      "<form>" +
      layerControls(sessionStorage.menuTarget || "zh") +
      menuPaper("我的菜单") +
      rows
        .map(
          (x, i) =>
            `<fieldset class=scanDish><input aria-label="原菜名" required name=raw value="${esc(x.raw)}">${layerPreview()}<label>单价<input type=number min=0 step=0.01 name=price value="${x.price}"></label><select aria-label="菜品分类" name=group>${["主菜", "蔬菜", "主食", "汤品", "饮品", "甜品"].map((g) => "<option " + (g === groupFor(x.raw) ? "selected" : "") + ">" + g + "</option>").join("")}</select><button type=button onclick="this.closest(\'fieldset\').remove()">移除</button></fieldset>`,
        )
        .join("") +
      "<details class=paperSettings><summary>门店与菜单信息</summary>" +
      (quick ? quickPlaceFields() : "") +
      provenance() +
      "</details>" +
      "<button class=blue>确认并加入菜单</button><output></output></form>";
    const layers = bindLayers(review.querySelector("form"), language, rows);
    bindPaper(review.querySelector("form"), originalStore, quick);
    review.querySelector("form").onsubmit = (e) => {
      e.preventDefault();
      const f = e.target,
        entries = [...f.querySelectorAll("fieldset")]
          .map((el) => {
            const v = el.elements;
            return {
              store: originalStore,
              ...layers(el),
              ...metadata(f),
              raw: v.raw.value.trim(),

              price: v.price.value === "" ? null : Number(v.price.value),
              group: v.group.value,
            };
          })
          .filter((x) => x.raw);
      if (!entries.length)
        return (f.querySelector(".saveError").value = "请至少保留一道菜。");
      let store = originalStore;
      try {
        mutateCatalog((data) => {
          if (quick) store = quickStore(data, f);
          for (const entry of entries) entry.store = store;
          for (const x of entries) {
            const existing = data.dishes.find(
              (y) =>
                y.store === store &&
                ["period", "until", "source"].every(
                  (k) => (y[k] || "") === (x[k] || ""),
                ) &&
                y.raw === x.raw &&
                y.price === x.price,
            );
            if (!existing) data.dishes.push(x);
            else {
              existing.translations = {
                ...existing.translations,
                ...x.translations,
              };
              if (x.cn) {
                existing.cn = x.cn;
                existing.target = x.target;
              }
              if (x.generatedImage) existing.generatedImage = x.generatedImage;
            }
          }
        });
      } catch {
        return (f.querySelector(".saveError").value =
          "保存失败，请检查本机空间。");
      }
      if (quick) {
        openShop(store);
        toast("菜单已保存，可继续搭配");
        return;
      }
      if (!table.length) table = plan();
      else offerPlan = true;
      mode = "table";
      category = "全部";
      meal();
      toast("已更新本机菜单");
    };
    scanTitle.textContent = "预览";
    sourceSheet.hidden = true;
    scanSettings.hidden = false;
    scanSettings.open = false;
    scanTitle.after(review);
    arrangePreview(review.querySelector("form"), settings);
    d.scrollTop = 0;
  };
}
function journalExtras(x) {
  const ids = x?.table || table;
  return `<details class=more><summary>实付、同行人和想再点的菜</summary><label>实际消费（${currency(x?.s ?? s)}）<input name=paid type=number min=0 step=.01 value="${esc(x?.paid || "")}"></label><label>和谁一起<input name=company value="${esc(x?.company || "")}"></label><label>场合<input name=occasion value="${esc(x?.occasion ?? goal)}"></label><p>下次还想点</p>${ids.map((i) => '<label><input type=checkbox name=liked value="' + i + '" ' + (x?.liked?.includes(i) ? "checked" : "") + "> " + esc(pastDish(x, i)[0]) + "</label>").join("")}</details>`;
}
function memoryPhoto(x, detail = false) {
  const url = x.image || (x.table[0] < 8 ? x.table[0] + ".jpg" : "");
  return url
    ? `<img class="${detail ? "detailPhoto" : ""}" loading=lazy src="${esc(url)}" alt="">`
    : "";
}
function cityOf(i) {
  return personal(i)?.city || "新加坡";
}
let cityFilter = "",
  monthFilter = "";
function journalFilters() {
  if (!logs.length) return "";
  const cities = [...new Set(logs.map((x) => cityOf(x.s)))],
    months = [...new Set(logs.map((x) => x.date.slice(0, 7)))].sort().reverse();
  return `<div class=pair><select aria-label="按城市回顾" onchange="cityFilter=this.value;stars()"><option value="">全部城市</option>${cities.map((v) => "<option " + (v === cityFilter ? "selected" : "") + ">" + esc(v) + "</option>").join("")}</select><select aria-label="按月份回顾" onchange="monthFilter=this.value;stars()"><option value="">全部月份</option>${months.map((v) => "<option " + (v === monthFilter ? "selected" : "") + ">" + v + "</option>").join("")}</select></div><button onclick="recap()">月度与年度回顾</button>`;
}
function recap() {
  const periods = [
    ...new Set(logs.flatMap((x) => [x.date.slice(0, 4), x.date.slice(0, 7)])),
  ]
    .sort()
    .reverse();
  show(
    "<h2>食旅回顾</h2><select id=period>" +
      periods.map((v) => "<option>" + v + "</option>").join("") +
      "</select><section id=report></section>",
  );
  period.onchange = () => {
    const rows = logs.filter((x) => x.date.startsWith(period.value)),
      cities = [...new Set(rows.map((x) => cityOf(x.s)))],
      liked = [...new Set(rows.flatMap((x) => x.liked || []))];
    report.innerHTML =
      "<h2>" +
      rows.length +
      " 顿饭 · " +
      new Set(rows.map((x) => x.s)).size +
      " 家店</h2><p>" +
      cities.map(esc).join("、") +
      "</p>" +
      (liked.length
        ? "<h3>还想再点</h3>" +
          liked
            .map((i) =>
              esc(
                pastDish(
                  rows.find((x) => x.liked?.includes(i)),
                  i,
                )[0],
              ),
            )
            .join("、")
        : "") +
      rows
        .map((x) => "<p>" + x.date + "　" + esc(shops[x.s][0]) + "</p>")
        .join("");
  };
  period.onchange();
}
function placeStars(ids) {
  const geo = ids.filter((i) => personal(i)?.lat != null),
    other = ids.filter((i) => !geo.includes(i));
  const axis = (k) => {
    const values = geo.map((i) => personal(i)[k]),
      min = Math.min(...values),
      span = Math.max(...values) - min;
    return (i) => (span ? (personal(i)[k] - min) / span : 0.5);
  };
  const x = axis("lon"),
    y = axis("lat");
  return (
    (geo.length
      ? "<div class=orbit>" +
        geo
          .map(
            (i, j) =>
              `<button class=point aria-label="${esc(shops[i][0])}" style="left:${12 + 76 * x(i)}%;top:${12 + 70 * (1 - y(i))}%" aria-pressed="${activeStore === i}" onclick="stars(${activeStore === i ? -1 : i})"><i></i>${j + 1}</button>`,
          )
          .join("") +
        "</div>"
      : "") +
    [...geo, ...other]
      .map(
        (i, j) =>
          `<p><button aria-pressed="${activeStore === i}" onclick="stars(${activeStore === i ? -1 : i})">${j < geo.length ? j + 1 + " · " : ""}${esc(shops[i][0])} · ${esc(cityOf(i))}</button> ${personal(i) ? mapAction(personal(i), false) : ""}</p>`,
      )
      .join("")
  );
}
function snapshotOf(ids) {
  return Object.fromEntries(ids.map((i) => [i, food[i].slice(0, 3)]));
}
function pastDish(x, i) {
  return x?.snapshot?.[i] || food[i];
}

let cardVersion = 0;
async function makeCard(i, photo = false, dishes = true, place = false) {
  const version = ++cardVersion,
    origin = d.querySelector("h2");
  const previous = d.querySelector("a[download]");
  if (previous) previous.hidden = true;
  const x = logs[i],
    canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d");
  canvas.width = 1080;
  canvas.height = 1350;
  ctx.fillStyle = "#f8f8f7";
  ctx.fillRect(0, 0, 1080, 1350);
  ctx.fillStyle = "#151515";
  ctx.font = "bold 48px system-ui";
  ctx.fillText("ENJOY", 74, 105);
  const url = photo
    ? x.image || (x.table[0] < 8 ? x.table[0] + ".jpg" : "")
    : "";
  if (url) {
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
    } catch {
      if (
        version === cardVersion &&
        d.open &&
        origin === d.querySelector("h2")
      ) {
        makeCard(i, false, dishes, place);
        d.querySelector("h2").insertAdjacentHTML(
          "afterend",
          "<p>照片无法读取，已生成无图版本。</p>",
        );
      }
      return;
    }
    if (version !== cardVersion || !d.open || origin !== d.querySelector("h2"))
      return;
    const scale = Math.max(932 / img.width, 580 / img.height);
    ctx.drawImage(
      img,
      (img.width - 932 / scale) / 2,
      (img.height - 580 / scale) / 2,
      932 / scale,
      580 / scale,
      74,
      165,
      932,
      580,
    );
  }
  ctx.font = "bold 62px system-ui";
  ctx.fillText(shops[x.s][0], 74, url ? 855 : 270, 930);
  ctx.font = "36px system-ui";
  ctx.fillStyle = "#2447d0";
  ctx.fillText(
    x.date +
      (place ? "   " + cityOf(x.s) : "") +
      (url && !x.image ? "   菜品示意" : ""),
    74,
    url ? 925 : 340,
    930,
  );
  ctx.fillStyle = "#151515";
  if (dishes)
    x.table
      .slice(0, 5)
      .forEach((j, k) =>
        ctx.fillText(pastDish(x, j)[0], 74, (url ? 1020 : 435) + k * 57, 930),
      );
  const data = canvas.toDataURL("image/png");
  show(
    `<h2>分享卡预览</h2><fieldset onchange="makeCard(${i},this.elements.photo.checked,this.elements.dishes.checked,this.elements.place.checked)"><label ${x.image || x.table[0] < 8 ? "" : "hidden"}><input type=checkbox name=photo ${photo ? "checked" : ""}>附上${x.image ? "我的照片" : "菜品示意图"}</label><label><input type=checkbox name=dishes ${dishes ? "checked" : ""}>显示前五道菜</label><label><input type=checkbox name=place ${place ? "checked" : ""}>显示城市</label></fieldset>` +
      '<img style="width:100%" alt="分享卡" src="' +
      data +
      '"><p>仅下载这张卡，分享对象由你选择。</p><a download="ENJOY.png" href="' +
      data +
      '">下载图片</a>',
  );
}
function together() {
  const votes = Array.from({ length: n }, () => new Map());
  let person = 0;
  show(
    "<h2>一起选菜</h2><button onclick=inviteTable()>用各自的手机选</button><p>也可以轮流在这里选。有人不吃的菜会从本次搭配排除，请另向店员确认配料。</p><div id=ballot></div>",
  );
  function render() {
    const ids = menu().filter(eligible);
    const blocked = ids.filter((i) => votes.some((v) => v.get(i) === "no"));
    const count = (i) => votes.filter((v) => v.get(i) === "yes").length;
    const picks = ids.filter((i) => count(i) && !blocked.includes(i));
    const missing = votes.flatMap((v, k) =>
      [...v.values()].includes("yes") && !picks.some((i) => v.get(i) === "yes")
        ? [k + 1]
        : [],
    );
    ballot.innerHTML = `<div class=filters>${votes.map((_, k) => `<button data-person="${k}" aria-pressed="${person === k}" class="${person === k ? "chosen" : ""}">第 ${k + 1} 位</button>`).join("")}</div>${ids
      .map(
        (i) =>
          `<label>${esc(food[i][0])} · ${cash(food[i][2])}<small>　${blocked.includes(i) ? "有人不吃，跳过" : count(i) + " 人想吃"}</small><select data-dish="${i}">${[
            ["", "都可以"],
            ["yes", "想吃"],
            ["no", "不吃"],
          ]
            .map(
              ([value, label]) =>
                `<option value="${value}" ${votes[person].get(i) === value ? "selected" : ""}>${label}</option>`,
            )
            .join("")}</select></label>`,
      )
      .join(
        "",
      )}${missing.length ? `<p>第 ${missing.join("、")} 位想吃的菜都被排除，请再商量。</p>` : ""}<button class=blue id=mergeVotes>合并选择 · ${picks.length} 道想吃</button>`;
    ballot.querySelectorAll("[data-person]").forEach(
      (b) =>
        (b.onclick = () => {
          person = +b.dataset.person;
          render();
        }),
    );
    ballot.querySelectorAll("[data-dish]").forEach(
      (el) =>
        (el.onchange = () => {
          votes[person].set(+el.dataset.dish, el.value);
          render();
        }),
    );
    mergeVotes.onclick = () => {
      if (locks.some((i) => blocked.includes(i)))
        return alert("锁定菜和同伴选择冲突，请先解锁。");
      drafts[s].blocked = [
        ...new Set([...(drafts[s].blocked || []), ...blocked]),
      ];
      mode = "table";
      change(
        [...new Set([...table.filter(allowed), ...picks])],
        [...new Set([...locks, ...picks])],
      );
      if (blocked.length) {
        undo = [];
        meal();
      }
    };
  }
  render();
}
function mealReason() {
  if (!table.length) return "";
  const liked = table.filter((i) => latestRatings().get(i) === "还想吃");
  const notes = [
    liked.length
      ? "你想再点" + liked.map((i) => food[i][0]).join("、") + "。"
      : "",
    ...assess(table),
  ];
  return `<details class=previous><summary>搭配说明</summary><p>${esc(notes.join(" "))}</p><small>按人数、口味和已知价格搭配，保留锁定菜。</small></details>`;
}
function myPlaces() {
  if (!catalog.places.length) return "";
  const ids = catalog.places
    .map((_, j) => j + 4)
    .filter(
      (i) =>
        !(city === "新加坡" && sgSource(personal(i))) &&
        (city === "附近"
          ? personal(i).lat != null &&
            nearby &&
            Math.hypot(
              personal(i).lat - nearby.lat,
              personal(i).lon - nearby.lon,
            ) < 0.5
          : [personal(i).city, personal(i).address]
              .join(" ")
              .toLowerCase()
              .includes(city.toLowerCase()) ||
            (city === "新加坡" && /singapore/i.test(personal(i).city || "")) ||
            !personal(i).city ||
            personal(i).city === "城市待补") &&
        (!query ||
          shops[i].join(" ").toLowerCase().includes(query.toLowerCase())),
    );
  const ranked = ids
    .map((i) => {
      const visits = logs.filter((x) => x.s === i);
      const options = catalog.dishes.flatMap((x, j) =>
        x.store === i && allowed(j + 8) && availableForPlan(j + 8)
          ? [j + 8]
          : [],
      );
      const reasons = [];
      let score = favorites.has(i) ? 1 : 0;
      const matched = options
        .map((j) => ({ j, ...fit(j) }))
        .sort((a, b) => b.score - a.score)[0];
      if (matched?.score > 0 && matched.why) {
        score += Math.min(5, matched.score);
        reasons.push(food[matched.j][0] + " · " + matched.why);
      }
      if (personal(i).ambience) reasons.push(personal(i).ambience);
      if (area && [personal(i).city, shops[i][1]].join(" ").includes(area)) {
        score += 4;
        reasons.push("在你选的区域");
      }
      if (goal && visits.some((x) => x.occasion === goal)) {
        score += 4;
        reasons.push("上次也为" + goal + "来过");
      }
      const match = options.find((j) =>
        focusMeal === "多些蔬菜"
          ? groups[j] === "蔬菜"
          : focusMeal === "鱼虾优先" &&
            /鱼|虾|fish|prawn|salmon/i.test(food[j].join(" ")),
      );
      if (match != null) {
        score += 4;
        reasons.push("有" + food[match][0]);
      }
      const repeat = options.find((j) =>
        latestRatings().get(j) === "还想吃",
      );
      if (repeat != null) {
        score += 3;
        reasons.push("想再点" + food[repeat][0]);
      }
      if (visits.some((x) => x.again)) {
        score += 2;
        reasons.push("标记过想再来");
      }
      if (drafts[i]) reasons.push("有未完成的一桌");
      return { i, score, reason: reasons.slice(0, 3).join(" · ") };
    })
    .sort((a, b) => b.score - a.score);
  return ranked.length
    ? "<h2>我的门店</h2>" +
        ranked
          .slice(0, 3)
          .map((x) => placeButton(x.i, x.reason))
          .join("") +
        (ranked.length > 3
          ? "<details class=previous><summary>其余 " +
            (ranked.length - 3) +
            " 家门店</summary>" +
            ranked
              .slice(3)
              .map((x) => placeButton(x.i, x.reason))
              .join("") +
            "</details>"
          : "")
    : "";
}
function diningPrivacy() {
  show(
    "<h2>数据与权限</h2><p>门店、收藏、菜单和用餐手记保存在当前设备。清除数据前，请先导出需要保留的记录。</p><p>地图搜索会将查询内容交给 Apple 地图。点「用当前位置」后，本次页面可使用定位辅助搜索。点击导航或星图中的地图，会将目的地交给 Google Maps。门店网站会在外部打开。</p><p>菜单图片交给本机识别。译名、价格和食材提示需要核对。过敏请向餐厅确认。</p><button onclick=\"nearby=null;mapRequest++;if(city==='附近')city='新加坡';if(m.querySelector('#list')){locationPicker.innerHTML=pinIcon+esc(city)+' ⌄';renderFeed(false)}this.textContent='已清除本页定位'\">清除本页定位</button><p>导出包含照片、地址和饮食偏好，请妥善保管。</p><label>导入商家菜单 JSON<input type=file accept=application/json onchange=importMenus(this)></label><button onclick=exportPrivate()>导出本机资料</button><label>恢复本机资料<input type=file accept=application/json onchange=restorePrivate(this)></label><output role=status id=restoreStatus></output><button onclick=erasePrivate()>删除本机资料</button>",
  );
}
function correctDish(i) {
  const item = catalog.dishes[i - 8];
  show(
    `<h2>核对菜品</h2><form id=correction><label>我的菜图（仅本机）<input type=file accept="image/*" name=picture></label>${item.photo ? "<label><input type=checkbox name=removePhoto>删除菜图</label>" : ""}<label>已知食材<input name=ingredients value="${esc(item.ingredients || "")}"></label><label>每份约供几人（未知留空）<input type=number name=serves min=0.1 step=0.1 value="${item.serves || ""}"></label><label>上桌形态或吃法<input name=description value="${esc(item.description || "")}"></label>${provenance(item)}<label>原菜名<input name=raw required value="${esc(item.raw)}"></label>${item.translations ? '<select aria-label="原文语言" id=editSource>' + menuLanguageOptions(item.language) + "</select>" + layerControls(item.target) + layerPreview() : '<label>中文参考<input name=cn value="' + esc(item.cn) + '"></label>'}<label>单价（${currency()}）<input name=price type=number min=0 step=.01 value="${item.price ?? ""}"></label><details class=more><summary>菜单标注的份量和热量</summary><label>每份规格<input name=portion placeholder="例如 250 克" value="${esc(item.portion || "")}"></label><label>每份最低千卡<input name=low type=number min=0 value="${item.low ?? ""}"></label><label>每份最高千卡（单一数值可留空）<input name=high type=number min=0 value="${item.high ?? ""}"></label></details><output role=status></output><button class=blue>保存修改</button></form>`,
  );
  const layers = item.translations
    ? bindLayers(correction, editSource, [item])
    : null;
  correction.onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target,
      v = Object.fromEntries(new FormData(f)),
      out = f.querySelector("output");
    const low = v.low === "" ? null : +v.low,
      high = v.high === "" ? low : +v.high;
    if (!v.raw.trim()) return (out.value = "请填写原菜名");
    if (high !== null && (!v.portion.trim() || low === null || high < low))
      return (out.value = "请核对份量和热量范围");
    const save = f.querySelector(".blue");
    if (save.disabled) return;
    save.disabled = true;
    let photo;
    try {
      photo = v.removePhoto
        ? ""
        : v.picture.size
          ? await dishPhoto(v.picture)
          : item.photo;
    } catch {
      return (out.value = "无法读取图片，请换一张");
    } finally {
      save.disabled = false;
    }
    if (!f.isConnected || !d.open) return;
    const commit = async () => {
      const latest = JSON.parse(localStorage.catalog || '{"dishes":[]}').dishes[
        i - 8
      ];
      if (JSON.stringify(latest) !== JSON.stringify(item)) return false;
      if (
        JSON.parse(localStorage.meals || "[]").some(
          (x) => !x.snapshot && x.table.includes(i),
        )
      ) {
        await writeMeals((rows) => {
          for (const x of rows)
            if (!x.snapshot && x.table.includes(i))
              x.snapshot = snapshotOf(x.table);
        });
      }
      mutateCatalog((data) =>
        Object.assign(data.dishes[i - 8], {
          ...(layers ? layers(f) : {}),
          photo,
          modified: true,
          photoCredit: photo === item.photo ? item.photoCredit : "",
          priceNote:
            (v.price === "" ? null : +v.price) !== item.price
              ? "个人校正 " + todayLocal()
              : item.priceNote,
          ingredients: v.ingredients.trim(),
          serves: +v.serves || null,
          description: v.description.trim(),
          ...metadata(f),
          raw: v.raw.trim(),
          cn: v.cn.trim(),
          price: v.price === "" ? null : +v.price,
          portion: v.portion.trim(),
          low,
          high,
        }),
      );
      return true;
    };
    try {
      const ok = await (navigator.locks
        ? navigator.locks.request("enjoy-catalog", commit)
        : commit());
      if (!ok)
        return (out.value =
          "这道菜已在别处修改。请复制你的输入，关闭后重新打开核对。");
    } catch {
      return (out.value = "未能保存，请检查本机空间");
    }
    if (!allowed(i)) {
      table = table.filter((j) => j !== i);
      locks = locks.filter((j) => j !== i);
      undo = [];
      toast("与当前忌口冲突，已从这一桌移除");
    } else toast("已更新菜品");
    if (
      table.includes(i) &&
      !locks.includes(i) &&
      (!availableForPlan(i) || (budget && subtotal() > budget * n))
    )
      table = plan();
    meal();
  };
}
function nutrition() {
  const covered = table.filter((i) => catalog.dishes[i - 8]?.low != null);
  if (!covered.length) return "";
  const sum = (k) =>
    Math.round(
      covered.reduce((v, i) => v + qty(i) * catalog.dishes[i - 8][k], 0) / n,
    );
  const low = sum("low"),
    high = sum("high"),
    missing = table.filter((i) => !covered.includes(i));
  return `<details class=previous><summary>已标注菜品 · 人均约 ${low}${high === low ? "" : "–" + high} 千卡</summary><p>按录入的菜单标注、所选份数和 ${n} 人均分估算。</p>${covered.map((i) => "<p>" + esc(food[i][0]) + " · " + esc(catalog.dishes[i - 8].portion) + " × " + qty(i) + "</p>").join("")}${missing.length ? "<p>未计入 " + missing.map((i) => esc(food[i][0])).join("、") + "</p>" : ""}</details>`;
}

function picture(i, detail = false) {
  const x = catalog.dishes[i - 8];
  return imageFor(x)
    ? `<img class="${detail ? "detailPhoto" : ""}" src="${esc(imageFor(x))}" alt="${esc(imageLabel(x))}">`
    : '<span class=noPhoto aria-hidden=true><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.35"><circle cx="16" cy="16" r="9"/><circle cx="16" cy="16" r="6"/><path d="M3 6v7q2 3 4 0V6M5 6v20M28 26V6q-4 2-3 12h3"/></svg></span>';
}
function facts(i) {
  const x = catalog.dishes[i - 8];
  return [
    x.source || "个人录入",
    x.checked && "来源核对 " + x.checked,
    x.rights && "提供者声明 " + x.rights,
    x.evidence,
    x.owner && "维护人 " + x.owner,
    x.updated && new Date(x.updated).toLocaleDateString() + " 更新",
  ]
    .filter(Boolean)
    .map((v) => esc(v))
    .join(" · ");
}
function provenance(x = {}) {
  return `<label>时段<input name=period placeholder="午市、晚市或其他说明" value="${esc(x.period || "")}"></label><label>菜单来源<input name=source value="${esc(x.source || "")}"></label><label>有效至（可留空）<input type=date name=until value="${esc(x.until || "")}"></label>`;
}
function metadata(f) {
  return {
    period: f.elements.period.value.trim(),
    source: f.elements.source.value.trim(),
    until: f.elements.until.value,
    updated: new Date().toISOString(),
  };
}
async function dishPhoto(file, limit = 840) {
  const b = await createImageBitmap(file),
    c = document.createElement("canvas"),
    k = Math.min(1, limit / Math.max(b.width, b.height));
  c.width = Math.max(1, Math.round(b.width * k));
  c.height = Math.max(1, Math.round(b.height * k));
  c.getContext("2d").drawImage(b, 0, 0, c.width, c.height);
  b.close();
  return c.toDataURL("image/jpeg", 0.78);
}
const privateKeys = [
  "meals",
  "taste",
  "favorites",
  "lastArea",
  "catalog",
  "enjoyPrefs",
  "enjoyPlans",
  "pendingMeals",
];
function exportPrivate() {
  const data = Object.fromEntries(
    privateKeys.map((k) => [
      k,
      k === "lastArea"
        ? localStorage.getItem(k)
        : JSON.parse(localStorage.getItem(k)),
    ]),
  );
  const a = document.createElement("a");
  a.download = "ENJOY-private.json";
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data)], { type: "application/json" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function erasePrivate() {
  if (
    !confirm(
      "永久删除当前设备此版本的 ENJOY 门店、菜单、照片、偏好、收藏和手记？请先导出并关闭其他 ENJOY 页面。",
    )
  )
    return;
  localStorage.removeItem("menuSource");
  privateKeys.forEach((k) => localStorage.removeItem(k));
  sessionStorage.removeItem("tables");
  sessionStorage.removeItem("conditions");
  sessionStorage.removeItem("enjoyInvite");
  sessionStorage.removeItem("enjoyCity");
  cancelReminder("*");
  location.replace(location.pathname);
}

// Validate references before replacing any local data, including older exports.
function validateBackup(data) {
  const requireValue = (ok) => {
    if (!ok) throw Error("invalid backup");
  };
  const str = (v) => typeof v === "string";
  const index = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
  const amount = (v) => v == null || (Number.isFinite(v) && v >= 0);
  const photo = (v) =>
    v == null ||
    v === "" ||
    (str(v) && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(v));
  const date = (v) =>
    str(v) &&
    /^\d{4}-\d\d-\d\d$/.test(v) &&
    new Date(v).toISOString().slice(0, 10) === v;
  requireValue(privateKeys.slice(0, 5).every((k) => Object.hasOwn(data, k)));
  const { places, dishes } = data.catalog ?? { places: [], dishes: [] };
  const store = (i) => index(i, places.length + 4);
  validateExtras(data, places, dishes, requireValue);
  requireValue(
    Array.isArray(places) &&
      Array.isArray(dishes) &&
      Array.isArray(data.meals ?? []),
  );
  requireValue(data.lastArea == null || str(data.lastArea));
  requireValue(
    data.taste == null ||
      (Array.isArray(data.taste) && data.taste.every(str)) ||
      JSON.stringify(data.taste) === "{}",
  );
  requireValue(
    Array.isArray(data.favorites ?? []) && (data.favorites ?? []).every(store),
  );
  for (const x of places) {
    requireValue(
      str(x.name) && str(x.address) && currencies.includes(x.currency),
    );
    requireValue(
      ["city", "phone", "url"].every((k) => x[k] == null || str(x[k])),
    );
    requireValue(
      x.lat == null || (Number.isFinite(x.lat) && Number.isFinite(x.lon)),
    );
  }
  for (const x of dishes) {
    if (x.sizeNotes != null)
      requireValue(
        Object.values(x.sizeNotes).every(
          (v) =>
            v &&
            amount(v.price) &&
            amount(v.low) &&
            amount(v.high) &&
            amount(v.serves) &&
            str(v.priceNote),
        ),
      );
    requireValue(
      store(x.store) &&
        x.store >= 4 &&
        str(x.raw) &&
        str(x.cn) &&
        ["主菜", "蔬菜", "主食", "汤品", "饮品", "甜品"].includes(x.group),
    );
    requireValue(
      [x.price, x.low, x.high].every(amount) &&
        photo(x.photo) &&
        photo(x.generatedImage) &&
        (!x.until || date(x.until)),
    );
    requireValue(
      ["portion", "description", "source", "period", "updated"].every(
        (k) => x[k] == null || str(x[k]),
      ),
    );
  }
  requireValue(Array.isArray(data.pendingMeals ?? []));
  for (const x of data.pendingMeals ?? [])
    requireValue(str(x.id) && /^[a-f0-9-]{36}$/i.test(x.id) && Number.isFinite(x.orderedAt));
  for (const x of [...(data.meals ?? []), ...(data.pendingMeals ?? [])]) {
    requireValue(x.milestone == null || str(x.milestone));
    requireValue(
      store(x.s) &&
        (date(x.date) ||
          (/^\d{4}-\d\d$/.test(x.date) && date(x.date + "-01"))) &&
        Number.isInteger(x.n) &&
        x.n > 0 &&
        Array.isArray(x.table) &&
        x.table.length,
    );
    requireValue(
      photo(x.image) && photo(x.receipt) &&
        Array.isArray(x.extra ?? []) &&
        (x.extra ?? []).every(photo),
    );
    requireValue(
      ["id", "company", "occasion", "note"].every(
        (k) => x[k] == null || str(x[k]),
      ) && amount(Number(x.paid ?? 0)),
    );
    requireValue(
      Array.isArray(x.liked ?? []) &&
        (x.liked ?? []).every((i) => x.table.includes(i)),
    );
    requireValue(
      Object.values(x.counts ?? {}).every(
        (v) => Number.isInteger(v) && v > 0 && v <= 99,
      ),
    );
    for (const i of x.table) {
      requireValue(
        index(i, 8 + dishes.length) &&
          (x.s < 4 ? i < 8 : dishes[i - 8]?.store === x.s),
      );
      if (x.snapshot) {
        const row = x.snapshot[i];
        requireValue(
          Array.isArray(row) && str(row[0]) && str(row[1]) && amount(row[2]),
        );
      }
    }
  }
}
async function restorePrivate(input) {
  const file = input.files[0],
    out = document.getElementById("restoreStatus");
  input.value = "";
  if (!file) return;
  let data;
  try {
    data = JSON.parse(await file.text());
    validateBackup(data);
  } catch {
    out.value =
      "文件无效或记录不完整。请选择从数据与权限导出的 ENJOY-private.json。原资料未改动。";
    return;
  }
  if (
    !input.isConnected ||
    !confirm(
      "恢复 " +
        (data.catalog?.places.length || 0) +
        " 家门店、" +
        (data.meals?.length || 0) +
        " 条手记？将替换本机全部 ENJOY 资料并清空临时配菜。请先导出当前资料并关闭其他 ENJOY 页面。",
    )
  )
    return;
  const old = privateKeys.map((k) => localStorage.getItem(k));
  const values = privateKeys.map((k) =>
    data[k] == null
      ? null
      : k === "lastArea"
        ? data[k]
        : JSON.stringify(data[k]),
  );
  const write = (items) => {
    localStorage.removeItem("menuSource");
    privateKeys.forEach((k) => localStorage.removeItem(k));
    items.forEach((v, i) => {
      if (v != null) localStorage.setItem(privateKeys[i], v);
    });
  };
  try {
    write(values);
  } catch {
    try {
      write(old);
      out.value = "空间不足，已恢复原资料。";
    } catch {
      out.value = "恢复中断，原资料未能完整写回。请保留备份文件。";
    }
    return;
  }
  sessionStorage.removeItem("tables");
  sessionStorage.removeItem("conditions");
  sessionStorage.removeItem("enjoyInvite");
  sessionStorage.removeItem("enjoyCity");
  cancelReminder("*");
  location.replace(location.pathname);
}

// Keep unfinished orders outside meal statistics. A completed ID wins even if
// storage fills up between writing the journal and removing its draft.
function pendingOrders() {
  const saved = new Set(logs.map(x => x.id));
  return JSON.parse(localStorage.pendingMeals || "[]").filter(x => !saved.has(x.id));
}
function sameTable(order, draft) {
  return draft?.n === order.n && draft.table?.length === order.table.length &&
    draft.table.every(i => order.table.includes(i) && (order.counts?.[i] || 1) === (draft.counts?.[i] || 1));
}
function matchingOrder() {
  return pendingOrders().find(x => x.date === todayLocal() && x.s === s && sameTable(x,{n,table,counts}));
}
async function keepOrder(button, separate = false) {
  button.disabled = true;
  const create = () => {
    const existing = !separate && matchingOrder();
    if (existing) return record(-1, existing);
    const order = {
      id: crypto.randomUUID(), s, n, table: [...table], occasion: goal,
      orderedAt: Date.now(), date: new Date().toLocaleDateString("sv-SE"),
      snapshot: snapshotOf(table),
      counts: Object.fromEntries(table.map(i => [i, qty(i)])),
      portions: Object.fromEntries(table.map(i => [i, dishInfo(i).portion || ""]))
    };
    localStorage.pendingMeals = JSON.stringify([order, ...pendingOrders()]);
    show(`<h2>已留好这桌菜单</h2><p>餐后从首页或食旅星图补上照片、实付和评价。</p>
      <button class=blue onclick="resumeOrder('${order.id}')">现在补记</button>
      ${window.webkit?.messageHandlers?.device ? `<button onclick="askReminder(this,'${order.id}',5400)">90 分钟后提醒我</button>` : '<p>90 分钟后打开首页，会提示你补记。</p>'}`);
  };
  try {
    if (navigator.locks) await navigator.locks.request("enjoy-meals", create);
    else create();
  } catch {
    toast("未能留存菜单，请检查设备存储空间");
  } finally { button.disabled = false; }
}
function resumeOrder(id) {
  const order = pendingOrders().find(x => x.id === id);
  if (order) record(-1, order);
  else toast("这顿饭已处理，请刷新");
}
function finishOrder(id) {
  cancelReminder(id);
  try { localStorage.pendingMeals = JSON.stringify(pendingOrders().filter(x => x.id !== id)); }
  catch { toast("未能清理草稿，请检查存储空间"); }
}
async function discardOrder(id) {
  if (!confirm("移除这份待补记菜单？")) return;
  if (navigator.locks) await navigator.locks.request("enjoy-meals",()=>finishOrder(id));
  else finishOrder(id);
  document.querySelectorAll('[data-order="'+id+'"]').forEach(el => el.remove());
}
function milestoneFields(x) {
  return `<label>纪念日（选填）<input name=milestone maxlength=48 placeholder="例如第一次一起旅行" value="${esc(x?.milestone || '')}"></label><small>填写完整日期后，每年提前七天在首页回顾。</small>`;
}
function anniversaryDays(date, now = new Date()) {
  if (date.length !== 10) return Infinity;
  const [year, month, day] = date.split("-").map(Number);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  for (let y = Math.max(year + 1, now.getFullYear()); y <= now.getFullYear()+8; y++) {
    const target = new Date(Date.UTC(y, month-1, day));
    if (target.getUTCMonth() === month-1 && target >= today) return (target-today)/86400000;
  }
  return Infinity;
}
function memoryInbox(store = -1) {
  const matches = x => store < 0 || x.s === store;
  const pending = pendingOrders().filter(matches).map(x =>
    `<section data-order="${x.id}"><small>${x.date} · ${x.n} 人 · ${x.table.length} 道</small>
    <div class=row><button class=blue onclick="resumeOrder('${x.id}')">${Date.now()-x.orderedAt >= 5400000 ? '吃得怎么样？补记' : '待补记'} · ${esc(shops[x.s][0])}</button>
    <button onclick="discardOrder('${x.id}')">移除</button></div></section>`);
  const memories = [];
  logs.forEach((x,i) => {
    if (!matches(x)) return;
    const days = anniversaryDays(x.date);
    if (days > 7 || (!x.milestone && days)) return;
    memories.push(`<button onclick="detail(${i})">${days ? days+' 天后' : '今天'} · ${esc(x.milestone || '往年今日')} · ${esc(shops[x.s][0])} · ${x.date}</button>`);
  });
  return `<div class=memoryInbox data-store="${store}">${[...pending,...memories].join("")}</div>`;
}
function visitSummary(store) {
  const visits = logs.filter(x => x.s === store).sort((a,b) => b.date.localeCompare(a.date));
  if (!visits.length) return "";
  const dishes = new Map();
  for (const x of visits) for (const i of x.table) {
    if (!dishes.has(i)) dishes.set(i,{name:pastDish(x,i)[0],times:0,review:""});
    const dish = dishes.get(i);
    dish.times++;
    dish.review ||= x.ratings?.[i] || (x.liked?.includes(i) ? "还想吃" : "");
  }
  return `<details class=more><summary>来过 ${visits.length} 次 · 上次 ${visits[0].date}</summary>
    ${[...dishes.values()].sort((a,b)=>b.times-a.times).map(dish =>
      `<p>${esc(dish.name)} · 点过 ${dish.times} 次 ${esc(dish.review)}</p>`).join("")}
    <button onclick="stars(${store})">回看每次用餐</button></details>`;
}
function cancelReminder(id) {
  window.webkit?.messageHandlers?.device?.postMessage({action:"cancelReminder",id}).catch(()=>{});
}
async function askReminder(button,id,seconds) {
  try {
    await window.webkit.messageHandlers.device.postMessage({action:"remind",id,seconds});
    button.textContent = "已设置提醒";
    button.disabled = true;
  } catch { button.textContent = "提醒未开启，请检查系统通知权限后重试"; }
}
function anniversaryButton(x,i) {
  const days = anniversaryDays(x.date);
  if (!x.milestone || !Number.isFinite(days) || days <= 7 || !window.webkit?.messageHandlers?.device) return "";
  const when = new Date();
  when.setDate(when.getDate()+days-7);
  when.setHours(10,0,0,0);
  return `<button onclick="askReminder(this,'year-'+logs[${i}].id,${Math.ceil((when-Date.now())/1000)})">下次纪念日前七天提醒我</button>`;
}

function openMealLink(action,value) {
  if (d.open) {
    toast("请先完成当前操作，再从食旅星图查看手记");
    return;
  }
  stars();
  if (action === "suggest") return returnIdeas();
  if (action === "search") {
    memories();
    memoryQuery.value = value;
    memoryQuery.oninput();
  } else if (value.startsWith("year-")) {
    const index = logs.findIndex(x => x.id === value.slice(5));
    if (index >= 0) detail(index);
  } else resumeOrder(value);
}

function refreshInbox() {
  const inbox = document.querySelector(".memoryInbox");
  if (!inbox || document.hidden) return;
  const template = document.createElement("template");
  template.innerHTML = memoryInbox(Number(inbox.dataset.store));
  reconcile(inbox,template.content.firstElementChild);
}
document.addEventListener("visibilitychange", refreshInbox);
setInterval(refreshInbox, 60000);

function largeTicket() {
  const note = showAvoid.value.trim(), language = speakLang.value;
  const message = note ? phrases[language][3]+" "+note : "";
  show(`<div class=largeTicket><h2>Order for ${n}</h2>
    ${message ? "<p>"+esc(message)+"</p>" : ""}
    ${table.map(i=>`<section class=row><strong>${esc(food[i][1]+sizeSuffix(i))}</strong><b>×${qty(i)}</b></section>`).join("")}
    <button id=backToTicket>返回点单清单</button></div>`);
  d.querySelector("#backToTicket").onclick = () => {
    waiter();
    speakLang.value = language;
    showAvoid.value = note;
    renderPhrases();
  };
}
function orderSummary(x) {
  if (!x) return "";
  const time = new Date(x.orderedAt).toLocaleTimeString("zh-CN",{hour:"2-digit",minute:"2-digit"});
  return `<details class=more><summary>${time} 点菜 · ${x.n} 人 · ${x.table.length} 道</summary>
    ${x.table.map(i => {
      const [name,,price] = pastDish(x,i);
      return `<p>${esc(name)} × ${x.counts?.[i] || 1} · ${price == null ? "未标价" : "单价 "+cash(price,x.s)}</p>`;
    }).join("")}</details>`;
}

function milestoneList() {
  const entries = logs.map((meal,index)=>({meal,index,days:anniversaryDays(meal.date)}))
    .filter(row=>row.meal.milestone)
    .sort((a,b)=>a.days-b.days);
  show(`<h2>纪念日</h2>${entries.map(({meal,index,days})=>
    `<section><button class=place onclick="detail(${index})"><b>${esc(meal.milestone)}</b>
      <small>${esc(shops[meal.s][0])} · ${meal.date} · ${!Number.isFinite(days) ? "只记得月份" : days ? days+" 天后" : "今天"}</small></button>
      ${anniversaryButton(meal,index)}<button onclick="editMilestone(${index})">修改</button></section>`).join("")}
    ${logs.length ? '<button class=blue onclick="chooseMilestone()">从手记添加</button>' : '<p>记下第一顿饭时，可以给这一天取个名字。</p>'}`);
}
function chooseMilestone() {
  show("<h2>选择一顿饭</h2>"+logs.map((x,i)=>
    `<button class=place onclick="editMilestone(${i})">${x.date} · ${esc(shops[x.s][0])} ${esc(x.milestone || x.occasion || "")}</button>`).join(""));
}
function editMilestone(index) {
  const original = logs[index];
  show(`<h2>用餐纪念日</h2><p>${esc(shops[original.s][0])} · ${original.date}</p>
    <form>${milestoneFields(original)}<small>清空名称并保存即可移除纪念日，手记会保留。</small>
    <button class=blue>保存纪念日</button><output role=status></output></form>`);
  const form = d.querySelector("form");
  form.onsubmit = async event => {
    event.preventDefault();
    const updated = {...original,id:original.id || crypto.randomUUID(),milestone:form.elements.milestone.value.trim()};
    try {
      await writeMeals(rows=>{ rows[locate(rows,original)] = updated; });
    } catch {
      form.querySelector("output").value = "保存失败，请检查空间或重新打开这条手记。";
      return;
    }
    if (!updated.milestone) cancelReminder("year-"+updated.id);
    refreshInbox();
    milestoneList();
  };
}

function returnIdeas() {
  const ratings = latestRatings();
  const choices = [...new Set(logs.map(x=>x.s))].map(store=>{
    const visits = logs.filter(x=>x.s===store);
    const excluded = drafts[store]?.blocked || [];
    const dishes = [...new Set(visits.flatMap(x=>x.table))].filter(i=>
      ratings.get(i)==="还想吃" && !excluded.includes(i) && allowed(i) && (!personal(store) || availableForPlan(i)));
    return {store,dishes,again:visits.some(x=>x.again),count:visits.length};
  }).filter(x=>x.dishes.length || x.again)
    .sort((a,b)=>b.dishes.length-a.dishes.length || Number(b.again)-Number(a.again));
  show(`<h2>下次去哪吃</h2>${choices.length ? choices.map(x=>
    `<button class=place onclick="openShop(${x.store})"><b>${esc(shops[x.store][0])}</b>
      <small>${esc(cityOf(x.store))} · 去过 ${x.count} 次${x.again ? " · 想再来" : ""}</small>
      ${x.dishes.length ? "<p>还想吃 · "+x.dishes.slice(0,4).map(i=>esc(food[i][0])).join("、")+"</p>" : ""}</button>`).join("") :
    "<p>在手记里标记想再来的店或还想吃的菜，下次就能在这里找到。</p>"}`);
}

// Only public menu fields cross devices. Never serialize the underlying catalog.
function portableMenu(place, rows) {
  const text = value => {
    if (value == null) return "";
    if (typeof value !== "string" || value.length > 500) throw Error();
    return value.trim();
  };
  const branch = {name:text(place.name),city:text(place.city),address:text(place.address),currency:place.currency};
  if (!branch.name || !branch.address || !currencies.includes(branch.currency) || !Array.isArray(rows) || rows.length>5000) throw Error();
  const dishes = rows.map(row=>{
    const dish = {raw:text(row.raw),cn:text(row.cn),group:text(row.group),price:row.price ?? null,
      portion:text(row.portion),period:text(row.period),until:text(row.until)};
    if (!dish.raw || !["主菜","主食","蔬菜","汤品","饮品","甜品"].includes(dish.group) ||
      (dish.price !== null && !(Number.isFinite(dish.price) && dish.price>=0)) ||
      (dish.until && (!/^\d{4}-\d\d-\d\d$/.test(dish.until) || new Date(dish.until).toISOString().slice(0,10)!==dish.until))) throw Error();
    return dish;
  });
  return {kind:"ENJOY-menu",version:1,branch,dishes};
}
function previewBranch(data, importing) {
  const {branch,dishes} = data;
  show(`<h2>${importing?"导入":"分享"}门店菜单</h2><b>${esc(branch.name)}</b>
    <p>${esc(branch.city)} · ${esc(branch.address)} · ${branch.currency}</p>
    <small>${importing?"同店同规格、时段和有效期的菜保留本机价格。":"文件包含以上分店信息和勾选的菜单，照片、坐标与手记留在本机。"}</small>
    <form>${dishes.map((x,i)=>`<label><input type=checkbox name=dish checked value="${i}">${[x.cn,x.raw,x.portion,x.period,x.until && "至 "+x.until,x.price ?? "待核价"].filter(v=>v!=="").map(esc).join(" · ")}</label>`).join("")}
    <button class=blue>${importing?"确认导入":"导出菜单文件"}</button><output role=status></output></form>`);
  const form = d.querySelector("form");
  form.onsubmit = event=>{
    event.preventDefault();
    const selected = new FormData(form).getAll("dish").map(i=>dishes[Number(i)]);
    if (!importing) {
      const link = document.createElement("a");
      link.download = "ENJOY-menu.json";
      link.href = URL.createObjectURL(new Blob([JSON.stringify({...data,dishes:selected})],{type:"application/json"}));
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      return;
    }
    let store, added = 0;
    try {
      mutateCatalog(c=>{
        let index = c.places.findIndex(x=>x.name.trim()===branch.name && x.address.trim()===branch.address && (x.city||"").trim()===branch.city);
        if (index<0) index=c.places.push(branch)-1;
        if (c.places[index].currency!==branch.currency) throw Error("currency");
        store=index+4;
        const key=x=>JSON.stringify([x.raw,x.portion,x.period,x.until].map(v=>(v||"").trim()));
        const seen=new Set(c.dishes.filter(x=>x.store===store).flatMap(menuVariants).map(key));
        for (const dish of selected) {
          if (seen.has(key(dish))) continue;
          c.dishes.push({...dish,store,source:"分享菜单，价格待核"});
          seen.add(key(dish));
          added++;
        }
      });
    } catch(error) {
      form.querySelector("output").value=error.message==="currency"?"同一分店的币种不同，请核对文件。":"导入失败，请检查文件和存储空间。";
      return;
    }
    openShop(store);
    toast("新增 "+added+" 道，跳过 "+(selected.length-added)+" 道重复菜");
  };
}
function shareBranch() {
  const rows = catalog.dishes.filter(x=>x.store===s).flatMap(menuVariants);
  try { previewBranch(portableMenu(personal(s),rows),false); }
  catch { toast("请先核对门店地址、菜名和价格"); }
}
function menuVariants(dish) {
  const sizes = reference(dish)?.row.sizes || [];
  return [dish,...sizes.filter(([name])=>name!==dish.portion).map(([portion,price])=>{
    const saved = dish.sizeNotes?.[portion];
    return {...dish,portion,price:saved ? saved.price : price};
  })];
}
function receiveBranch() {
  show('<h2>导入门店菜单</h2><label>选择 ENJOY-menu.json<input type=file accept=".json,application/json"></label><output role=status></output>');
  const input=d.querySelector("input"), status=d.querySelector("output");
  input.onchange=async()=>{
    const file=input.files[0];
    if (!file) return;
    try {
      if (file.size>12*1024*1024) throw Error();
      const data=JSON.parse(await file.text());
      if (data.kind!=="ENJOY-menu" || data.version!==1) throw Error();
      if (input.isConnected) previewBranch(portableMenu(data.branch,data.dishes),true);
    } catch { status.value="请选择从门店详情导出的 ENJOY 菜单文件。"; }
    input.value="";
  };
}
