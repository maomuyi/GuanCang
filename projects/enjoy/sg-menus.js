// A branch must match a reviewed directory entry. Never infer prices from a brand name.
function sgSource(place) {
  if (!place || place.currency !== "SGD") return null;
  const entry = sgRestaurants.find(
    (x) =>
      x.name === place.name &&
      x.address === place.address &&
      x.city === place.city,
  );
  if (!entry) return null;
  const [brand, branch] = entry.name.split(" · ");
  const code = {
    "The Coconut Club": { "Beach Road": "br", Siglap: "sl", "New Bahru": "rv" }[
      branch
    ],
    "National Kitchen by Violet Oon": "nk",
    "JUMBO Seafood": {
      "Riverside Point": "JR",
      "The Riverwalk": "GA",
      "Dempsey Hill": "DM",
      "ION Orchard": "IO",
      "Jewel Changi Airport": "JE",
    }[branch],
    "Song Fa Bak Kut Teh": "sm",
    "Din Tai Fung": "dm",
  }[brand];
  const family = ["br", "sl", "rv"].includes(code)
    ? "coco"
    : /^[A-Z]{2}$/.test(code)
      ? "jumbo"
      : code;
  const rows = sgMenuData.menus[family],
    url = sgMenuData.sources[code];
  if (!rows || !url) return null;
  return {
    code,
    family,
    rows,
    url,
    priced: rows.filter((x) => x.price != null).length,
  };
}
function sourceLabel(src) {
  return src.priced
    ? `分店选录 ${src.rows.length} 道 · ${src.priced} 道有标价`
    : `品牌选录 ${src.rows.length} 道 · 价格待核`;
}
function attachMenu(store) {
  const src = sgSource(personal(store));
  if (!src) return;
  function missing(c, row) {
    const norm = (t) => t.trim().toLowerCase().replace(/\s+/g, " ");
    return !c.dishes.some(
      (x) =>
        x.store === store &&
        (x.sgOriginal === row.raw ||
          norm(x.raw) === norm(row.raw) ||
          norm(x.cn || "") === norm(row.cn)),
    );
  }
  if (!src.rows.some((row) => missing(catalog, row))) return false;
  mutateCatalog((c) => {
    for (const row of src.rows)
      if (missing(c, row))
        c.dishes.push({
          store,
          sgOriginal: row.raw,
          sgCode: src.code,
          raw: row.raw,
          cn: row.cn,
          price: row.price,
          group: row.group,
          portion: row.portion || "",
          ingredients: row.ingredients || "",
          source: src.priced ? "分店官方菜单" : "品牌官网菜单",
          checked: sgMenuData.checked,
          language: "en",
        });
  });
  return true;
}
function reference(x) {
  if (!x?.sgOriginal) return null;
  const src = sgSource(personal(x.store));
  if (!src || src.code !== x.sgCode) return null;
  const row = src.rows.find((r) => r.raw === x.sgOriginal);
  return row ? { ...src, row } : null;
}
function publicArt(x) {
  const r = reference(x);
  if (!r || x.raw !== r.row.raw || !r.row.art) return null;
  const key = r.row.art,
    credit = sgMenuData.credits[key];
  return {
    key,
    credit,
    url: `sg-${key}.jpg`,
    label: ["soup", "beefnoodle", "ribs"].includes(key)
      ? "同品牌参考 · 分店未核"
      : "同类参考 · 非本店菜图",
  };
}
function imageFor(x) {
  return x.photo || x.generatedImage || publicArt(x)?.url || "";
}
function imageLabel(x) {
  return x.photo
    ? x.photoCredit
      ? "商家供图 · " + x.photoCredit
      : "我的菜图"
    : x.generatedImage ? "AI 示意图" : publicArt(x)?.label || "暂无菜图";
}
function external(url, label) {
  return `<a target="_blank" rel="noopener noreferrer" href="${esc(url)}">${esc(label)}</a>`;
}
function menuContext(place) {
  const r = sgSource(place);
  if (!r) return "";
  const fees =
    r.family === "coco"
      ? "堂食另收 10% 服务费及消费税。"
      : r.family === "nk"
        ? "另收服务费及消费税。"
        : "";
  return `<div class=sourceTools><button onclick="confirmPrices()">拍照核价</button><details class=menuSource><summary>菜单来源</summary><small>${sourceLabel(r)} · ${sgMenuData.checked} 核对。${fees}</small>${external(r.url, r.priced ? "分店原菜单" : "品牌原菜单")}<button onclick="editBranch()">门店资料</button><button onclick="photoCredits()">图片署名</button></details></div>`;
}
function sourceDetail(i) {
  if (i < 8) return "";
  const x = dishInfo(i),
    r = reference(x),
    art = publicArt(x);
  if (!r)
    return x
      ? `<details class=evidence><summary>菜单来源</summary><small>${facts(i)}</small></details>`
      : "";
  const row = r.row;
  const original =
    row.price == null
      ? "原菜单未列固定价"
      : row.sizes
        ? row.sizes.map(([k, v]) => k + " " + cash(v)).join(" / ")
        : cash(row.price);
  const sizes =
    x.raw === row.raw && row.sizes
      ? `<label>规格<select aria-label="菜品规格" onchange="setSize(${i},this.value)"><option disabled ${row.sizes.some(([k]) => k === x.portion) ? "" : "selected"}>个人校正</option>${row.sizes.map(([k, v], j) => `<option value="${j}" ${k === x.portion ? "selected" : ""}>${k} · ${cash(k === x.portion ? x.price : x.sizeNotes?.[k] ? x.sizeNotes[k].price : v)}</option>`).join("")}</select></label>`
      : "";
  const photo =
    x.raw === row.raw && row.brandImage
      ? external(row.brandImage, "查看品牌原图")
      : "";
  const credit =
    !x.photo && art
      ? `<small>摄影 ${esc(art.credit.author)} · 已缩放　${external(art.credit.page, "原作")}${external(art.credit.link, art.credit.license)}</small>`
      : "";
  return `<div class=evidence>${sizes}${photo}${external(r.url + (row.page ? "#page=" + row.page : ""), row.page ? "原菜单 · 第 " + row.page + " 页" : "品牌菜单")}<details><summary>价格与来源</summary><small>${esc(row.raw)} · ${esc(original)} · ${sgMenuData.checked} 核对</small>${x.priceNote ? "<small>" + esc(x.priceNote) + "</small>" : ""}${credit}</details></div>`;
}
function setSize(i, index) {
  const x = dishInfo(i),
    choice = reference(x)?.row.sizes?.[+index];
  if (!choice) return;
  try {
    mutateCatalog((c) => {
      const current = c.dishes[i - 8];
      if (JSON.stringify(current) !== JSON.stringify(x)) throw Error();
      const saved = current.sizeNotes || {};
      saved[current.portion] = {
        price: current.price,
        priceNote: current.priceNote || "",
        low: current.low ?? null,
        high: current.high ?? null,
        serves: current.serves ?? null,
      };
      current.sizeNotes = saved;
      current.portion = choice[0];
      Object.assign(
        current,
        saved[choice[0]] || {
          price: choice[1],
          priceNote: "分店菜单规格",
          low: null,
          high: null,
          serves: null,
        },
      );
    });
    meal();
    inspectDish(i);
  } catch {
    alert("菜品已变化或本机空间不足，请重新打开核对。");
  }
}
function confirmPrices() {
  const ids = catalog.dishes.flatMap((x, j) => (x.store === s ? [j + 8] : [])),
    originals = ids.map(dishInfo);
  show(
    `<h2>核对现场价格</h2><p>${esc(shops[s][0])} · SGD</p><small>填写堂食单价。清空表示未知。只保存修改过的行，不改变历史手记。</small><form id=priceSheet><details class=more><summary>拍照或粘贴菜单，批量核价</summary><input type=file name=priceImage accept="image/*"><textarea rows=5 aria-label="核价原文" placeholder="每行一个菜名和价格，例如 Pork Ribs Soup S$9.90"></textarea><button type=button data-match>匹配并预填</button><output class=scanResult role=status></output></details>${ids.map((i, j) => `<label>${esc(food[i][0])} ${esc(originals[j].portion || "")}<input type=number min=0 step=.01 name="p${j}" placeholder="待核" value="${food[i][2] ?? ""}"></label>`).join("")}<output></output><button class=blue>保存现场价格</button></form>`,
  );
  wirePriceScan(priceSheet, ids);
  priceSheet.onsubmit = (e) => {
    e.preventDefault();
    const f = e.target;
    try {
      mutateCatalog((c) =>
        ids.forEach((i, j) => {
          const v = f.elements["p" + j].value,
            price = v === "" ? null : +v;
          if (price === originals[j].price) return;
          const current = c.dishes[i - 8];
          if (JSON.stringify(current) !== JSON.stringify(originals[j]))
            throw Error();
          Object.assign(current, {
            price,
            priceNote: "现场校正 " + todayLocal(),
          });
        }),
      );
      offerPlan = true;
      meal();
      toast("已更新本店估价");
    } catch {
      f.querySelector(":scope > output").value =
        "未保存，请检查空间或重新打开核对其他页面的改动。";
    }
  };
}
function sizeSuffix(i) {
  const x = dishInfo(i);
  return x.portion ? " · " + x.portion : "";
}
function matchedDish(place, term) {
  const q = term.trim().toLowerCase();
  return q
    ? sgSource(place)?.rows.find((r) =>
        (r.cn + " " + r.raw).toLowerCase().includes(q),
      )
    : null;
}
function menuMatchLabel(place, term) {
  const row = matchedDish(place, term);
  return row
    ? esc(row.cn) +
        " · " +
        (row.price == null
          ? "价格待核"
          : "菜单 S$" + row.price + (row.sizes ? " 起" : ""))
    : sgSource(place).priced
      ? ""
      : "分店价格待核";
}
function sgCardPhoto(place, term) {
  const src = sgSource(place),
    row = matchedDish(place, term) || src?.rows.find((r) => r.art);
  return row?.art
    ? `<img src="sg-${row.art}.jpg" alt="菜品参考图" loading=lazy><small>参考图</small>`
    : "";
}

function photoCredits() {
  show(
    "<h2>参考图与许可</h2><p>以下照片经缩放，沿用各自许可。品牌原图在商家网站打开。</p>" +
      Object.entries(sgMenuData.credits)
        .map(
          ([key, c]) =>
            `<section class="artCredit"><img src="sg-${key}.jpg" alt=""><div>${esc(c.author)}<br>${external(c.page, "原作")} · ${external(c.link, c.license)}</div></section>`,
        )
        .join(""),
  );
}
