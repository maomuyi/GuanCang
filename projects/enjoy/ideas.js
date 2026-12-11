// Private preferences and explicit meal plans survive a restart. A draft never counts as a visit.
const prefs = () => JSON.parse(localStorage.enjoyPrefs || "{}"),
  savedPlans = () => JSON.parse(localStorage.enjoyPlans || "[]");
function persist(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    alert("本机空间不足，未保存。请先导出资料。");
    return false;
  }
}
const tastes = [
  "酸香",
  "鲜味",
  "香辣",
  "清淡",
  "浓郁",
  "酥脆",
  "嫩滑",
  "炭烤",
  "香煎",
  "海鲜",
  "蔬菜",
  "尝鲜",
];
const dishGlossary = [
  [
    /risotto|烩饭/i,
    "意式烩饭",
    "米粒裹着浓稠汤汁，通常比粥更有嚼劲。",
    "浓郁 主食",
  ],
  [
    /gnocchi/i,
    "意式面疙瘩",
    "常用土豆和面粉制成，像柔软的小面团。",
    "嫩滑 主食",
  ],
  [
    /burrata/i,
    "布拉塔奶酪",
    "外层像马苏里拉，切开后有柔软的奶油夹心。",
    "浓郁 嫩滑 奶制品",
  ],
  [
    /ceviche/i,
    "酸汁腌海鲜",
    "常见做法是用柑橘汁腌生鱼，生熟程度需确认。",
    "酸香 海鲜 鱼",
  ],
  [
    /carpaccio/i,
    "薄切前菜",
    "常见为薄切生牛肉或鱼，也有蔬菜版本。请核对原料。",
    "薄切",
  ],
  [
    /pesto|青酱/i,
    "青酱",
    "常有罗勒、橄榄油、奶酪和坚果，适合拌面。",
    "浓郁 坚果",
  ],
  [
    /salmon|三文鱼/i,
    "三文鱼",
    "鱼肉油脂较丰富，可生食或煎烤，具体做法看菜单。",
    "鱼 海鲜 鲜味 荤",
  ],
  [
    /prawn|shrimp|虾/i,
    "虾",
    "常见口感紧实弹嫩，带壳与否请确认。",
    "虾 甲壳 海鲜 鲜味 荤",
  ],
  [
    /tiramisu/i,
    "提拉米苏",
    "咖啡浸润饼干，叠上柔软奶酪，部分做法含酒。",
    "甜 浓郁 嫩滑",
  ],
  [/tempura|天妇罗/i, "天妇罗", "通常裹薄面衣油炸，趁热吃更脆。", "油炸 酥脆"],
  [
    /tonkatsu/i,
    "日式炸猪排",
    "裹面包糠炸至酥脆，通常切条上桌。",
    "猪肉 油炸 酥脆 荤",
  ],
  [/hummus/i, "鹰嘴豆泥", "口感接近细滑的豆蓉，常配薄饼蘸食。", "嫩滑 芝麻"],
  [
    /ratatouille/i,
    "普罗旺斯炖蔬菜",
    "多种蔬菜与番茄慢炖，常作为配菜。",
    "蔬菜",
  ],
  [/paella/i, "西班牙锅饭", "浅锅煮米，底层可能有锅巴，常适合分享。", "主食"],
  [/pho\b/i, "越南河粉", "米粉配高汤，常另附香草和青柠。", "主食"],
  [/ramen|拉面/i, "拉面", "汤底、面条粗细和配料各店不同。", "主食"],
  [/steak|牛排/i, "牛排", "可向店员确认部位、熟度和是否适合分食。", "牛肉 荤"],
  [/ribs|排骨/i, "排骨", "通常带骨，标注重量可能包含骨头。", "肉类 荤"],
];
const dishInfo = (i) => catalog.dishes[i - 8] || {};
const guide = (i) =>
  dishGlossary.find(([pattern]) => pattern.test(food[i].slice(0, 2).join(" ")));
function traits(i) {
  const x = dishInfo(i),
    raw = [...food[i], tags[i], x.description, x.ingredients, guide(i)?.[3]]
      .join(" ")
      .toLowerCase();
  return (
    raw +
    " " +
    [
      [/grill|炭烤/, "炭烤"],
      [/pan.sear|香煎/, "香煎"],
      [/fried|炸/, "油炸 酥脆"],
      [/cream|奶油/, "浓郁 奶制品"],
      [/lemon|柠檬/, "酸香"],
      [/spicy|辣/, "香辣"],
      [/chicken|鸡肉/, "鸡肉 荤"],
      [/pork|猪肉/, "猪肉 荤"],
      [/beef|牛肉/, "牛肉 荤"],
      [/peanut/, "花生"],
      [/fish/, "鱼 海鲜 荤"],
      [/tofu/, "豆腐"],
      [/egg\b/, "鸡蛋"],
      [/milk|cheese/, "奶制品"],
      [/vegetable|greens/, "蔬菜"],
    ]
      .filter(([re]) => re.test(raw))
      .map((x) => x[1])
      .join(" ")
  );
}
const wordsOf = (t) =>
  String(t || "")
    .toLowerCase()
    .split(/[、，,，;；\s]+/)
    .filter(Boolean);
let ratedMeals, currentRatings;
function latestRatings() {
  if (ratedMeals === logs) return currentRatings;
  ratedMeals = logs;
  currentRatings = new Map();
  for (const meal of [...logs].sort((a,b)=>b.date.localeCompare(a.date))) {
    for (const id of meal.table) {
      const rating = meal.ratings?.[id] || (meal.liked?.includes(id) ? "还想吃" : "");
      if (rating && !currentRatings.has(id)) currentRatings.set(id,rating);
    }
  }
  return currentRatings;
}
function fit(i) {
  const text = traits(i),
    p = prefs(),
    likes = (p.likes || []).filter((t) => t !== "尝鲜" && text.includes(t)),
    dislikes = wordsOf(p.dislike).filter((t) => text.includes(t));
  const ratings = latestRatings();
  const rating = ratings.get(i);
  const learned = new Set();
  for (const [j,review] of ratings)
    if (review === "还想吃" && j !== i && food[j])
      for (const t of tastes.slice(0, -1))
        if (text.includes(t) && traits(j).includes(t)) learned.add(t);
  const score =
    likes.length * 3 +
    Math.min(2, learned.size) -
    dislikes.length * 5 +
    (rating === "还想吃" ? 5 : rating === "不会再点" ? -14 : 0) +
    (p.likes?.includes("尝鲜") && !logs.some((x) => x.table.includes(i))
      ? 1
      : 0);
  return {
    score,
    why: [
      rating && "上次反馈「" + rating + "」",
      likes.length && "符合你喜欢的" + likes.join("、"),
      learned.size && "和你喜欢的菜一样有" + [...learned].join("、") + "的特点",
      dislikes.length && "含你偏少选的特点：" + dislikes.join("、"),
    ]
      .filter(Boolean)
      .join("。"),
  };
}
function profileFields() {
  const p = prefs();
  return `<fieldset><legend>喜欢的风味和口感</legend><div class=chips>${tastes.map((t) => `<label><input type=checkbox name=flavour value="${t}" ${p.likes?.includes(t) ? "checked" : ""}>${t}</label>`).join("")}</div><label>尽量少选<input id=less value="${esc(p.dislike || "")}" placeholder="例如油炸、奶油"></label><label>长期不吃<input id=neverEat value="${esc(p.avoid || "")}" placeholder="多个词用逗号分开"></label><small>仅按已知文字筛选。缺少配料信息时，尤其是过敏和交叉接触，请向店员核实。</small></fieldset>`;
}
function rememberProfile() {
  return persist("enjoyPrefs", {
    likes: [...d.querySelectorAll("[name=flavour]:checked")].map(
      (x) => x.value,
    ),
    dislike: less.value.trim(),
    avoid: neverEat.value.trim(),
  });
}
const costOf = (ids) => ids.reduce((v, i) => v + (food[i][2] || 0) * qty(i), 0);
const eligible = (i) => allowed(i) && (i < 8 || availableForPlan(i));
function totalText(ids) {
  if (ids.length && ids.every((i) => food[i][2] == null)) return "总价待核";
  return (
    (ids.some((i) => food[i][2] == null) ? "已知小计 " : "") +
    cash(Math.round(costOf(ids) * 100) / 100)
  );
}
const styles = [
  "均衡搭配",
  "少花一点",
  "换个口味",
  "少点一些",
  "多尝几种",
  "留肚子吃甜品",
  "再加一道",
];
function assess(ids) {
  const notes = [],
    missing = ids.filter((i) => !dishInfo(i).serves),
    mains = ids.filter((i) => ["主食", "主菜"].includes(groups[i]));
  const portions = mains.reduce(
    (v, i) => v + (dishInfo(i).serves || 0) * qty(i),
    0,
  );
  if (portions)
    notes.push(
      `已标注的主菜和主食合计约 ${portions} 人份，供 ${n} 人参考。配菜另计。`,
    );
  if (missing.length)
    notes.push(`${missing.length} 道未标份量，无法准确判断够不够。`);
  if (portions > n * 1.5) notes.push("主菜和主食可能偏多，可以先少点一份。");
  if (mains.length && mains.every((i) => dishInfo(i).serves) && portions < n)
    notes.push("主菜和主食的标注人份少于用餐人数，可考虑加一道。");
  for (const t of ["油炸", "浓郁", "炭烤", "香辣"])
    if (ids.filter((i) => traits(i).includes(t)).length > 1)
      notes.push(`有多道${t}菜，想换口味可替换其中一道。`);
  if (ids.filter((i) => groups[i] === "主食").length > 1)
    notes.push("有多道主食，可考虑分享。");
  if (
    ids.length >= 2 &&
    !ids.some((i) => groups[i] === "蔬菜" || traits(i).includes("蔬菜"))
  )
    notes.push("还没有明确的蔬菜，可以搭一道时蔬。");
  const unknown = ids.filter((i) => food[i][2] == null);
  if (unknown.length)
    notes.push("未计价：" + unknown.map((i) => food[i][0]).join("、") + "。");
  if (budget && costOf(ids) > budget * n)
    notes.push("已知小计超预算，锁定菜仍保留。");
  return notes;
}
// Bounded search compares whole combinations. Locks count towards cost and servings.
function compose(style = 0, anchor = null) {
  const fixed = [...new Set(style === 6 ? table : locks)].filter(allowed);
  const active = menu().filter((i) => eligible(i) && !fixed.includes(i));
  const goalCount = n === 1 ? 1 : n + 1;
  const target = Math.max(
    fixed.length,
    [
      goalCount,
      goalCount,
      goalCount,
      Math.max(1, table.length - 1),
      goalCount + 1,
      Math.max(1, goalCount - 1),
      fixed.length + 1,
    ][style],
  );
  const liked = new Set(logs.flatMap((x) => x.table)),
    old = new Set(table);
  const ref = anchor ? anchor.table.map((i) => traits(i)) : [];
  const scores = new Map(
    active.map((i) => {
      const text = traits(i),
        price = food[i][2],
        group = groups[i];
      const match = ref.reduce(
        (v, r) =>
          v + tastes.filter((t) => r.includes(t) && text.includes(t)).length,
        0,
      );
      const occasionScore =
        /聚会|商务|生日|纪念/.test(goal) &&
        ((dishInfo(i).serves || 0) > 1 || text.includes("分享"))
          ? 3
          : /一人/.test(goal) && dishInfo(i).serves > 1
            ? -6
            : 0;
      const score =
        occasionScore +
        fit(i).score +
        (group === "主菜" ? 5 : group === "蔬菜" ? 2 : 0) +
        (i === mains[s] ? 3 : 0) +
        (focusMeal === "多些蔬菜" && group === "蔬菜" ? 6 : 0) +
        (focusMeal === "鱼虾优先" && text.includes("海鲜") ? 6 : 0) +
        (price == null ? -5 : 0) +
        match * 4 +
        (anchor?.table.includes(i) ? 8 : 0) +
        (style === 2 ? (old.has(i) ? -9 : liked.has(i) ? 0 : 4) : 0) +
        (style === 3 && old.has(i) ? 6 : 0) +
        (style === 5 && group === "甜品" ? -10 : 0) +
        (style === 1 ? (price == null ? -35 : -14 * Math.log1p(price)) : 0);
      return [i, score];
    }),
  );
  const traitsById = new Map([...active, ...fixed].map((i) => [i, traits(i)]));
  const pool = active
    .sort((a, b) => scores.get(b) - scores.get(a))
    .slice(0, 55);
  let beam = [{ ids: fixed, score: 0, last: -1 }],
    best = fixed;
  while (beam.length && best.length < target) {
    const next = [];
    for (const row of beam)
      for (let k = row.last + 1; k < pool.length; k++) {
        const i = pool[k],
          ids = [...row.ids, i];
        if (budget && costOf(ids) > budget * n + 1e-7) continue;
        if (
          style === 1 &&
          table.length &&
          (food[i][2] == null || costOf(ids) >= costOf(table))
        )
          continue;
        const repeated = row.ids.some((j) => groups[j] === groups[i]);
        const same = ["油炸", "浓郁", "炭烤"].some(
          (t) =>
            traitsById.get(i).includes(t) &&
            row.ids.some((j) => traitsById.get(j).includes(t)),
        );
        const servings = ids
          .filter((j) => ["主食", "主菜"].includes(groups[j]))
          .reduce((v, j) => v + (dishInfo(j).serves || 0) * qty(j), 0);
        next.push({
          ids,
          last: k,
          score:
            row.score +
            scores.get(i) +
            (repeated ? -4 : 4) -
            (same ? 3 : 0) -
            Math.max(0, servings - n) * 2,
        });
      }
    beam = next.sort((a, b) => b.score - a.score).slice(0, 40);
    if (beam.length) best = beam[0].ids;
  }
  return best;
}
function planTools() {
  return `<div class=decision><button class=blue onclick="comparePlans()">帮我搭一桌</button><button onclick="checkTable()">份量与费用</button><button onclick="saveForLater()">存为计划</button></div>`;
}
function comparePlans(focus = -1, ref = -1) {
  const seen = new Set(),
    options = [];
  for (const k of focus < 0 ? [0, 1, 2] : [focus]) {
    const ids = compose(k, logs[ref]),
      key = [...ids].sort().join();
    if ((k === 3 || k === 5) && ids.length >= table.length && table.length)
      continue;
    if (
      !ids.length ||
      seen.has(key) ||
      (k === 1 &&
        table.length &&
        (costOf(ids) >= costOf(table) ||
          ids.some((i) => food[i][2] == null))) ||
      (k === 6 && ids.length <= table.length)
    )
      continue;
    seen.add(key);
    options.push({ k, ids });
  }
  show(
    `<h2>${ref >= 0 ? "像那次一样吃" : "这顿怎么搭"}</h2><p>${n} 人 · ${budget ? "人均预算 " + cash(budget) : "不限预算"}</p><label><select aria-label="搭配方式" onchange="comparePlans(+this.value,${ref})"><option value=-1>比较方案</option><option value=0 ${focus === 0 ? "selected" : ""}>均衡搭配</option><option value=1 ${focus === 1 ? "selected" : ""}>少花一点</option><option value=2 ${focus === 2 ? "selected" : ""}>换个口味</option><option value=5 ${focus === 5 ? "selected" : ""}>留肚子吃甜品</option><option value=3 ${focus === 3 ? "selected" : ""}>少点一些</option><option value=6 ${focus === 6 ? "selected" : ""}>再加一道</option><option value=4 ${focus === 4 ? "selected" : ""}>想多尝几种</option></select></label><form onsubmit="event.preventDefault();parseAdjustment(this.elements.request.value)"><div class=row><input name=request aria-label="调整这一桌" placeholder="例如少点一些、再便宜一点"><button>调整</button></div><output id=adjustHint></output></form>${options.map(({ k, ids }, j) => `<article class=proposal>${planPreview(ids)}<h3>${styles[k]}　${totalText(ids)}</h3><small>${ids.every((i) => food[i][2] == null) ? "价格未公布，无法估算人均" : "按已知价格人均 " + cash(+(costOf(ids) / n).toFixed(2)) + " · 未含附加费"}</small>${ids.map((i) => `<p>${esc(food[i][0])} × ${qty(i)}　${cash(food[i][2])}<small>${locks.includes(i) ? "已锁定" : esc(fit(i).why)}</small></p>`).join("")}<small>${esc(assess(ids).join(" "))}</small><button class=blue data-plan="${j}">采用这一桌</button></article>`).join("") || "<p>没有符合条件的新搭配。可以调整预算、解锁菜品或补充菜单。</p>"}<small>过敏原请向店员确认。</small>`,
  );
  d.querySelectorAll("[data-plan]").forEach(
    (b) =>
      (b.onclick = () => {
        const ids = options[+b.dataset.plan].ids;
        if (
          ids.some((i) => !allowed(i) || (!locks.includes(i) && !eligible(i)))
        )
          return comparePlans(focus, ref);
        mode = "table";
        change(
          ids,
          locks.filter((i) => ids.includes(i)),
        );
      }),
  );
}
function checkTable() {
  const fees = drafts[s]?.fees || {};
  show(
    `<h2>这一桌够吗？</h2><p>${n} 人 · ${table.length} 道 · ${totalText(table)}</p>${assess(
      table,
    )
      .map((t) => `<p>${esc(t)}</p>`)
      .join(
        "",
      )}<button onclick="comparePlans(3)">少点一些</button> <button onclick="comparePlans(6)">再加一道</button><h3>估算实付</h3><form id=feesForm><label>税率 %<input type=number min=0 step=any name=tax value="${fees.tax || 0}"></label><label>服务费 %<input type=number min=0 step=any name=service value="${fees.service || 0}"></label><label><input type=checkbox name=compound ${fees.compound ? "checked" : ""}>服务费也计税</label><label>换算币种<select name=unit>${currencies.map((t) => `<option ${t === (fees.unit || "CNY") ? "selected" : ""}>${t}</option>`).join("")}</select></label><label>每 1 ${currency()} 可兑换多少（自行填写）<input name=rate type=number min=0 step=any value="${fees.rate || ""}"></label><output aria-live=polite></output></form><small>按已知小计和手填费率估算，实际以账单为准。</small>`,
  );
  const f = feesForm;
  f.oninput = () => {
    const v = Object.fromEntries(new FormData(f)),
      a = subtotal(),
      service = (a * Math.max(0, +v.service)) / 100,
      total =
        a +
        service +
        ((a + (v.compound ? service : 0)) * Math.max(0, +v.tax)) / 100;
    f.querySelector("output").value =
      table.length && table.every((i) => food[i][2] == null)
        ? "尚无可用单价，请先核价。"
        : (table.some((i) => food[i][2] == null) ? "仅计已知菜品 · " : "") +
          `预计 ${cash(+total.toFixed(2))} · 人均 ${cash(+(total / n).toFixed(2))}` +
          (+v.rate > 0 ? ` · 约 ${v.unit} ${(total * v.rate).toFixed(2)}` : "");
    drafts[s].fees = v;
    sessionStorage.tables = JSON.stringify(drafts);
  };
  f.oninput();
}
function dishAdvice(i) {
  const g = guide(i),
    x = dishInfo(i),
    notes = assess([...new Set([...table, i])]).filter((t) =>
      /多道|偏多/.test(t),
    );
  return `${g ? `<details class=more><summary>常见做法</summary><p>${g[2]}</p></details>` : ""}${x.ingredients ? `<p>食材 · ${esc(x.ingredients)}</p>` : ""}${x.serves ? `<p>每份约供 ${x.serves} 人</p>` : ""}<p>${esc([fit(i).why, ...notes].filter(Boolean).join(" "))}</p>${table.includes(i) ? `<button onclick="pick(${i})">换一道</button>` : ""}`;
}

function todayLocal() {
  return new Date().toLocaleDateString("sv-SE");
}
function saveForLater() {
  if (!table.length) return alert("先选几道菜再保存。");
  show(
    `<h2>留到下次吃</h2><p>${esc(shops[s][0])} · ${totalText(table)}</p><form id=futureMeal><label>日期<input name=date type=date value="${todayLocal()}" required></label><label>时间<input name=when type=time required value="${time}"></label><label>场合<input name=event value="${esc(goal)}" placeholder="生日、约会、商务宴请"></label><label>准备事项<textarea name=memo placeholder="预约、安静座位、蛋糕、上菜时间"></textarea></label><button class=blue>保存计划</button></form><small>仅保存在本机，不会替你预订或点亮星图。</small>`,
  );
  futureMeal.onsubmit = (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target));
    if (
      persist("enjoyPlans", [
        {
          ...v,
          s,
          n,
          budget,
          table: [...table],
          counts: { ...counts },
          locks: [...locks],
          avoid,
          focusMeal,
        },
        ...savedPlans(),
      ])
    ) {
      d.close();
      toast("已保存，可在首页继续");
    }
  };
}
function browseShops(){
  if(d.open)d.close();
  if(!m.querySelector("#sgQuery"))home();
}
function groupStores(){
  const options=catalog.places.map((x,i)=>({name:x.name,address:x.address,open:()=>openShop(i+4)}));
  if(city==="新加坡")sgRestaurants.forEach((x,i)=>{
    if(!options.some(y=>y.name===x.name&&y.address===x.address))
      options.push({name:x.name,address:x.address,open:()=>enterBranch(i)});
  });
  show('<h2>选择约饭餐厅</h2><input type=search id=groupSearch aria-label="搜索约饭餐厅" placeholder="店名或地址"><div id=groupChoices></div>');
  function render(){
    const term=groupSearch.value.trim().toLowerCase();
    groupChoices.replaceChildren();
    for(const x of options.filter(x=>(x.name+" "+x.address).toLowerCase().includes(term))){
      const button=document.createElement("button");
      button.className="place";
      button.innerHTML="<b>"+esc(x.name)+"</b><small>"+esc(x.address)+"</small>";
      button.onclick=()=>{
        n=Math.max(2,n);
        x.open();
        if(!d.open && menu().length)together();
      };
      groupChoices.append(button);
    }
    if(!groupChoices.children.length)groupChoices.innerHTML='<p>没有匹配的餐厅</p><button onclick="browseShops()">去首页找店</button>';
  }
  groupSearch.oninput=render;render();
}
function planList() {
  const rows = savedPlans();
  show(
    `<h2>用餐计划</h2>${rows.map((x, i) => `<article class=proposal><small>${esc(x.date)} · ${esc(x.when)} · ${x.n} 人</small><h3>${esc(shops[x.s][0])}</h3><p>${esc([x.event, x.memo].filter(Boolean).join(" · "))}</p><p>${x.table.map((j) => esc(food[j][0]) + " × " + (x.counts[j] || 1)).join("、")}</p><button class=blue onclick="resumePlan(${i})">继续这一桌</button> <button onclick="removePlan(${i})">删除计划</button></article>`).join("") || '<div class=emptyAction><p>还没有用餐计划</p><button class=blue onclick="browseShops()">选店安排一餐</button></div>' }`,
  );
}
function removePlan(i) {
  const rows = savedPlans();
  if (confirm("删除这份计划？")) {
    rows.splice(i, 1);
    if (persist("enjoyPlans", rows)) planList();
  }
}
function resumePlan(i) {
  const x = savedPlans()[i];
  n = x.n;
  time = x.when;
  goal = x.event;
  avoid = [avoid, x.avoid].filter(Boolean).join(" ");
  focusMeal = x.focusMeal;
  budget = x.budget;
  openShop(x.s);
  const ids = x.table.filter((j) => menu().includes(j) && eligible(j));
  change(
    ids,
    x.locks.filter((j) => ids.includes(j)),
  );
  counts = { ...x.counts };
  meal();
  if (ids.length < x.table.length)
    toast("已跳过不符合时段、有效期或忌口的菜，请重新核对");
}
function occasionTip() {
  const t = /生日|纪念/.test(goal)
    ? "可提前确认蛋糕、蜡烛和甜品上桌时间。"
    : /商务|宴请/.test(goal)
      ? "建议确认包间、等候时间和开票方式。"
      : /约会/.test(goal)
        ? "想安静聊天，可以提前确认座位和用餐时限。"
        : /聚会/.test(goal)
          ? "先问清忌口，再确认哪些菜适合分食。"
          : "";
  return t ? `<small>${t}</small>` : "";
}
function homeTools() {
  const pending = pendingOrders();
  const active = Object.keys(drafts).filter(
    (i) => +i >= 4 && drafts[i]?.table?.length && shops[i] && !pending.some(x => x.s === +i && sameTable(x,drafts[i])),
  );
  return `${active.length ? `<details class=previous><summary>继续未完成的一桌</summary>${active.map((i) => `<button class=place onclick="openShop(${+i})">继续 · ${esc(shops[i][0])} · ${esc(shops[i][1])}</button>`).join("")}</details>` : ""}`;
}
function similarMeal(index) {
  const x = logs[index],
    source = x.table.map((i) => traits(i)),
    rows = shops
      .map((shop, i) => {
        if (x.s < 4 !== i < 4) return null;
        const ids =
          i < 4
            ? [
                [0, 5, 4, 6, 3, 7],
                [1, 5, 4, 6, 7, 3],
                [2, 5, 7, 3, 4],
                [6, 3, 5, 7, 4],
              ][i]
            : catalog.dishes.flatMap((v, k) => (v.store === i ? [k + 8] : []));
        const match = new Set();
        let exact = 0;
        for (const j of ids.filter(eligible)) {
          if (x.table.includes(j)) exact++;
          for (const t of tastes.slice(0, -1))
            if (traits(j).includes(t) && source.some((r) => r.includes(t)))
              match.add(t);
        }
        const event =
          !!x.occasion &&
          logs.some((v) => v.s === i && v.occasion === x.occasion);
        const environment = wordsOf(personal(x.s)?.ambience).some((t) =>
          personal(i)?.ambience?.includes(t),
        );
        const previous =
          x.paid && currency(x.s) === currency(i) ? Number(x.paid) / x.n : 0;
        const comparable =
          previous > 0 &&
          logs.some(
            (v) =>
              v.s === i &&
              v.paid &&
              Math.abs(Number(v.paid) / v.n - previous) <= previous * 0.2,
          );
        const here = area && shop[1].includes(area);
        return {
          i,
          score:
            exact * 3 +
            match.size * 2 +
            Number(event) +
            Number(!!here) +
            Number(environment) +
            Number(comparable),
          why: [
            environment && "环境备注相近",
            comparable && "历史人均相近",
            exact && "有原来点过的菜",
            [...match].join("、"),
            event && "同场合去过",
            here && "在所选区域",
          ]
            .filter(Boolean)
            .join(" · "),
        };
      })
      .filter((r) => r && r.score)
      .sort((a, b) => b.score - a.score);
  show(
    `<h2>像那次一样吃</h2><p>${esc(shops[x.s][0])} · ${esc(x.occasion || x.date)}</p><small>按已有菜单的风味、原菜和场合匹配。沿用本次人数、时间和预算。门店环境需另行确认。</small>${rows.map((r) => `<button class=place onclick="openShop(${r.i});comparePlans(0,${index})"><b>${esc(shops[r.i][0])}</b><small>${esc(shops[r.i][1])} · ${esc(r.why)}</small></button>`).join("") || "<p>还没有相似菜单，先添加附近门店试试。</p>"}`,
  );
}
function memories() {
  const keys = ["年份", "城市", "同行人", "场合", "旅行", "纪念日"],
    get = (x, k) =>
      [x.date.slice(0, 4), cityOf(x.s), x.company, x.occasion, x.trip, x.milestone][k] || "";
  show(
    `<h2>我的食旅回忆</h2><div class=pair><select aria-label="按什么回看" id=dimension>${keys.map((v, i) => `<option value="${i}">${v}</option>`).join("")}</select><select aria-label="筛选回忆" id=memoryValue></select></div><input id=memoryQuery placeholder="搜餐厅、菜名、同行人或纪念日"><div id=memoriesList></div>`,
  );
  function render() {
    const q = memoryQuery.value.trim().toLowerCase(),
      rows = logs
        .filter(
          (x) =>
            (!memoryValue.value ||
              get(x, +dimension.value) === memoryValue.value) &&
            [shops[x.s][0], cityOf(x.s), x.note, x.milestone, x.company, x.trip, ...x.table.flatMap(i => pastDish(x,i).slice(0,2))]
              .join(" ")
              .toLowerCase()
              .includes(q),
        )
        .sort((a, b) => b.date.localeCompare(a.date));
    const stats = new Map(),
      places = new Map();
    for (const x of rows) {
      places.set(x.s, (places.get(x.s) || 0) + 1);
      for (const j of x.table) {
        const item = stats.get(j) || { j, x, count: 0, yes: 0, no: 0 };
        item.count++;
        if (x.liked?.includes(j)) item.yes++;
        if (x.ratings?.[j] === "不会再点") item.no++;
        stats.set(j, item);
      }
    }
    const list = [...stats.values()],
      ranked = list
        .filter((v) => v.yes)
        .sort((a, b) => b.yes - a.yes || b.count - a.count)
        .slice(0, 10),
      frequent = [...places].sort((a, b) => b[1] - a[1])[0];
    const card = (x) =>
      `<button class=memory onclick="detail(${logs.indexOf(x)})">${memoryPhoto(x)}<div><small>${esc(x.date)} · ${esc(cityOf(x.s))}</small><b>${esc(shops[x.s][0])}</b><p>${esc(x.note || x.table.map((j) => pastDish(x, j)[0]).join("、"))}</p></div></button>`;
    const anniversary = rows.filter(
      (x) =>
        x.date.slice(5) === todayLocal().slice(5) &&
        x.date.slice(0, 4) !== todayLocal().slice(0, 4),
    );
    const dish = (v) =>
      `<button class=place onclick="detail(${logs.indexOf(v.x)})"><b>${esc(pastDish(v.x, v.j)[0])}</b><small>${esc(shops[v.x.s][0])} · 吃过 ${v.count} 次 · 想再点 ${v.yes} 次${v.no ? " · 不会再点 " + v.no + " 次" : ""}</small></button>`;
    const first = list.filter((v) =>
      rows.some(
        (x) =>
          x.table.includes(v.j) &&
          !logs.some((y) => y.table.includes(v.j) && y.date < x.date),
      ),
    );
    memoriesList.innerHTML = `<p>${rows.length} 顿 · ${places.size} 家店 · ${new Set(rows.map((x) => cityOf(x.s))).size} 座城市</p>${frequent ? `<p>最常去 ${esc(shops[frequent[0]][0])} · ${frequent[1]} 次</p>` : ""}${anniversary.length ? "<h3>往年今天</h3>" + anniversary.map(card).join("") : ""}<h3>我的十道菜</h3>${ranked.map(dish).join("") || "<small>在手记里标记「还想吃」，这里会按次数整理。</small>"}<details><summary>第一次记录的菜 · ${first.length}</summary>${first.map(dish).join("")}</details><details><summary>全部菜品与反馈</summary>${list.map(dish).join("")}</details><h3>那些饭</h3>${rows.map(card).join("")}`;
  }
  dimension.onchange = () => {
    memoryValue.innerHTML =
      '<option value="">全部</option>' +
      [...new Set(logs.map((x) => get(x, +dimension.value)).filter(Boolean))]
        .sort()
        .reverse()
        .map((t) => `<option>${esc(t)}</option>`)
        .join("");
    render();
  };
  memoryValue.onchange = memoryQuery.oninput = render;
  dimension.onchange();
}
function feedbackFields(x) {
  return `<details class=more><summary>这几道菜，下次还点吗？</summary>${(x?.table || table).map((i) => `<label>${esc(pastDish(x, i)[0])}<select name="rating${i}" onchange="this.form.querySelector('[name=liked][value=&quot;${i}&quot;]').checked=this.value==='还想吃'">${["", "还想吃", "一般", "不会再点"].map((v) => `<option value="${v}" ${v === (x?.ratings?.[i] || (x?.liked?.includes(i) ? "还想吃" : "")) ? "selected" : ""}>${v || "暂不评价"}</option>`).join("")}</select></label>`).join("")}<label>旅行名称<input name=trip value="${esc(x?.trip || "")}" placeholder="例如京都秋游"></label></details>`;
}
function receiptFields(x) {
  return `<details class=more><summary>拍账单，核对实付</summary><input type=file accept="image/*" onchange="readBill(this)"><output role=status></output><div class=bill></div><button hidden type=button class=saveBill>保存账单照片</button><img class="detailPhoto billImage" alt="私人账单" ${x?.receipt ? 'src="'+esc(x.receipt)+'"' : 'hidden'}><button type=button class=removeBill ${x?.receipt ? '' : 'hidden'}>移除账单照片</button></details>`;
}
async function readBill(input) {
  const file = input.files[0],
    box = input.parentElement.querySelector(".bill"),
    out = input.nextElementSibling;
  if (!file) return;
  const form = input.form;
  const save = form.querySelector(".saveBill");
  save.hidden = false;
  save.onclick = async () => {
    save.disabled = form.querySelector("[type=submit]").disabled = true;
    try {
      const image = form.querySelector(".billImage");
      image.src = await dishPhoto(file,1600);
      image.hidden = form.querySelector(".removeBill").hidden = false;
      save.hidden = true;
      image.dispatchEvent(new Event("input",{bubbles:true}));
    } catch { out.value = "无法读取账单照片"; }
    finally { save.disabled = form.querySelector("[type=submit]").disabled = false; }
  };
  out.value = "正在本机识别账单…";
  box.replaceChildren();
  try {
    const lines = readLines(await api("read", file));
    out.value = "请对照原单。只在你选择后填写实付。";
    const meal = form.originalMeal;
    const ids = meal?.table || table;
    box.innerHTML = `<pre>${esc(lines)}</pre><p>核对这一桌</p>${ids.map(i => {
      const [,name,price] = pastDish(meal,i);
      return `<small>${esc(name)} × ${meal ? meal.counts?.[i] || 1 : qty(i)} · ${price == null ? "未标价" : cash(price,meal?.s ?? s)} · ${lines.toLowerCase().includes(name.toLowerCase()) ? "找到同名文字" : "请核对"}</small>`;
    }).join("")}`;
    for (const line of lines.split("\n")) {
      const m = line.match(/(\d+(?:[.,]\d{1,2})?)\s*(?:元|円)?$/);
      if (!m) continue;
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "填为实付 · " + line;
      button.onclick = () => {
        const field = input.form.elements.paid;
        field.value = m[1].replace(",", ".");
        field.closest("details").open = true;
        field.dispatchEvent(new Event("input", { bubbles: true }));
        out.value = "已填入实付 " + field.value + "，请核对币种和小数点。";
      };
      box.append(button);
    }
  } catch {
    out.value = "无法识别，请手动填写实付。";
  }
}
const phrases = {
  en: [
    "How many people does this serve?",
    "What ingredients are in this dish?",
    "Can the sauce be served separately?",
    "Could you check the ingredients and possible cross-contact with the following?",
  ],
  ja: [
    "何人分ですか？",
    "どんな食材が入っていますか？",
    "ソースを別にできますか？",
    "次の食材の使用と混入の可能性を確認してください。",
  ],
  ko: [
    "몇 인분인가요?",
    "어떤 재료가 들어가나요?",
    "소스를 따로 주실 수 있나요?",
    "다음 재료의 사용 및 교차 접촉 가능성을 확인해 주세요.",
  ],
  fr: [
    "Pour combien de personnes ?",
    "Quels sont les ingrédients ?",
    "La sauce à part, si possible ?",
    "Merci de vérifier les ingrédients et les risques de contact croisé avec les aliments suivants.",
  ],
  es: [
    "¿Para cuántas personas es?",
    "¿Qué ingredientes lleva?",
    "¿Puede servir la salsa aparte?",
    "Compruebe los ingredientes y el posible contacto cruzado con lo siguiente.",
  ],
  it: [
    "Per quante persone è?",
    "Quali sono gli ingredienti?",
    "La salsa a parte, per favore?",
    "Verificate gli ingredienti e il possibile contatto con questi alimenti.",
  ],
  de: [
    "Für wie viele Personen ist das?",
    "Welche Zutaten enthält das Gericht?",
    "Kann ich die Sauce separat bekommen?",
    "Bitte prüfen Sie die Zutaten und möglichen Kreuzkontakt mit folgenden Lebensmitteln.",
  ],
  zh: [
    "这一份够几个人？",
    "这道菜用了哪些食材？",
    "酱汁可以分开放吗？",
    "请确认是否含以下食材或存在交叉接触。",
  ],
};
function say(text, lang) {
  if (window.webkit?.messageHandlers?.device)
    return webkit.messageHandlers.device
      .postMessage({ action: "speak", text, lang })
      .catch(() => alert("设备没有对应语音，请展示文字。"));
  if (!window.speechSynthesis)
    return alert("此设备不支持朗读，请直接展示文字。");
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  u.onerror = (e) => {
    if (!["interrupted", "canceled"].includes(e.error))
      alert("没有可用语音，请展示文字。");
  };
  speechSynthesis.speak(u);
}
function languageTools() {
  return `<details class=more><summary>和店员沟通</summary><label>朗读语言<select id=speakLang onchange="renderPhrases()">${["en 英语", "ja 日语", "ko 韩语", "fr 法语", "es 西班牙语", "it 意大利语", "de 德语", "zh 中文"].map((t) => `<option value="${t.split(" ")[0]}" ${dishInfo(table[0]).language === t.split(" ")[0] ? "selected" : ""}>${t}</option>`).join("")}</select></label><label>要展示的食材原文（自行核对，不自动翻译）<input id=showAvoid oninput="renderPhrases()"></label><div id=phraseList></div></details>`;
}
function renderPhrases() {
  const lang = speakLang.value;
  const rows = [
    ...table.map((i) => [food[i][0], food[i][1]]),
    ...phrases.zh.slice(0, 3).map((v, i) => [v, phrases[lang][i]]),
    ...(showAvoid.value.trim()
      ? [[phrases.zh[3], phrases[lang][3] + " " + showAvoid.value.trim()]]
      : []),
  ];
  phraseList.innerHTML = rows
    .map(
      ([a, b]) => `<p>${esc(a)}<br><b>${esc(b)}</b> <button>朗读</button></p>`,
    )
    .join("");
  phraseList
    .querySelectorAll("button")
    .forEach((b, j) => (b.onclick = () => say(rows[j][1], lang)));
}

function swapSummary(old, i) {
  const ids = table.map((j) => (j === old ? i : j));
  return [
    fit(i).why,
    "换后 " + totalText(ids),
    budget && costOf(ids) > budget * n ? "超出预算" : "",
    ...assess(ids).filter((t) => /多道|偏多/.test(t)),
  ]
    .filter(Boolean)
    .map(esc)
    .join(" · ");
}
function quickPlaceFields() {
  return `<label>保存到<select name=branch onchange="this.form.querySelector('.newBranch').hidden=this.value!==''"><option value="">新的一餐</option>${catalog.places.map((x, j) => `<option value="${j + 4}">${esc(x.name)} · ${esc(x.address)} · ${x.currency}</option>`).join("")}</select></label><div class=newBranch><label>店名（可稍后补）<input name=branchName placeholder="未填写时按时间命名"></label><label>城市<input name=town></label><label>分店或地址<input name=street></label><label>菜单币种<select name=money>${currencies.map((t) => `<option ${t === "SGD" ? "selected" : ""}>${t}</option>`).join("")}</select></label></div>`;
}
function quickStore(data, f) {
  const v = Object.fromEntries(new FormData(f));
  if (v.branch !== "") return +v.branch;
  const name = v.branchName.trim() || "随手拍 · " + new Date().toLocaleString(),
    address = v.street.trim() || "分店待补",
    city = v.town.trim() || "城市待补";
  data.places.push({ name, address, city, currency: v.money, manual: true });
  return data.places.length + 3;
}
function editBranch() {
  const x = personal(s);
  show(
    `<h2>补充门店资料</h2><form id=branchForm>${[
      ["name", "店名"],
      ["city", "城市"],
      ["address", "分店或地址"],
      ["ambience", "环境与座位"],
      ["booking", "预约和等候说明"],
      ["official", "官方菜单链接（HTTPS）"],
    ]
      .map(
        ([k, t]) =>
          `<label>${t}<input name="${k}" value="${esc(x[k] || "")}" ${["name", "city", "address"].includes(k) ? "required" : ""}></label>`,
      )
      .join("")}<output></output><button class=blue>保存资料</button></form>`,
  );
  branchForm.onsubmit = (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target));
    if (v.official && !/^https:\/\/[^\s]+$/i.test(v.official)) {
      e.target.querySelector("output").value = "请填写完整的 HTTPS 链接";
      return;
    }
    try {
      mutateCatalog((c) => Object.assign(c.places[s - 4], v));
      meal();
    } catch {
      e.target.querySelector("output").value = "保存失败，请检查本机空间";
    }
  };
}
function branchNotes(x) {
  if (!x) return "";
  if (sgSource(x))
    return esc([x.ambience, x.booking].filter(Boolean).join(" · "));
  return `<p>${esc([x.ambience, x.booking].filter(Boolean).join(" · "))}</p><button onclick="editBranch()">门店资料</button> ${/^https:\/\//i.test(x.official || "") ? `<a target=_blank rel=noreferrer href="${esc(x.official)}">查看官方菜单</a>` : ""}`;
}
function validateExtras(data, places, dishes, ok) {
  const str = (x) => typeof x === "string",
    num = (x) => Number.isFinite(x) && x >= 0,
    idx = (i, n) => Number.isInteger(i) && i >= 0 && i < n;
  const p = data.enjoyPrefs;
  if (p)
    ok(
      Array.isArray(p.likes) &&
        p.likes.every((t) => tastes.includes(t)) &&
        str(p.dislike) &&
        str(p.avoid),
    );
  ok(Array.isArray(data.enjoyPlans ?? []));
  for (const x of data.enjoyPlans || []) {
    ok(
      idx(x.s, places.length + 4) &&
        Number.isInteger(x.n) &&
        x.n >= 1 &&
        x.n <= 6 &&
        num(x.budget) &&
        str(x.when) &&
        /^\d\d:\d\d$/.test(x.when) &&
        [x.date, x.memo, x.event, x.avoid, x.focusMeal].every(str),
    );
    ok(
      Array.isArray(x.table) &&
        x.table.every(
          (i) =>
            idx(i, dishes.length + 8) &&
            (x.s < 4 ? i < 8 : dishes[i - 8]?.store === x.s),
        ) &&
        Array.isArray(x.locks) &&
        x.locks.every((i) => x.table.includes(i)) &&
        Object.values(x.counts).every(
          (v) => Number.isInteger(v) && v >= 1 && v <= 99,
        ),
    );
  }
  for (const x of dishes)
    ok(
      (x.serves == null || num(x.serves)) &&
        (x.ingredients == null || str(x.ingredients)),
    );
  for (const x of data.meals || [])
    ok(
      (x.trip == null || str(x.trip)) &&
        Object.values(x.ratings || {}).every((v) =>
          ["", "还想吃", "一般", "不会再点"].includes(v),
        ),
    );
}

// Explicit, portable invitations contain only the fields previewed here.
function packet(value, title, extra = "") {
  show(
    `<h2>${title}</h2><p>仅包含下方内容。直接转发的副本不能撤回。需要可撤回的链接时，请在自己的约饭服务中创建临时房间。</p><textarea id=packetText readonly rows=7>${esc(JSON.stringify(value))}</textarea><button class=blue onclick="copyPacket(this)">复制给朋友</button>${extra}<details class=more><summary>如何跨设备使用</summary><p>朋友在 ENJOY 首页打开「朋友约饭」，粘贴内容即可。也可以在同一网络打开本机约饭服务，把内容粘贴进去生成限时链接。链接持有人均可查看，关闭房间后链接失效。</p></details>`,
  );
}
async function copyPacket(b) {
  try {
    await navigator.clipboard.writeText(packetText.value);
    b.textContent = "已复制";
  } catch {
    packetText.select();
    b.textContent = "请手动复制";
  }
}
function inviteTable() {
  const dishes = menu()
    .filter(eligible)
    .map((i) => ({
      id: i,
      name: food[i][0],
      raw: food[i][1],
      price: food[i][2],
    }));
  const token = crypto.randomUUID(),
    value = {
      kind: "ENJOY-vote",
      token,
      shop: shops[s][0],
      unit: currency(),
      dishes,
    };
  sessionStorage.setItem(
    "enjoyInvite",
    JSON.stringify({ s, value, votes: [] }),
  );
  packet(
    value,
    "邀请朋友选菜",
    '<button onclick="groupHub()">收集回复</button>',
  );
}
function sharePast(i) {
  const x = logs[i];
  show(
    `<h2>允许朋友复用什么？</h2><p>分享店名、币种、所选菜名和份数。不会带上照片、地址、忌口或手记。</p><form id=friendFields>${x.table.map((j) => `<label><input type=checkbox checked name=pick value="${j}">${esc(pastDish(x, j)[0])}</label>`).join("")}<label><input type=checkbox name=likes>附上这些菜里我想再点的</label><label><input type=checkbox name=flavours>附上我主动填写的喜欢口味</label><button class=blue>预览分享</button></form>`,
  );
  friendFields.onsubmit = (e) => {
    e.preventDefault();
    const v = new FormData(e.target),
      ids = v.getAll("pick").map(Number);
    if (!ids.length) return alert("请至少选一道菜");
    packet(
      {
        kind: "ENJOY-meal",
        shop: shops[x.s][0],
        unit: currency(x.s),
        flavours: v.has("flavours") ? prefs().likes || [] : [],
        dishes: ids.map((j) => ({
          name: pastDish(x, j)[0],
          raw: pastDish(x, j)[1],
          qty: x.counts?.[j] || 1,
          again: v.has("likes") && !!x.liked?.includes(j),
        })),
      },
      "分享这一桌",
    );
  };
}
function groupHub() {
  const room = JSON.parse(sessionStorage.getItem("enjoyInvite") || "null");
  show(
    `<h2>朋友约饭</h2><button class="blue startGroup" onclick="groupStores()">选店发起约饭</button><label class=joinGroup>加入约饭<textarea id=incoming rows=3 placeholder="粘贴邀请、回复或分享的菜单"></textarea></label><button id=readPacket>打开</button><output id=packetError></output>${room ? `<h3>${esc(room.value.shop)}</h3><button id=reInvite>查看邀请</button> <button onclick="mergeGroup()">查看 ${room.votes.length} 份回复</button> <button onclick="sessionStorage.removeItem('enjoyInvite');groupHub()">清除本机回复</button>` : ""}${room?"<small>本机仅保留最近一场邀请。可在房间管理页撤回链接。</small>":""}`,
  );
  if (room) reInvite.onclick = () => packet(room.value, "本次邀请");
  readPacket.onclick = () => {
    try {
      receivePacket(JSON.parse(incoming.value));
    } catch {
      if (document.getElementById("packetError"))
        packetError.value = "内容无效或与本次邀请不匹配，请重新复制。";
    }
  };
}
function receivePacket(v) {
  const check = (ok) => {
      if (!ok) throw Error("invalid");
    },
    str = (t) => typeof t === "string" && t.length <= 500;
  if (v.kind === "ENJOY-replies" || v.kind === "ENJOY-reply") {
    const room = JSON.parse(sessionStorage.getItem("enjoyInvite") || "null");
    check(room && v.token === room.value.token);
    if (v.kind === "ENJOY-replies") room.votes = [];
    const rows = v.kind === "ENJOY-replies" ? v.rows : [v];
    for (const row of rows) {
      check(
        str(row.alias) &&
          row.alias.trim() &&
          Array.isArray(row.yes) &&
          Array.isArray(row.no) &&
          [...row.yes, ...row.no].every((i) =>
            room.value.dishes.some((x) => x.id === i),
          ) &&
          !row.yes.some((i) => row.no.includes(i)),
      );
      room.votes = room.votes.filter((x) => x.alias !== row.alias);
      room.votes.push({
        alias: row.alias,
        yes: [...new Set(row.yes)],
        no: [...new Set(row.no)],
      });
    }
    sessionStorage.setItem("enjoyInvite", JSON.stringify(room));
    mergeGroup();
    return;
  }
  check(
    str(v.shop) &&
      currencies.includes(v.unit) &&
      Array.isArray(v.dishes) &&
      v.dishes.length > 0 &&
      v.dishes.length <= 600 &&
      v.dishes.every((x) => str(x.name) && str(x.raw)),
  );
  if (v.kind === "ENJOY-vote") {
    check(
      str(v.token) &&
        v.dishes.every(
          (x) =>
            Number.isInteger(x.id) &&
            (x.price == null || Number.isFinite(x.price)),
        ),
    );
    show(
      `<h2>${esc(v.shop)} · 一起选菜</h2><form id=friendVote><label>本次称呼<input required maxlength=32 name=alias placeholder="同名回复会更新"></label>${v.dishes.map((x) => `<label>${esc(x.name)} · ${x.price == null ? "价格待核" : v.unit + " " + x.price}<select name="vote${x.id}"><option value="">都可以</option><option value=yes>想吃</option><option value=no>不吃</option></select></label>`).join("")}<button class=blue>生成回复</button></form>`,
    );
    friendVote.onsubmit = (e) => {
      e.preventDefault();
      const f = new FormData(e.target),
        select = (t) =>
          v.dishes.filter((x) => f.get("vote" + x.id) === t).map((x) => x.id);
      packet(
        {
          kind: "ENJOY-reply",
          token: v.token,
          alias: f.get("alias").trim(),
          yes: select("yes"),
          no: select("no"),
        },
        "发回给发起人",
      );
    };
    return;
  }
  check(
    v.kind === "ENJOY-meal" &&
      Array.isArray(v.flavours) &&
      v.flavours.every(str) &&
      v.dishes.every(
        (x) => Number.isInteger(x.qty) && x.qty > 0 && x.qty <= 99,
      ),
  );
  show(
    `<h2>${esc(v.shop)}</h2><p>${esc(v.flavours.join(" · "))}</p>${v.dishes.map((x) => `<p>${esc(x.name)} × ${x.qty} ${x.again ? "· 朋友想再点" : ""}</p>`).join("")}<label>核对分店<select id=targetBranch>${shops.map((x, j) => (currency(j) === v.unit ? `<option value="${j}" ${x[0] === v.shop ? "selected" : ""}>${esc(x[0] + " · " + x[1])}</option>` : "")).join("")}<option value=new selected>作为待核对的新门店</option></select></label><button class=blue id=useFriend>复制为草稿</button><small>相同原菜名才会尝试匹配，未匹配的菜仅在新门店中按未知价格录入。请核实分店、价格和配料。</small>`,
  );
  useFriend.onclick = () => {
    let store = targetBranch.value;
    if (store === "new")
      mutateCatalog((c) => {
        store =
          c.places.push({
            name: v.shop,
            address: "分店待补",
            city: "城市待补",
            currency: v.unit,
          }) + 3;
        for (const x of v.dishes)
          c.dishes.push({
            store,
            raw: x.raw,
            cn: x.name,
            price: null,
            group: groupFor(x.raw),
            source: "朋友分享，待核对",
          });
      });
    openShop(+store);
    const ids = [],
      amounts = {};
    for (const x of v.dishes) {
      const matches = menu().filter((i) => eligible(i) && food[i][1] === x.raw);
      if (matches.length === 1) {
        ids.push(matches[0]);
        amounts[matches[0]] = x.qty;
      }
    }
    if (!ids.length) return toast("没有可确认的匹配，请核对分店、时段和忌口");
    change([...new Set([...locks, ...ids])], [...new Set([...locks, ...ids])]);
    counts = { ...counts, ...amounts };
    meal();
    toast("已匹配 " + ids.length + " / " + v.dishes.length + " 道，请核对");
  };
}
function mergeGroup() {
  const room = JSON.parse(sessionStorage.getItem("enjoyInvite") || "null");
  if (!room) return;
  const votes = room.votes,
    blocked = new Set(votes.flatMap((v) => v.no));
  const candidates = room.value.dishes.filter(
    (x) => !blocked.has(x.id) && food[x.id]?.[1] === x.raw && eligible(x.id),
  );
  const wanted = (i) => votes.filter((v) => v.yes.includes(i)).length;
  const ids = candidates
    .filter((x) => wanted(x.id))
    .sort((a, b) => wanted(b.id) - wanted(a.id))
    .map((x) => x.id);
  const missing = votes.filter(
    (v) => v.yes.length && !ids.some((i) => v.yes.includes(i)),
  );
  show(
    `<h2>${esc(room.value.shop)} · ${votes.length} 人回复</h2><p>任一人选「不吃」就跳过这道菜。请另向店员核实配料及交叉接触。</p>${ids.map((i) => `<p>${esc(food[i][0])} · ${wanted(i)} 人想吃${wanted(i) === votes.length ? " · 全员想吃" : ""}</p>`).join("") || "<p>没有共同可选的意向菜。</p>"}<p>跳过 ${blocked.size} 道有人不吃的菜。</p>${missing.length ? `<p>还没照顾到 ${esc(missing.map((v) => v.alias).join("、"))} 的意向，请一起商量。</p>` : ""}<button id=applyVotes class=blue ${ids.length ? "" : "disabled"}>采用共同选择</button> <button onclick="groupHub()">继续收集</button>`,
  );
  applyVotes.onclick = () => {
    openShop(room.s);
    if (locks.some((i) => blocked.has(i)))
      return alert("锁定菜与同伴选择冲突，请解锁后再合并。");
    drafts[s].blocked = [
      ...new Set([...(drafts[s].blocked || []), ...blocked]),
    ];
    undo = [];
    const next = [...new Set([...locks, ...ids])];
    change(next, next.slice());
    undo = [];
    meal();
    toast("已采用共同选择，请核对人数和预算");
  };
}

async function importMenus(input) {
  const file = input.files[0];
  if (!file) return;
  input.value = "";
  try {
    const rows = JSON.parse(await file.text());
    if (!Array.isArray(rows) || !rows.length) throw Error();
    const validDate = (t) =>
      /^\d{4}-\d\d-\d\d$/.test(t) && new Date(t).toISOString().startsWith(t);
    const str = (t) => typeof t === "string" && t.trim().length > 0;
    const batch = rows.map((x) => {
      if (
        ![x.name, x.city, x.address, x.source, x.evidence, x.owner].every(
          str,
        ) ||
        !currencies.includes(x.currency) ||
        !validDate(x.checked) ||
        !["商家授权", "个人自用"].includes(x.rights) ||
        !Array.isArray(x.dishes) ||
        !x.dishes.length
      )
        throw Error();
      const place = {
        name: x.name.trim(),
        city: x.city,
        address: x.address.trim(),
        currency: x.currency,
        ambience: String(x.ambience || ""),
        booking: String(x.booking || ""),
        official: /^https:\/\//i.test(x.official) ? String(x.official) : "",
      };
      const dishes = x.dishes.map((v) => {
        if (
          !str(v.raw) ||
          !["主菜", "主食", "蔬菜", "汤品", "饮品", "甜品"].includes(v.group) ||
          !(v.price == null || (Number.isFinite(v.price) && v.price >= 0)) ||
          !(v.serves == null || (Number.isFinite(v.serves) && v.serves > 0)) ||
          (v.until && !validDate(v.until))
        )
          throw Error();
        if (
          v.photo &&
          (typeof v.photo !== "string" ||
            x.rights !== "商家授权" ||
            !str(v.photoCredit) ||
            !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(
              v.photo,
            ))
        )
          throw Error();
        return {
          photo: v.photo || "",
          photoCredit: v.photo ? String(v.photoCredit) : "",
          raw: v.raw.trim(),
          cn: String(v.cn || ""),
          price: v.price ?? null,
          group: v.group,
          serves: v.serves || null,
          portion: String(v.portion || ""),
          ingredients: String(v.ingredients || ""),
          description: String(v.description || ""),
          period: String(v.period || ""),
          until: v.until || "",
          source: x.source,
          evidence: x.evidence,
          rights: x.rights,
          owner: x.owner,
          checked: x.checked,
          updated: new Date().toISOString(),
        };
      });
      return { place, dishes };
    });
    for (const { dishes } of batch)
      for (const row of dishes)
        if (row.photo) {
          const img = new Image();
          img.src = row.photo;
          await img.decode();
          if (!img.naturalWidth) throw Error();
        }
    show(
      `<h2>核对门店与来源</h2><p>仅保存到本机。授权状态由提供者填写，请自行核对。相同分店、菜名和时段已有记录时默认跳过。</p>${batch.map(({ place, dishes }) => `<article class=proposal><b>${esc(place.name)} · ${esc(place.address)}</b><p>${dishes.length} 道 · ${place.currency} · ${esc(dishes[0].source)} · ${esc(dishes[0].rights)}</p><small>${esc(dishes[0].evidence)}</small></article>`).join("")}<label><input type=checkbox id=enrichMenu>将商家授权的图片和价格补入同名官网菜品，保留个人校正</label><button class=blue id=confirmMenus>确认有权保存并导入</button><output></output>`,
    );
    confirmMenus.onclick = () => {
      let added = 0;
      try {
        mutateCatalog((c) => {
          for (const { place, dishes } of batch) {
            let j = c.places.findIndex(
              (x) =>
                x.name === place.name &&
                x.address === place.address &&
                x.city === place.city,
            );
            if (j < 0) j = c.places.push(place) - 1;
            if (c.places[j].currency !== place.currency) throw Error();
            for (const x of dishes) {
              const matches = c.dishes.filter(
                (y) =>
                  y.store === j + 4 &&
                  y.raw === x.raw &&
                  (y.period || "") === x.period,
              );
              if (!matches.length) {
                c.dishes.push({ ...x, store: j + 4 });
                added++;
                continue;
              }
              const y = matches[0];
              if (
                !enrichMenu.checked ||
                matches.length !== 1 ||
                !y.sgOriginal ||
                x.rights !== "商家授权"
              )
                continue;
              let changed = false;
              if (x.photo && !y.photo) {
                y.photo = x.photo;
                y.photoCredit = x.photoCredit;
                changed = true;
              }
              if (
                x.price != null &&
                !y.priceNote &&
                !y.modified &&
                (!y.portion || y.portion === x.portion)
              ) {
                y.price = x.price;
                y.priceNote = "商家提供 " + x.checked;
                changed = true;
              }
              if (changed) {
                y.evidence = x.evidence;
                y.owner = x.owner;
                y.rights = x.rights;
                y.updated = x.updated;
                added++;
              }
            }
          }
        });
        home();
        toast("已新增或补充 " + added + " 道菜");
      } catch {
        d.querySelector("output").value = "未导入，请检查分店币种和本机空间。";
      }
    };
  } catch {
    alert(
      "菜单文件不完整。请按 ENJOY 商家菜单模板核对来源、权利、分店、日期和菜品字段。",
    );
  }
}
function planPreview(ids) {
  const pictures = ids
    .filter((i) => i < 8 || imageFor(dishInfo(i)))
    .slice(0, 3);
  return pictures.length
    ? `<div class=planPhotos>${pictures.map((i) => `<img src="${i < 8 ? i + ".jpg" : esc(imageFor(dishInfo(i)))}" alt="${esc(food[i][0])}">`).join("")}</div><small>${personal(s) ? "菜图仅供参考，来源见菜品详情" : "示例菜图"}</small>`
    : "";
}
function parseAdjustment(text) {
  const v = text.trim(),
    match = table.filter((i) =>
      [food[i][0], food[i][1]].some(
        (t) => t && v.toLowerCase().includes(t.toLowerCase()),
      ),
    );
  if (/保留|不换|锁定/.test(v)) {
    if (!match.length) {
      d.querySelector("#adjustHint").value =
        "请写完整菜名，或先在这一桌锁定想保留的菜。";
      return;
    }
    change(table, [...new Set([...locks, ...match])]);
  }
  const k = /省|便宜|预算/.test(v)
    ? 1
    : /甜品|甜点/.test(v)
      ? 5
      : /少|不太饿/.test(v)
        ? 3
        : /多尝|丰富/.test(v)
          ? 4
          : /加一道|再加/.test(v)
            ? 6
            : /换|新鲜/.test(v)
              ? 2
              : 0;
  if (!k && !match.length && !/均衡|重新搭/.test(v)) {
    d.querySelector("#adjustHint").value =
      "可以说「再便宜一点」「少点一些」「保留完整菜名，其他换一换」。";
    return;
  }
  comparePlans(k);
}

const neaURL =
  "https://data.gov.sg/datasets/d_bda4baa634dd1cc7a6c7cad5f19e2d68/view";
const sgBrands = [
  [
    "The Coconut Club",
    "椰浆饭",
    "https://www.thecoconutclub.sg/beach-road",
    [
      ["Beach Road", "269 Beach Road 199546"],
      [
        "Siglap",
        "97 Frankel Avenue 458222",
        "https://www.thecoconutclub.sg/siglap",
      ],
      [
        "New Bahru",
        "46 Kim Yam Road #01-14 239351",
        "https://www.thecoconutclub.sg/new-bahru",
      ],
    ],
  ],
  [
    "National Kitchen by Violet Oon",
    "娘惹菜 国家美术馆",
    "https://violetoon.com/national-kitchen-by-violet-oon-national-gallery-singapore/",
    [["National Gallery", "1 St Andrew’s Road #02-01 178957"]],
  ],
  [
    "JUMBO Seafood",
    "珍宝海鲜 辣椒螃蟹",
    "https://www.jumboseafood.com.sg/en/menus",
    [
      ["Riverside Point", "30 Merchant Road #01-01/02 058282"],
      ["The Riverwalk", "20 Upper Circular Road #B1-48 058416"],
      ["Dempsey Hill", "11 Dempsey Road #01-16 249673"],
      ["ION Orchard", "2 Orchard Turn #04-09/10 238801"],
      ["Jewel Changi Airport", "78 Airport Boulevard #03-202/203/204 819666"],
    ],
  ],
  [
    "Song Fa Bak Kut Teh",
    "松发肉骨茶 松發",
    "https://songfa.com.sg/pages/menu",
    [
      ["Chinatown Point", "133 New Bridge Road #01-04 059413"],
      ["111 Somerset", "111 Somerset Road #01-20 238164"],
      ["VivoCity", "1 HarbourFront Walk #B2-13/14 098585"],
      ["JEM", "50 Jurong Gateway Road #B1-09 608549"],
      ["Jewel Changi Airport", "78 Airport Boulevard #B2-278/279/280 819666"],
      ["Suntec City", "3 Temasek Boulevard #B1-132 038983"],
      ["Bukit Panjang Plaza", "1 Jelebu Road #03-09A 677743"],
    ],
  ],
  [
    "Din Tai Fung",
    "鼎泰丰 鼎泰豐 小笼包",
    "https://www.dintaifung.com.sg/menu/",
    [
      ["Paragon", "290 Orchard Road #B1-03 238859"],
      ["Chinatown Point", "133 New Bridge Road #02-01/02 059413"],
      ["Marina Bay Sands", "2 Bayfront Avenue #B1-01 018972"],
      ["Marina Bay Link Mall", "8A Marina Boulevard #B2-05 018984"],
      ["ION Orchard", "2 Orchard Turn #B4-03 238801"],
      ["Jewel Changi Airport", "80 Airport Boulevard #03-214 819666"],
      ["Raffles City", "252 North Bridge Road #B1-08 179103"],
      ["Great World", "1 Kim Seng Promenade #01-138 237994"],
      ["NEX", "23 Serangoon Central #01-10 556083"],
    ],
  ],
];
const sgRestaurants = sgBrands.flatMap(([brand, alias, url, branches]) =>
  branches.map(([branch, address, official = url]) => ({
    name: brand + " · " + branch,
    alias,
    address: address + ", Singapore",
    official,
    city: "新加坡",
    currency: "SGD",
  })),
);
const sgAliases = {
  牛车水: "chinatown",
  麦士威: "maxwell",
  麦克斯韦: "maxwell",
  乌节: "orchard",
  滨海湾: "marina bay",
  樟宜: "changi",
  老机场: "old airport",
  小印度: "tekka",
  竹脚: "tekka",
  牛顿: "newton",
  中峇鲁: "tiong bahru",
  克拉码头: "riverside point",
  国家美术馆: "national gallery",
  圣淘沙: "sentosa",
  黄金坊: "golden mile",
  武吉士: "bugis",
  红山: "redhill",
  大巴窑: "toa payoh",
  宏茂桥: "ang mo kio",
};
const inSG = (x) =>
  !!x && x.lat > 1.15 && x.lat < 1.49 && x.lon > 103.59 && x.lon < 104.1;
const singaporeDay = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Singapore" });
function sgMatches(x, term) {
  const hay = [
    x.name,
    x.address,
    x.alias,
    ...(sgSource(x)?.rows || []).map((row) => row.cn + " " + row.raw),
    x.name.includes("Maxwell") ? "Chinatown" : "",
  ]
    .join(" ")
    .toLowerCase();
  let q = term
    .toLowerCase()
    .replace(/新加坡|singapore|餐厅|熟食中心|美食/g, "")
    .trim();
  for (const [zh, en] of Object.entries(sgAliases))
    q = q.replaceAll(zh, en + " ");
  return q.split(/\s+/).every((t) => hay.includes(t));
}
function openCentre(index, day) {
  const x = sgCentres[index],
    intervals = x.closures.filter(([, end]) => end >= day);
  show(
    `<h2>${esc(x.name)}</h2><p>${esc(x.address)}</p>${mapAction(x)}<h3>清洁与工程安排</h3>${intervals.map(([a, b, t]) => `<p>${day >= a ? "所选日期受影响 · " : ""}${t} ${a} 至 ${b}</p>`).join("") || "<p>暂无已确认的安排</p>"}<label>摊位名或编号<input id=stallName placeholder="例如 #01-12"></label><button class=blue id=sgSave>进入摊位</button><output></output>`,
  );
  sgSave.onclick = () => {
    const name = stallName.value.trim();
    if (!name) {
      d.querySelector("output").value = "请填写摊位名或编号";
      return;
    }
    const place = {
      name,
      address: x.name + " · " + x.address,
      city: "新加坡",
      currency: "SGD",
      lat: x.lat,
      lon: x.lon,
    };
    let id;
    try {
      mutateCatalog((c) => {
        id = c.places.findIndex(
          (y) => y.name === name && y.address === place.address,
        );
        if (id < 0) id = c.places.push(place) - 1;
      });
      openShop(id + 4);
    } catch {
      d.querySelector("output").value = "未能保存，请检查本机空间";
    }
  };
}
const sgEndpoint =
  "https://data.gov.sg/api/action/datastore_search?resource_id=d_bda4baa634dd1cc7a6c7cad5f19e2d68&limit=500";
let sgFetched = "";
function loadCentres(payload) {
  const result = payload?.result;
  if (
    !payload.success ||
    !Array.isArray(result?.records) ||
    result.records.length !== Number(result.total)
  )
    throw Error("incomplete");
  const parse = (v) => {
    const m = String(v)
      .trim()
      .match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (!m) return "";
    const iso =
      m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0");
    return new Date(iso).toISOString().startsWith(iso) ? iso : "";
  };
  const rows = result.records
    .filter((x) => String(x.status).startsWith("Existing"))
    .map((x) => {
      const item = {
        name: x.name,
        address: x.address_myenv,
        lat: Number(x.latitude_hc),
        lon: Number(x.longitude_hc),
        closures: [],
      };
      if (
        !inSG(item) ||
        typeof item.name !== "string" ||
        typeof item.address !== "string"
      )
        throw Error("invalid");
      for (const k of [
        "q1_cleaning",
        "q2_cleaning",
        "q3_cleaning",
        "q4_cleaning",
        "other_works_",
      ]) {
        const a = parse(x[k + "startdate"]),
          b = parse(x[k + "enddate"]);
        if (a && b && a <= b)
          item.closures.push([a, b, k.startsWith("other") ? "工程" : "清洁"]);
      }
      item.closures.sort();
      return item;
    });
  if (!rows.length || new Set(rows.map((x) => x.name)).size !== rows.length)
    throw Error("empty");
  sgCentres.splice(0, sgCentres.length, ...rows);
}
async function refreshCentres(button) {
  const out = button.nextElementSibling;
  button.disabled = true;
  out.value = "正在读取新加坡国家环境局数据…";
  try {
    const payload = window.webkit?.messageHandlers?.device
      ? JSON.parse(
          await webkit.messageHandlers.device.postMessage({
            action: "singapore",
          }),
        )
      : await (
          await fetch(sgEndpoint, {
            cache: "no-store",
            credentials: "omit",
            referrerPolicy: "no-referrer",
            signal: AbortSignal.timeout(18000),
          })
        ).json();
    if (!button.isConnected) return;
    loadCentres(payload);
    sgFetched = singaporeDay();
    renderFeed(false);
  } catch {
    out.value = "未能更新，继续使用已有目录。";
  } finally {
    button.disabled = false;
  }
}

function matchPrices(text, ids) {
  const normal = (t) =>
    t
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]/gu, "");
  const names = new Map(),
    found = new Map();
  for (const i of ids)
    for (const t of food[i].slice(0, 2)) {
      const key = normal(t);
      if (!key) continue;
      if (!names.has(key)) names.set(key, new Set());
      names.get(key).add(i);
    }
  for (const line of text.split(/\n/)) {
    const m = line
      .trim()
      .match(
        /^(.+?)(?:\s+(?:SGD\s*)?|(?:SGD\s*)?S?\$)\s*(\d{1,4}(?:\.\d{1,2})?)\s*(?:\+\+)?$/i,
      );
    if (!m) continue;
    const options = names.get(normal(m[1]));
    if (options?.size !== 1) continue;
    const [i] = options;
    if (reference(dishInfo(i))?.row.sizes) continue;
    found.set(i, found.has(i) ? null : Number(m[2]));
  }
  return [...found].filter(([, price]) => price !== null);
}
function wirePriceScan(form, ids) {
  const file = form.querySelector("[name=priceImage]"),
    text = form.querySelector("textarea"),
    out = form.querySelector(".scanResult"),
    apply = form.querySelector("[data-match]");
  file.onchange = async () => {
    if (!file.files.length) return;
    out.value = "正在本机识别…";
    apply.disabled = true;
    try {
      const blocks = await api("read", file.files[0]);
      text.value = readLines(blocks);
      out.value =
        "先对照原菜单修正文字，再匹配单价。" +
        (blocks.some((x) => x.confidence < 0.7)
          ? "有模糊文字，请重点核对。"
          : "");
    } catch {
      out.value = "识别失败，可以直接粘贴菜名和价格。";
    } finally {
      apply.disabled = false;
      file.value = "";
    }
  };
  apply.onclick = () => {
    const pairs = matchPrices(text.value, ids);
    for (const [i, price] of pairs) {
      const field = form.elements["p" + ids.indexOf(i)];
      field.value = price;
      field.closest("label").classList.add("matchedPrice");
    }
    out.value = `预填 ${pairs.length} 道。重名、多个规格和无法对应的行已跳过。请核对下方标记的价格，再保存。`;
  };
}
