// Consume the legacy city link before any dialog creates a history entry.
if (new URLSearchParams(location.search).get("city") === "sg") {
  sessionStorage.enjoyCity = "新加坡";
  const url = new URL(location.href);
  url.searchParams.delete("city");
  history.replaceState(history.state, "", url.pathname + url.search + url.hash);
}
let city = sessionStorage.enjoyCity || "新加坡",
  feedKind = "restaurant",
  feedLimit = 12,
  visitDate = "",
  mapRequest = 0;
const pinIcon =
  '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.6"/></svg>';
function chooseLocation() {
  const recent = JSON.parse(sessionStorage.recentCities || "[]");
  const cities = [...new Set(["新加坡", ...catalog.places.map(x => x.city).filter(Boolean), ...recent])]
    .sort((a,b) => a.localeCompare(b,"zh-CN"));
  show(`<section class="cityPage">
    <h2>选择城市</h2>
    <form id="cityForm" role="search"><input type="search" name="city" aria-label="搜索城市或街区" placeholder="搜索城市或街区" maxlength="100" autocomplete="off" enterkeyhint="search"></form>
    <div id="cityDefault"><div class="cityCurrent"><span>当前城市　<strong>${esc(city)}</strong></span><button id="here">${pinIcon}${nearby ? "重新定位" : "用当前位置"}</button></div>
    <output id="locationStatus" role="status"></output></div>
    <div id="cityResults"></div></section>`);
  const back = d.querySelector(".dismiss");
  back.setAttribute("aria-label","返回");
  back.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 4-8 8 8 8" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
  const input = cityForm.elements.city;
  const pick = name => `<button data-city="${esc(name)}" aria-pressed="${name===city}">${esc(name)}</button>`;
  function renderCities() {
    const term = input.value.trim().toLowerCase();
    cityDefault.hidden = !!term;
    const matches = cities.filter(name => name.toLowerCase().includes(term) ||
      (name==="新加坡" && "singapore".startsWith(term)));
    cityResults.innerHTML = term
      ? matches.map(pick).join("") || `<button data-city="${esc(input.value.trim())}">在地图搜索「${esc(input.value.trim())}」</button>`
      : (recent.length ? '<h3>最近访问</h3><div class="recentCities">'+recent.map(pick).join("")+'</div>' : "") +
        (cities.length === 1 && cities[0] === city ? "" : "<h3>城市列表</h3>"+cities.map(pick).join(""));
  }
  renderCities();
  input.oninput = renderCities;
  cityResults.onclick = e => {
    const item = e.target.closest("[data-city]");
    if (item) setCity(item.dataset.city);
  };
  cityForm.onsubmit = e => {
    e.preventDefault();
    if (input.value.trim()) cityResults.querySelector("button")?.click();
  };
  here.onclick = async () => {
    const out = locationStatus;
    out.value = "正在定位…";
    try {
      const point = await deviceLocation();
      if (out.isConnected && d.open)
        setCity(inSG(point) ? "新加坡" : "附近", point);
    } catch {
      if (out.isConnected) out.value = "无法定位，请手动选择城市或街区。";
    }
  };
}
function deviceLocation() {
  if (window.webkit?.messageHandlers?.device)
    return webkit.messageHandlers.device.postMessage({ action: "location" });
  return new Promise((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
      reject,
      { timeout: 9000 },
    ),
  );
}
function setCity(value, point = null) {
  const name = value.trim();
  if (!name) return;
  city = /^(singapore|新加坡)$/i.test(name) ? "新加坡" : name;
  nearby = point;
  if (point) sessionStorage.removeItem("enjoyCity");
  else {
    sessionStorage.enjoyCity = city;
    const recent = JSON.parse(sessionStorage.recentCities || "[]");
    sessionStorage.recentCities = JSON.stringify([...new Set([city,...recent])].slice(0,6));
  }
  query = area = "";
  feedKind = "restaurant";
  feedLimit = 12;
  if (d.open && history.state?.sheet) {
    d.close();
  } else home();
  scrollTo(0, 0);
}
function sgDirectory(seed = "", kind = "restaurant") {
  city = "新加坡";
  query = seed;
  feedKind = kind;
  feedLimit = 12;
  home();
}
// Home and the journal share one document scrollport. Watch the last real
// card, leaving credits, alternate results and exports outside the list.
let stopListPaging = () => {};
function watchListTail(host, append) {
  stopListPaging();
  let frame = 0, stopped = false;
  const stop = () => {
    stopped = true;
    observer?.disconnect();
    cancelAnimationFrame(frame);
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", schedule);
    stopListPaging = () => {};
  };
  function check() {
    frame = 0;
    if (stopped) return;
    if (!host.isConnected) return stop();
    if (!observer && host.lastElementChild.getBoundingClientRect().top > innerHeight + 420) return;
    if (!append()) return stop();
    // A quick flick can cover more than a batch before the next sample.
    if (observer) observer.observe(host.lastElementChild);
    else schedule();
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(check);
  }
  const observer = window.IntersectionObserver
    ? new IntersectionObserver((entries) => {
        if (stopped || !entries.some(e => e.isIntersecting)) return;
        observer.disconnect();
        check();
      }, { root: document, rootMargin: "420px 0px" })
    : null;
  stopListPaging = stop;
  if (observer) observer.observe(host.lastElementChild);
  else {
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    schedule();
  }
}
function feedMarkup() {
  return `<div id=list><div class=feedTabs><button id=sgRestaurant>餐厅</button><button id=sgCentre>熟食中心</button><button id=sgLive>地图搜索</button></div><div id=centreTools><label>用餐日期<input id=sgDay type=date value="${visitDate || singaporeDay()}"></label><div><button onclick="refreshCentres(this)">更新目录</button><output role=status></output></div></div><div id=mapResults></div><div id=personalList></div><div id=sgList></div><button class=addBranch onclick="addPlace()">＋ 手动添加门店</button></div>`;
}
function bindFeed() {
  const changeKind = (kind) => {
    feedKind = kind;
    feedLimit = 12;
    renderFeed();
  };
  sgRestaurant.onclick = () => changeKind("restaurant");
  sgCentre.onclick = () => changeKind("centre");
  sgLive.onclick = () => loadMapResults();
  sgQuery.oninput = () => {
    query = sgQuery.value.trim();
    feedLimit = 12;
    renderFeed(false);
  };
  sgDay.onchange = () => {
    feedLimit = 12;
    visitDate = sgDay.value;
    renderFeed(false);
  };
  renderFeed();
}
function renderFeed(fetchMap = true) {
  if (!m.querySelector("#sgList")) return;
  stopListPaging();
  const sg = city === "新加坡",
    centre = sg && feedKind === "centre",
    term = query || area,
    day = sgDay.value || singaporeDay();
  mapRequest++;
  mapResults.replaceChildren();
  sgCentre.hidden = !sg;
  sgRestaurant.hidden = !sg;
  sgLive.hidden = centre || (!term && sg && !nearby);
  sgRestaurant.setAttribute("aria-pressed", !centre);
  sgCentre.setAttribute("aria-pressed", centre);
  document.getElementById("centreTools").hidden = !centre;
  personalList.innerHTML = centre ? "" : myPlaces();
  if (!sg) {
    sgList.replaceChildren();
    if (fetchMap) loadMapResults();
    return;
  }
  const all = centre ? sgCentres : sgRestaurants,
    rows = all.filter((x) => sgMatches(x, term));
  if (centre && inSG(nearby)) {
    const dist = (x) => Math.hypot(x.lat - nearby.lat, x.lon - nearby.lon);
    rows.sort((a, b) => dist(a) - dist(b));
  }
  if (!centre) {
    const seen = new Set(),
      score = new Map();
    for (const x of rows) {
      const brand = x.name.split(" · ")[0],
        i =
          catalog.places.findIndex(
            (y) => y.name === x.name && y.address === x.address,
          ) + 4;
      const dishes = sgSource(x).rows,
        match =
          focusMeal === "多些蔬菜"
            ? dishes.filter((r) => r.group === "蔬菜").length
            : focusMeal === "鱼虾优先"
              ? dishes.filter((r) => /鱼|虾/.test(r.cn)).length
              : 0;
      const visits = i >= 4 ? logs.filter((v) => v.s === i) : [];
      score.set(
        x,
        (seen.has(brand) ? 0 : 5) +
          match +
          (i >= 4 && favorites.has(i) ? 3 : 0) +
          visits.filter((v) => v.again).length +
          (goal && visits.some((v) => v.occasion === goal) ? 5 : 0),
      );
      seen.add(brand);
    }
    rows.sort((a, b) => score.get(b) - score.get(a));
  }
  const other =
    term &&
    (centre ? sgRestaurants : sgCentres).some((x) => sgMatches(x, term));
  function card(x) {
    const j = all.indexOf(x);
    if (centre) {
      const closed = x.closures.find(([a, b]) => day >= a && day <= b);
      return `<button class=place onclick="openCentre(${j},'${day}')"><b>${esc(x.name)}</b><small>${inSG(nearby) ? distance(x) : ""}${esc(x.address)}</small>${closed ? `<small>计划${closed[2]} · ${closed[0]} 至 ${closed[1]}</small>` : ""}</button>`;
    }
    const [brand, branch] = x.name.split(" · "),
      match = menuMatchLabel(x, term);
    return `<button class="card place" onclick="enterBranch(${j})">${sgCardPhoto(x, term)}<b>${esc(brand)}</b><small>${esc(branch)}</small>${match ? `<small>${match}</small>` : ""}</button>`;
  }
  sgList.innerHTML = `<div class="${centre ? "centres" : "restaurantGrid"}"></div>${other ? `<button id=sgOther>查看匹配的${centre ? "餐厅" : "熟食中心"}</button>` : ""}${!rows.length && !other && !personalList.innerHTML ? "<p>没有匹配结果，可换个关键词或搜索地图。</p>" : ""}`;
  const grid = sgList.firstElementChild;
  grid.innerHTML = rows.slice(0, feedLimit).map(card).join("");
  if (feedLimit < rows.length) watchListTail(grid, () => {
    const start = feedLimit;
    feedLimit = Math.min(rows.length, start + 12);
    grid.insertAdjacentHTML("beforeend", rows.slice(start, feedLimit).map(card).join(""));
    return feedLimit < rows.length;
  });
  sgList.insertAdjacentHTML(
    "beforeend",
    centre
      ? `<small>${external(neaURL, "NEA 清洁安排")} · ${sgFetched || sgUpdated} · ${external("https://data.gov.sg/open-data-licence", "许可")}。未列日期不保证营业。</small>`
      : '<button onclick="photoCredits()">图片署名</button>',
  );
  const alt = m.querySelector("#sgOther");
  if (alt)
    alt.onclick = () => {
      feedKind = centre ? "restaurant" : "centre";
      feedLimit = 12;
      renderFeed(false);
    };
  if (fetchMap && !centre && nearby) loadMapResults();
}
function enterBranch(j) {
  const x = sgRestaurants[j];
  let i;
  try {
    mutateCatalog((c) => {
      i = c.places.findIndex(
        (y) => y.name === x.name && y.address === x.address,
      );
      if (i < 0) i = c.places.push({ ...x }) - 1;
    });
  } catch {
    alert("无法保存门店，请检查本机空间。");
    return;
  }
  openShop(i + 4);
}
async function loadMapResults() {
  const box = mapResults,
    id = ++mapRequest,
    sg = city === "新加坡",
    term = query || area;
  box.textContent = "正在查找门店…";
  try {
    const bias = nearby || (sg ? { lat: 1.29, lon: 103.85 } : null);
    const rows = await api("search", {
      query: [
        city === "附近" ? "" : sg ? "Singapore" : city,
        term || (sg ? "restaurants" : "餐厅"),
      ]
        .join(" ")
        .trim(),
      ...bias,
    });
    if (id !== mapRequest || !box.isConnected) return;
    results = rows.filter((x) => x.name && (!sg || inSG(x)));
    if (nearby) {
      const dist = (x) => Math.hypot(x.lat - nearby.lat, x.lon - nearby.lon);
      results = results
        .filter((x) => dist(x) < 0.5)
        .sort((a, b) => dist(a) - dist(b));
    }
    box.innerHTML = results.length
      ? `<small>Apple 地图</small>${results.map((x, i) => `<button class=place onclick="addPlace(${i})"><b>${esc(x.name)}</b><small>${distance(x)}${esc(x.address)}</small></button>`).join("")}`
      : "地图没有匹配的门店。";
  } catch {
    if (id === mapRequest && box.isConnected)
      box.textContent = "地图暂时不可用。";
  }
}
function orderRow(i) {
  const locked = locks.includes(i),
    name = esc(food[i][0]);
  return `<section class="course orderRow" data-key="dish-${i}">${dish(i)}<div class=ops><button aria-label="${locked ? "解锁" : "锁定"}" title="${locked ? "解锁" : "锁定"}" aria-pressed="${locked}" onclick="change(table,locks.includes(${i})?locks.filter(x=>x!==${i}):[...locks,${i}])"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="3" fill="${locked ? "currentColor" : "none"}"/><path d="${locked ? "M8 10V7a4 4 0 0 1 8 0v3" : "M8 10V7a4 4 0 0 1 8 0"}"/></svg></button><button aria-label="换一道" title="换一道" onclick="pick(${i})"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h17l-4-4M21 17H4l4 4"/></svg></button></div><div class=priceLine><strong class=price>${cash(food[i][2])}</strong><div class=quantity><button aria-label="${qty(i) === 1 ? "移除" : "减少" + name + "份数"}" onclick="${qty(i) === 1 ? "dropDish(" + i + ")" : "changeQty(" + i + ",-1)"}">−</button><b aria-live=polite>${qty(i)}</b><button aria-label="增加${name}份数" onclick="changeQty(${i},1)" ${qty(i) >= 99 ? "disabled" : ""}>＋</button></div></div></section>`;
}
