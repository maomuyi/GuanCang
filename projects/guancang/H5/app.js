"use strict";
const $ = (s) => document.querySelector(s),
  app = $("#app"),
  modal = $("#sheet"),
  last = (a) => a[a.length - 1],
  sum = (a) => a.reduce((x, y) => x + y, 0),
  esc = (x) =>
    String(x).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
const num = (x, n = 2) =>
    Number(x).toLocaleString("en-US", {
      minimumFractionDigits: n,
      maximumFractionDigits: n,
    }),
  sg = (x) => (x < -0.00499 ? "−" : x > 0.00499 ? "+" : ""),
  money = (x) => "$" + num(x),
  cash = (x) => sg(x) + money(Math.abs(x)),
  pct = (x) => sg(x) + num(Math.abs(x)) + "%",
  pp = (x) => sg(x) + num(Math.abs(x)) + " 个百分点",
  yuan = (x) => "¥" + num(x, 0),
  day = (i) => D.dates[i],
  iso = (i) => day(i).replaceAll(".", "-"),
  colors = ["var(--green)", "var(--blue)", "#af79dc", "#e7ad56"],
  cats = ["股票", "加密资产", "黄金", "现金"],
  palette = ["#40bf78", "#63b8ef", "#ffc15b", "#b399eb", "#a9b2bb"],
  names = ["磐石阶梯", "标普 500", "中证 500"],
  targets = [50, 20, 15, 15],
  titles = ["今日", "持仓", "策略"];
const presets = [
    [5.1, 60000, 4, 3, 36],
    [5.1, 60000, 2, 3, 36],
    [5.1, 60000, 4, 2, 45],
  ],
  planNames = ["磐石阶梯", "小额分档", "两档预留"];
let P = {
  theme: "系统",
  start: 0,
  motion: true,
  targets: true,
  limit: 5,
  rules: presets[0],
  exit: "",
  notes: [],
  pending: [],
  alerts: false,
  mask: false,
};
try {
  Object.assign(P, JSON.parse(localStorage.getItem("gc.v1") || "{}"));
} catch {}
const save = () => {
  try {
    localStorage.setItem("gc.v1", JSON.stringify(P));
  } catch {
    alert("浏览器未能保存，请导出备份。");
  }
};
let S = {
    tab: P.start,
    metric: 0,
    contributionDays: 7,
    mode: 1,
    days: 5,
    ref: 1,
    hold: 1,
    date: 729,
    cat: 0,
    instruments: 0,
    closed: 0,
    account: 0,
    history: 0,
    historyDays: 90,
    months: 60,
    end: 120,
    risk: 0,
    focus: 0,
    section: 0,
    horizon: 12,
    fee: 5,
    daily: 365,
    loss: 0,
    asset: 0,
    quote: 0,
    k: 0,
    book: 0,
    filter: "全部",
    search: "",
    year: "2026",
    paper: 0,
    inscription: "",
    mark: -1,
    showAmount: false,
    zoom: 1,
    pan: 0,
    custom: 0,
    action: 0,
  },
  scrolls = [0, 0, 0],
  stack = [],
  charts = {},
  picks = {},
  openKeys = new Set(),
  draft,
  sim,
  editing,
  poster,
  zoomSource,
  toastTimer;
const paths = {
  today: "M3 3v17h18M5 14l5-5 4 4 6-6M15 7h5v5",
  hold: "M10 3a9 9 0 1 0 11 11H10ZM14 2v8h8a9 9 0 0 0-8-8Z",
  strategy: "M2 8l10-5 10 5-10 5ZM2 12l10 5 10-5M2 16l10 5 10-5",
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7v.2",
  settings:
    "M10 2h4l1 3 2 1 3-1 2 4-2 2v2l2 2-2 4-3-1-2 1-1 3h-4l-1-3-2-1-3 1-2-4 2-2v-2L2 9l2-4 3 1 2-1ZM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  plus: "M12 3v18M3 12h18",
  book: "M12 5Q7 2 2 5v15q5-3 10 0 5-3 10 0V5q-5-3-10 0v15",
  ledger: "M3 4h16v8M3 4v16h18v-9h-5l-2 4h-4l-2-4H3M7 7h8",
  medal: "M12 2l3 2 4 1 1 4 2 3-2 3-1 4-4 1-3 2-3-2-4-1-1-4-2-3 2-3 1-4 4-1Z",
  rules:
    "M3 6h6m4 0h8M3 12h11m4 0h3M3 18h3m4 0h11M9 4h4v4H9ZM14 10h4v4h-4ZM6 16h4v4H6Z",
  note: "M5 2h14v19H5ZM8 7h8M8 11h8M8 15h5",
  write: "M19 12v9H3V5h9M11 15l-2 .5.5-3L20 2l2 2Z",
  bell: "M4 17h16l-2-4V9a6 6 0 0 0-12 0v4ZM10 20q2 3 4 0",
  zoom: "M14 3h7v7M21 3l-7 7M3 14v7h7M3 21l7-7",
  back: "M15 4l-8 8 8 8",
  sun: "M12 3v2M12 19v2M3 12h2M19 12h2M7 7 5 5M17 17l2 2M17 7l2-2M5 19l2-2M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
};
const icon = (k, w = 22) =>
  '<svg aria-hidden="true" width="' +
  w +
  '" height="' +
  w +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  paths[k] +
  '"/></svg>';
const btn = (a, t, c = "", label = "") =>
    '<button type="button" class="' +
    c +
    '" data-do="' +
    a +
    '" ' +
    (label ? 'aria-label="' + esc(label) + '"' : "") +
    ">" +
    t +
    "</button>",
  card = (x) => '<section class="card">' + x + "</section>",
  title = (x) => "<h2>" + x + "</h2>",
  sm = (x) => "<small>" + x + "</small>",
  row = (a, b) =>
    '<div class="row"><span>' + a + "</span><span>" + b + "</span></div>",
  link = (a, t, b = "") =>
    btn(a, "<span>" + t + "</span><span>" + b + "</span>", "row arrow"),
  between = (a, b) => '<div class="between">' + a + b + "</div>",
  tag = (x) =>
    '<span class="tag ' + (x < 0 ? "neg" : "") + '">' + pct(x) + "</span>",
  tone = (x, f = cash) =>
    '<b class="' + (x < 0 ? "neg" : "pos") + '">' + f(x) + "</b>",
  dot = (c) => '<i class="dot" style="--c:' + c + '"></i>',
  grid = (a, className = "") =>
    '<div class="grid' + (className ? " " + className : "") + '">' +
    a.map(([k, v]) => "<div>" + sm(k) + "<b>" + v + "</b></div>").join("") +
    "</div>",
  fold = (id, t, x) =>
    '<details data-key="' +
    id +
    '" ' +
    (openKeys.has(id) ? "open" : "") +
    "><summary>" +
    t +
    "</summary>" +
    x +
    "</details>",
  seg = (k, a, t = false, vals = a.map((_, i) => i)) =>
    '<div class="' +
    (t ? "tabs" : "seg") +
    '">' +
    a
      .map((v, i) =>
        btn("set:" + k + ":" + vals[i], v, S[k] === vals[i] ? "on" : ""),
      )
      .join("") +
    "</div>",
  select = (k, a, v = S[k], label = k) =>
    '<select aria-label="' +
    label +
    '" data-set="' +
    k +
    '">' +
    a
      .map(
        ([id, t]) =>
          '<option value="' +
          esc(id) +
          '" ' +
          (String(id) === String(v) ? "selected" : "") +
          ">" +
          esc(t) +
          "</option>",
      )
      .join("") +
    "</select>",
  actions = (a) =>
    '<div class="actions">' +
    a
      .map(([k, t, p]) =>
        btn("open:" + p, '<span class="round">' + icon(k) + "</span>" + t),
      )
      .join("") +
    "</div>",
  slider = (k, v, min, max, step = 1) =>
    '<input aria-label="' +
    k +
    '" type="range" data-set="' +
    k +
    '" value="' +
    v +
    '" min="' +
    min +
    '" max="' +
    max +
    '" step="' +
    step +
    '">',
  dateInput = (k, i, min = 0, max = 729) =>
    '<input type="date" aria-label="日期" data-date="' +
    k +
    '" value="' +
    iso(i) +
    '" min="' +
    iso(min) +
    '" max="' +
    iso(max) +
    '">',
  check = (k, t, v) =>
    "<label>" +
    t +
    '<input type="checkbox" data-set="' +
    k +
    '" ' +
    (v ? "checked" : "") +
    "></label>",
  field = (k, t, v, type = "text", extra = "") =>
    "<label>" +
    t +
    '<input name="' +
    k +
    '" type="' +
    type +
    '" value="' +
    esc(v) +
    '" ' +
    extra +
    " required></label>",
  table = (heads, rows) =>
    "<table><thead><tr>" +
    heads.map((x) => "<th>" + x + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows
      .map(
        (r) => "<tr>" + r.map((x) => "<td>" + x + "</td>").join("") + "</tr>",
      )
      .join("") +
    "</tbody></table>";
function toast(t) {
  const el = $("#toast");
  (modal.open ? modal : document.body).append(el);
  el.textContent = t;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.textContent = ""), 2300);
}
function rel(a) {
  return a.map((x) => (x / a[0] - 1) * 100);
}
function slice(a, n) {
  return rel(a.slice(-n - 1));
}
function line(a, w, h) {
  let lo = Math.min(...a),
    r = Math.max(...a) - lo || 1;
  return a
    .map(
      (v, i) =>
        (i ? "L" : "M") +
        ((i * w) / (a.length - 1)).toFixed(2) +
        " " +
        (h - ((v - lo) * h) / r).toFixed(2),
    )
    .join("");
}
// Match the rounded joins of the native chart without overshooting local extrema.
function curvePath(a, X, Y) {
  let y = a.map(Y),
    slope = y.map((v, i) => {
      let l = v - y[i - 1],
        r = y[i + 1] - v;
      return i === 0
        ? r
        : i === y.length - 1
          ? l
          : l * r > 0
            ? (2 * l * r) / (l + r)
            : 0;
    });
  let d = "M" + X(0) + " " + y[0];
  for (let i = 1; i < a.length; i++) {
    let x = X(i - 1),
      w = (X(i) - x) / 3;
    d +=
      "C" +
      [
        x + w,
        y[i - 1] + slope[i - 1] / 3,
        X(i) - w,
        y[i] - slope[i] / 3,
        X(i),
        y[i],
      ]
        .map((v) => v.toFixed(2))
        .join(" ");
  }
  return d;
}
function spark(a, c) {
  return (
    '<svg viewBox="0 0 80 34" width="100%"><path transform="translate(1 2)" d="' +
    line(a, 78, 30) +
    '" fill="none" stroke="' +
    c +
    '" stroke-width="1.7"/></svg>'
  );
}
function episodes(a) {
  let p = 0,
    b = 0,
    l = [],
    dd = a.map((v, i) => {
      if (v < a[b]) b = i;
      let x = (v / a[p] - 1) * 100;
      if (x >= 0 || i === a.length - 1) {
        if (b > p)
          l.push({ p, b, e: x >= 0 ? i : null, d: (a[b] / a[p] - 1) * 100 });
        p = b = i;
      }
      return Math.min(x, 0);
    });
  return { dd, list: l.sort((a, b) => a.d - b.d), max: Math.min(...dd) };
}
function chart(id, lines, dates, labels, opt = {}) {
  const c = opt.colors || colors,
    n = dates.length - 1,
    h = opt.h || 155,
    w = 282,
    fmt = opt.fmt || pct,
    i = Math.min(n, picks[id] ?? n),
    sel = picks[id] != null;
  charts[id] = { lines, dates, labels, opt };
  let all = lines.flat(),
    min = Math.min(...all),
    max = Math.max(...all),
    pad = (max - min || 1) * 0.11;
  if (opt.candle) {
    min = Math.min(min, opt.prior ?? min) - max * 0.005;
    max = Math.max(max, opt.prior ?? max) * 1.005;
  }
  min -= pad;
  max += pad;
  if (opt.stacked) {
    min = 0;
    max = 100;
  }
  const X = (j) => 6 + (j * w) / Math.max(n, 1),
    Y = (v) => 6 + (h * (max - v)) / (max - min),
    point = (j, v, col) =>
      '<circle cx="' +
      X(j) +
      '" cy="' +
      Y(v) +
      '" r="7" fill="' +
      col +
      '" opacity=".15"/><circle cx="' +
      X(j) +
      '" cy="' +
      Y(v) +
      '" r="3.5" fill="' +
      col +
      '" stroke="var(--paper)"/>';
  let svg = [max, (max + min) / 2, min]
    .map(
      (v) =>
        '<path d="M6 ' +
        Y(v) +
        'h282" stroke="var(--line)" stroke-dasharray="2 4"/><text x="296" y="' +
        (Y(v) + 4) +
        '">' +
        num(v, Math.abs(v) > 999 ? 0 : 2) +
        "</text>",
    )
    .join("");
  if (opt.span) {
    let e = opt.span;
    svg +=
      '<rect x="' +
      X(e.p) +
      '" width="' +
      (X(e.e ?? n) - X(e.p)) +
      '" height="' +
      h +
      '" fill="' +
      c[S.focus] +
      '" opacity=".09"/>';
  }
  if (min < 0 && max > 0)
    svg +=
      '<path d="M6 ' +
      Y(0) +
      'h282" stroke="var(--mut)" opacity=".5" stroke-dasharray="4 5"/>';
  // Only the cursor and readout change while scrubbing. Keep long SVG paths mounted.
  const cursor = (j) =>
    '<path d="M' +
    X(j) +
    " 0v" +
    (h + 8) +
    '" stroke="var(--mut)"/>' +
    (opt.stacked
      ? ""
      : lines.map((a, k) => point(j, a[j], c[k % c.length])).join(""));
  const labelAt = (j) => {
    if (!opt.candle) return dates[j];
    const close = lines[0][j],
      open = lines[0][j - 1] ?? opt.prior ?? close * 0.998,
      wick = close * 0.00448;
    return (
      dates[j] +
      "　开 " +
      num(open) +
      "　高 " +
      num(Math.max(open, close) + wick) +
      "　低 " +
      num(Math.min(open, close) - wick) +
      "　收 " +
      num(close)
    );
  };
  Object.assign(charts[id], { cursor, labelAt, fmt });
  lines.forEach((a, k) => {
    let col = c[k % c.length],
      j = sel ? i : (opt.markers?.[k] ?? n);
    if (opt.stacked) {
      const upper = a.map((_, i) => sum(lines.slice(0, k).map((l) => l[i]))),
        lower = upper.map((v, i) => v + a[i]);
      const path = upper
        .map((v, i) => [X(i), Y(100 - v)])
        .concat(lower.map((v, i) => [X(i), Y(100 - v)]).reverse());
      svg +=
        '<polygon points="' +
        path.join(" ") +
        '" fill="' +
        col +
        '" opacity=".88"/>';
      return;
    }
    if (opt.candle)
      svg += a
        .map((v, b) => {
          let o = a[b - 1] ?? opt.prior ?? v * 0.998;
          return (
            '<path d="M' +
            X(b) +
            " " +
            Y(Math.max(v, o) + v * 0.00448) +
            "V" +
            Y(Math.min(v, o) - v * 0.00448) +
            '" stroke="' +
            (v >= o ? c[0] : "var(--red)") +
            '"/><path d="M' +
            X(b) +
            " " +
            Y(o) +
            "V" +
            Y(v) +
            '" stroke-width="' +
            Math.max(1, 190 / n) +
            '" stroke="' +
            (v >= o ? c[0] : "var(--red)") +
            '"/>'
          );
        })
        .join("");
    else
      svg +=
        '<path d="' +
        curvePath(a, X, Y) +
        '" stroke="' +
        col +
        '" stroke-width="' +
        (k ? 1.65 : 2.25) +
        '" stroke-linejoin="round" fill="none" ' +
        (opt.dash && k ? 'stroke-dasharray="5 4"' : "") +
        "/>";
    if (!sel) svg += '<g class="endMark">' + point(j, a[j], col) + "</g>";
    if (opt.span && k === S.focus)
      for (const t of [opt.span.p, opt.span.e ?? n]) svg += point(t, a[t], col);
  });
  svg += '<g class="cursor">' + (sel ? cursor(i) : "") + "</g>";
  const legend = labels
    .map((l, k) => {
      let txt =
        dot(c[k % c.length]) +
        l +
        "<b>" +
        fmt(lines[k][sel ? i : (opt.markers?.[k] ?? n)]) +
        "</b>";
      return opt.focus
        ? btn("set:focus:" + k, (S.focus === k ? "✓ " : "") + txt)
        : '<div style="color:' + c[k % c.length] + '">' + txt + "</div>";
    })
    .join("");
  return (
    '<div data-plot="' +
    id +
    '"><div class="legend">' +
    legend +
    '</div><div class="chart" data-chart="' +
    id +
    '" tabindex="0" role="slider" aria-label="按日期查值" aria-valuemin="0" aria-valuemax="' +
    n +
    '" aria-valuenow="' +
    i +
    '" aria-valuetext="' +
    esc(dates[i] + " " + lines.map((a, k) => labels[k] + fmt(a[i])).join(" ")) +
    '"><svg viewBox="0 0 352 ' +
    (h + 14) +
    '">' +
    svg +
    "</svg>" +
    (sel ? '<div class="tip">' + labelAt(i) + "</div>" : "") +
    '</div><div class="axis">' +
    dates[0] +
    "<span>" +
    dates[n] +
    "</span>" +
    (id === "zoom" ? "" : btn("zoom:" + id, icon("zoom", 18), "", "全屏图表")) +
    "</div></div>"
  );
}
function probe(id, start) {
  let i = picks[id] ?? 729 - start;
  return (
    between("按日查值", dateInput("pick-" + id, start + i, start)) +
    (picks[id] != null ? btn("clear:" + id, "回到最新", "pos") : "")
  );
}
function lotInfo(l, i = 729) {
  let v = l.values[i],
    inc = sum(
      D.ledger
        .filter(
          (x) => x.kind === "分红" && x.name === l.name && x.date <= day(i),
        )
        .map((x) => x.amount),
    );
  return (
    sm(l.account + " · " + day(l.start) + " 建仓 · USD") +
    row("买入成本", money(l.cost)) +
    row("浮动盈亏", cash(v - l.cost)) +
    row("累计分红", cash(inc)) +
    row("含分红回报", pct(((v + inc - l.cost) / l.cost) * 100))
  );
}
const live = D.lots.filter((l) => !l.net),
  change = (l) => l.values[729] - l.values[728],
  rate = (l) => (change(l) / l.values[728]) * 100;
function hero(t, v, sub) {
  return (
    '<div class="hero"><div class="mut">' +
    t +
    '</div><div class="money">' +
    v +
    '</div><div class="hero-sub">' +
    sub +
    "</div></div>"
  );
}
function holdingContribution(model,n) {
  const e=model.dates.length-1, s=e-n, from=model.dates[s], to=model.dates[e];
  if(!from||!to||![7,30,360].includes(n))return {from,to,rows:[],total:null};
  const entries=new Map(), names=new Set(model.lots.map(l=>l.name));
  const add=(name,delta)=>entries.set(name,(entries.get(name)||0)+delta);
  for(const l of model.lots){
    if(!Number.isFinite(l.values[e])||!Number.isFinite(l.values[s]))return {from,to,rows:[],total:null};
    add(l.name,l.values[e]-l.values[s]);
  }
  for(const line of model.ledger){
    if(line.date<=from||line.date>to||!Number.isFinite(line.amount))continue;
    if(!["买入","卖出","分红","费用"].includes(line.kind))continue;
    const target=line.kind==="费用"?
      [...names].find(x=>line.name===x+" 平仓费")||"账户费用":line.name;
    add(target,(line.kind==="买入"||line.kind==="费用"?-1:1)*line.amount);
  }
  const rows=[...entries].filter(([,a])=>Math.abs(a)>=0.005)
    .map(([name,a])=>({name,amount:Math.round(a*100)/100}))
    .sort((a,b)=>Math.abs(b.amount)-Math.abs(a.amount));
  return {from,to,rows,total:Math.round([...entries.values()].reduce((a,b)=>a+b,0)*100)/100};
}
function contributionRows(rows) {
  const peak=Math.max(0,...rows.map(x=>Math.abs(x.amount)));
  return rows.map(x=>{
    const width=peak?Math.abs(x.amount)/peak*50:0;
    return '<div class="row"><span style="width:34%">'+esc(x.name)+'</span>'+
      '<div class="track fill" aria-hidden="true"><i style="left:'+
      (x.amount<0?50-width:50)+'%;width:'+width+'%;background:'+
      (x.amount<0?"var(--red)":"var(--green)")+'"></i></div>'+tone(x.amount)+'</div>';
  }).join("");
}
function holdingContributionCard() {
  const n=S.contributionDays, box=holdingContribution(D,n);
  return card(between(title("盈亏贡献"),select("contributionDays",[[7,"7 日"],[30,"30 日"],[360,"360 日"]]))+
    (box.rows.length?sm(box.from+" 至 "+box.to+" · 买卖回款、分红和费用已计入")+
       row("区间合计",tone(box.total))+contributionRows(box.rows):
       sm("所选区间暂无可核对的盈亏贡献。")));
}
const homeAssetLabels = ["标普500", "BTC", "黄金", "A股", "港美股", "期货", "其他"];
function homeAssetClass(l) {
  const symbol=String(l.symbol??"").toUpperCase().replace(/\s+/g,"");
  const name=String(l.name??"").normalize("NFKC").replace(/\s+/g,"");
  const type=String(l.assetGroup??"");
  const market=String(l.market??"").toUpperCase();
  if(type==="期货" || /期货/.test(name) || /^(?:IC|IF|IH|IM|AG|AU)\d{4}$/.test(symbol))
    return "期货";
  if(/^(?:SPX|SP500|SPY|SPYB|VOO|IVV|SPLG|SPYM|CSPX|VUAA|513500)(?:[.:-](?:US|HK|SH|USD|USDT))?$/.test(symbol) ||
     /标普500|S&P500/i.test(name)) return "标普500";
  if(/^(?:BTC|XBT)(?:[/_:-]?(?:USD|USDT|USDC))?$/.test(symbol) || /比特币|^BTC(?:现货|$)/i.test(name))
    return "BTC";
  if(/^(?:PAXG|XAUT|XAU|XAU[/_-]?USD|GLD|GLDM|IAU|518880)(?:[.:-](?:US|USD|USDT|SH))?$/.test(symbol) ||
     /^(?:现货)?黄金(?:ETF|基金|现货|积存|$)/.test(name)) return "黄金";
  if(/^(?:KR|KOSPI|KOSDAQ|KRX|XKRX|JP|JPX|XTKS|SG|SGX|XSES)$/.test(market) || /\.(?:KS|KQ|T|SI)$/.test(symbol) || /海力士|韩股/.test(name)) return "其他";
  if(/中证|沪深|上证50|深证|创业板|科创50|A股/.test(name) ||
     /^(?:CSI500(?:-ENH)?|JK500|(?:SH|SZ|BJ)\d{6}|\d{6}\.(?:SH|SZ|BJ|SS)|(?:0[023]|[3568][01]|68|92)\d{4})$/.test(symbol) ||
     /^(?:CN|A股|SSE|SZSE|BSE|XSHG|XSHE|XBSE)$/.test(market)) return "A股";
  if(/^(?:HK|US|HKG|HKEX|XHKG|NYSE|NASDAQ|XNAS|XNYS|ARCA|BATS|AMEX)$/.test(market) ||
     /(?:\.(?:HK|US)|^(?:HK|US)[:/])/.test(symbol) || /纳斯达克|纳指|恒生|港股|美股|道琼斯/.test(name) ||
     (type==="证券" && /^(?:\d{4,5}|[A-Z]{1,6}(?:[.-][A-Z])?)$/.test(symbol) && !/^(?:USD|USDT|HKD|CNY)$/.test(symbol)))
    return "港美股";
  return "其他";
}
function summarizeHomeAssets(lots) {
  const groups=new Map(homeAssetLabels.map(name=>[name,[]]));
  for(const [index,l] of lots.entries()) {
    const now=l.values?.at(-1), previous=l.values?.at(-2);
    // Only an explicit zero is a zero position. An unavailable valuation is not zero.
    if(l.closed || now===0) continue;
    groups.get(homeAssetClass(l)).push({l,index,now,previous});
  }
  const total=(members,key)=>members.every(x=>Number.isFinite(x[key]))?
    members.reduce((s,x)=>s+x[key],0):NaN;
  return [...groups].filter(([,members])=>members.length>0).map(([name,members])=>{
    const value=total(members,"now"), previous=total(members,"previous"), delta=value-previous;
    members.sort((a,b)=>(Number.isFinite(b.now)?Math.abs(b.now):-1)-(Number.isFinite(a.now)?Math.abs(a.now):-1));
    return {name,members,value,delta,rate:previous>0?delta/previous*100:NaN};
  });
}
function homeAssetRows(lots) {
  const valueText=x=>Number.isFinite(x)?money(x):"—";
  const rateText=x=>Number.isFinite(x)?pct(x):"—";
  const changeText=x=>Number.isFinite(x)?tone(x):'<span class="mut">—</span>';
  const open=k=>openKeys.has(k)?" open":"";
  const groups=summarizeHomeAssets(lots);
  if(!groups.length)return sm("暂无可展示的持仓");
  return groups.map(g=>{
    const key="home-group-"+homeAssetLabels.indexOf(g.name);
    return '<details class="home-group" data-key="'+key+'"'+open(key)+'><summary class="assets">'+
      '<span><b>'+esc(g.name)+'</b></span><span>'+valueText(g.value)+sm(rateText(g.rate))+
      '</span>'+changeText(g.delta)+'</summary><div class="home-group-lots">'+
      g.members.map(({l,index,now,previous})=>{
        const itemKey=key+"-asset-"+index, delta=now-previous;
        return '<details class="home-group-lot" data-key="'+itemKey+'"'+open(itemKey)+'><summary class="assets">'+
          '<span>'+esc(l.name)+'</span><span>'+valueText(now)+sm(rateText(previous>0?delta/previous*100:NaN))+
          (Number.isFinite(l.mark)?sm("单价 "+num(l.mark)+" "+esc(l.markCurrency)):"")+
          '</span>'+changeText(delta)+'</summary>'+lotInfo(l)+'</details>';
      }).join("")+'</div></details>';
  }).join("");
}
function today() {
  let q = D.quotes,
    metric = ["涨跌幅", "涨跌额"][S.metric];
  return (
    hero("今日投资盈亏 · USD", cash(D.today), tag(D.rate) + "<span>" + D.headline + "</span>") +
    card(
      '<div class="assets head"><b>我的资产</b><span>估值 / 日涨跌</span><span>今日价差</span></div>' +
        homeAssetRows(live) +
        "<hr>" +
        row("同期标普 500", pct(q[1].change)) +
        fold(
          "flow",
          "净值与出入金",
          row("期初净值", money(D.equity[728])) +
            row("期末净值", money(last(D.equity))) +
            row("外部净流入", cash(D.flow)) +
            row("投资盈亏", cash(D.today)),
        ),
    ) +
    card(
      between(title("市场行情"), btn("cycle", "⇆　" + metric, "pos")) +
        q
          .map((x, i) =>
            btn(
              "market:" + i,
              '<span class="coin" style="background:' +
                ["#ff9500", "#168fe7", "#ac835b", "#ff4b50"][i] +
                '">' +
                ["₿", icon("today", 18), "◆", "⠿"][i] +
                "</span><span><b>" +
                x.name +
                "</b>" +
                sm(
                  ["近 24 小时", "纽约 16:00", "纽约 17:00", "上海 15:00"][i],
                ) +
                "</span>" +
                spark(
                  D.sessions[i],
                  x.change < 0 ? "var(--red)" : "var(--green)",
                ) +
                '<span class="right"><b>' +
                num(x.price) +
                "</b><br>" +
                (S.metric
                  ? '<span class="tag ' +
                    (x.change < 0 ? "neg" : "") +
                    '">' +
                    (S.metric === 1
                      ? sg(x.change) +
                        num(Math.abs(x.price - x.price / (1 + x.change / 100)))
                      : x.symbol) +
                    "</span>"
                  : tag(x.change)) +
                "</span>",
              "market arrow",
            ),
          )
          .join(""),
    ) +
    card(title("盈亏贡献") + contributionRows(D.contrib)) +
    rangeChart()
  );
}
function rangeChart() {
  let n = S.days,
    m = S.mode,
    r = S.ref,
    a = slice(
      D.history[0].map((x) => 100 + x),
      n,
    ),
    b = slice(D.market[r], n),
    i = picks.range ?? n;
  return (
    '<section class="block">' +
    between(
      title(m ? "区间对比" : "今日分时"),
      sm(
        m === 1
          ? [0, 2].includes(r)
            ? "美元价格回报"
            : "美元总回报"
          : m === 3
            ? D.quotes[r].session
            : "USD",
      ),
    ) +
    (m === 1 || m === 2 ? row("区间投资盈亏", cash(D.profit[729 - n])) : "") +
    seg("mode", ["分时", "收益率", "净值", "标的 K 线"]) +
    (m
      ? '<div class="tools">' +
        select(
          "days",
          [1, 3, 5, 10, 30, 60, 360, 365, 729].map((x) => [
            x,
            x === 729 ? "建仓以来" : x === 365 ? "1 年" : x + " 日",
          ]),
        ) +
        (m !== 2
          ? select(
              "ref",
              D.quotes.map((q, j) => [j, (m === 1 ? "对比 " : "") + q.name]),
            )
          : "") +
        "</div>" +
        chart(
          "range",
          m === 1
            ? [a, b]
            : [m === 2 ? D.equity.slice(-n - 1) : D.market[r].slice(-n - 1)],
          D.dates.slice(-n - 1),
          m === 1
            ? ["组合", D.quotes[r].name]
            : [m === 2 ? "组合净值" : D.quotes[r].name],
          {
            fmt: m === 1 ? pct : m === 2 ? money : num2,
            candle: m === 3,
            prior: D.market[r][728 - n],
          },
        ) +
        (m === 1 ? row(day(729 - n + i), pp(a[i] - b[i])) : "") +
        probe("range", 729 - n)
      : chart(
          "intra",
          [D.intraday],
          D.intraday.map(
            (_, j) =>
              String(Math.floor(j / 4)).padStart(2, "0") +
              ":" +
              String((j % 4) * 15).padStart(2, "0"),
          ),
          ["投资盈亏"],
          { fmt: cash },
        )) +
    "</section>"
  );
}
const num2 = (x) => num(x);
function allocation() {
  let i = S.date,
    first = Math.min(730 - S.historyDays, i),
    active = D.lots.filter((l) => l.values[i]),
    labels = S.instruments ? [...active.map((l) => l.name), "现金"] : cats,
    weights = S.instruments
      ? [...active.map((l) => l.values[i]), D.cash[i]].map(
          (v) => (v / D.equity[i]) * 100,
        )
      : D.weights[i],
    k = Math.min(S.cat, weights.length - 1),
    target = P.targets && !S.instruments,
    offset = 0;
  let ring = weights
    .map((v, j) => {
      let circle =
        '<circle data-do="set:cat:' +
        j +
        '" cx="100" cy="100" r="79" fill="none" pathLength="100" transform="rotate(-90 100 100)" stroke="' +
        palette[j] +
        '" stroke-width="' +
        (j === k ? 33 : 25) +
        '" stroke-dasharray="' +
        Math.max(0.01, v - 1) +
        " " +
        (101 - v) +
        '" stroke-dashoffset="' +
        (-offset - 0.5) +
        '"/>';
      offset += v;
      return circle;
    })
    .join("");
  let gap = weights[k] - targets[k],
    largest = weights.reduce(
      (a, v, j) =>
        Math.abs(v - targets[j]) > Math.abs(weights[a] - targets[a]) ? j : a,
      0,
    );
  return card(
    between(title(i === 729 ? "当前配置" : "历史配置"), dateInput("date", i)) +
      seg("instruments", ["资产类别", "具体标的"]) +
      '<div class="between"><div class="ring"><svg viewBox="0 0 200 200">' +
      ring +
      '</svg><div class="center">' +
      sm(labels[k]) +
      "<b>" +
      num(weights[k]) +
      '%</b></div></div><div class="fill">' +
      labels
        .map((x, j) =>
          btn(
            "set:cat:" + j,
            "<span>" +
              dot(palette[j]) +
              x +
              "</span><span><b>" +
              num(weights[j]) +
              "%</b>" +
              (target ? sm("目标 " + targets[j] + "%") : "") +
              "</span>",
            "row",
          ),
        )
        .join("") +
      "</div></div>" +
      slider("date", i, first, 729) +
      between(
        sm(day(first)),
        i === 729 ? sm("最新") : btn("set:date:729", "回到最新", "pos"),
      ) +
      "<hr>" +
      grid([
        [labels[k] + "市值", money((weights[k] * D.equity[i]) / 100)],
        target
          ? [labels[k] + "目标", num(targets[k]) + "%"]
          : ["资产净值", money(D.equity[i])],
      ]) +
      (target
        ? sm(
            Math.abs(gap) < 0.005
              ? "与目标一致"
              : (gap > 0 ? "高于" : "低于") +
                  "目标 " +
                  num(Math.abs(gap)) +
                  " 个百分点",
          ) +
          (largest !== k &&
          Math.abs(weights[largest] - targets[largest]) >= P.limit
            ? '<p style="margin-top:12px">' +
              cats[largest] +
              "偏离最大，" +
              (weights[largest] > targets[largest] ? "高于" : "低于") +
              "目标 " +
              num(Math.abs(weights[largest] - targets[largest])) +
              " 个百分点</p>"
            : "")
        : ""),
  );
}
function fillInfo(f) {
  let l = D.lots.find((x) => x.name === f.name);
  return (
    row(
      (f.sale ? "平仓" : "建仓") + "　" + f.name,
      num(f.sale ? f.weight : 0, 1) +
        "% → " +
        num(f.sale ? 0 : f.weight, 1) +
        "%",
    ) +
    sm(day(f.day)) +
    row("成交单价", money(f.price)) +
    row("成交数量", num(f.units, 4).replace(/\.?0+$/, "")) +
    (f.sale ? row("平仓净盈亏", cash(l.net)) : "")
  );
}
function positions() {
  let groups = S.account ? [...new Set(live.map((l) => l.account))] : [""];
  return card(
    seg("closed", [
      "当前持有 · " + live.length,
      "已平仓 · " + (D.lots.length - live.length),
    ]) +
      (S.closed
        ? D.lots
            .filter((l) => l.exit <= 729)
            .map((l) =>
              fold(
                "exit" + l.name,
                l.name +
                  sm(day(l.exit) + " 平仓") +
                  "<b>" +
                  cash(l.net) +
                  "</b>",
                row("成本", money(l.cost)) +
                  row("卖出回款", money(l.cost + l.net + l.fee)) +
                  row("平仓费（已扣）", money(l.fee)),
              ),
            )
            .join("")
        : seg("account", ["按资产", "按账户"]) +
          groups
            .map(
              (g) =>
                (g ? title(g) : "") +
                live
                  .filter((l) => !g || l.account === g)
                  .sort((a, b) => last(b.values) - last(a.values))
                  .map((l) =>
                    fold(
                      "lot" + l.name,
                      '<span class="fill">' +
                        l.name +
                        sm(money(last(l.values)) + " · " + l.account) +
                        '</span><span class="right">' +
                        num((last(l.values) / last(D.equity)) * 100) +
                        "%" +
                        sm(730 - l.start + " 天　" + pct(rate(l))) +
                        "</span>",
                      lotInfo(l),
                    ),
                  )
                  .join(""),
            )
            .join("") +
          row("现金", money(last(D.cash))) +
          row("资产净值", money(last(D.equity)))),
  );
}
function holdings() {
  let n = [91, 365, 338, 729][S.hold],
    lines = D.history.map((a) =>
      slice(
        a.map((x) => 100 + x),
        n,
      ),
    );
  return (
    hero(
      "累计净盈利 · 建仓以来 · USD",
      cash(D.gain),
      tag(last(D.history[0])) + "<span>时间加权回报</span>",
    ) +
    card(
      grid([
        ["当前资产", money(last(D.equity))],
        ["单位净值", (1 + last(D.history[0]) / 100).toFixed(4)],
        ["已建仓", "730 天"],
      ], "holding-summary") +
        fold(
          "profit",
          '<span class="fill">盈利明细</span>' +
            sm("现金收入 " + cash(D.breakdown[2].amount)),
          row("累计净投入", money(D.invested)) +
            row("成本覆盖", "5 / 5 笔") +
            sm(day(0) + " 至 " + day(729) + " · 含已平仓收益") +
            D.breakdown
              .map((b, i) =>
                fold(
                  "part" + i,
                  between(b.name, tone(b.amount)).replace(
                    'class="between"',
                    'class="between fill"',
                  ),
                  D.parts[i].map((e) => row(e.name, cash(e.amount))).join(""),
                ),
              )
              .join("") +
            sm("回报剔除出入金，未年化。"),
        ),
    ) +
    actions([
      ["ledger", "资产账本", "ledger"],
      ["plus", "记一笔", "add"],
      ["book", "投资年册", "year"],
      ["medal", "里程碑", "marks"],
    ]) +
    card(
      title("收益率走势") +
        chart("hold", lines, D.dates.slice(-n - 1), ["我的组合", "标普 500"], {
          h: 142,
        }) +
        seg("hold", ["近 3 月", "近一年", "今年以来", "全部"]) +
        probe("hold", 729 - n),
    ) +
    allocation() +
    card(
      title("最新调仓") +
        fillInfo(D.fills[0]) +
        fold("fills", "更早调仓", D.fills.slice(1).map(fillInfo).join("<hr>")),
    ) +
    card(link("open:history", "历史配置与目标偏离")) +
    positions() + holdingContributionCard()
  );
}
function historyView() {
  let n = S.historyDays,
    rows = D.weights.slice(-n),
    lines = cats.map((_, i) => rows.map((r) => r[i])),
    dates = D.dates.slice(-n);
  return card(
    seg("history", ["配置占比", "权重走势"]) +
      seg(
        "historyDays",
        ["30 日", "90 日", "1 年", "全部"],
        false,
        [30, 90, 365, 730],
      ) +
      chart("weights", lines, dates, cats, {
        colors: palette,
        fmt: (x) => num(x) + "%",
        stacked: !S.history,
      }) +
      table(
        ["资产", "当前", "目标", "偏离天数"],
        cats.map((x, i) => [
          dot(palette[i]) + x,
          num(last(lines[i])) + "%",
          P.targets ? targets[i] + "%" : "—",
          P.targets
            ? lines[i].filter((v) => Math.abs(v - targets[i]) >= P.limit)
                .length + " 天"
            : "—",
        ]),
      ) +
      check("targets", "目标配置", P.targets) +
      (P.targets
        ? row(
            "复核线",
            select(
              "limit",
              [
                [3, "3 个百分点"],
                [5, "5 个百分点"],
              ],
              P.limit,
            ),
          )
        : ""),
  );
}
function trial(n, end = 120, ladder = true) {
  let [sp, mid] = D.monthly,
    start = end - n,
    f = S.fee / 10000,
    core = ladder ? 70000 : 100000,
    u = core / (1 + f) / sp[start],
    fees = core - u * sp[start],
    balance = 100000 - core,
    shares = 0,
    peak = mid[start],
    levels = 0,
    a = [100000];
  for (let i = start + 1; i <= end; i++) {
    if (ladder) {
      peak = Math.max(peak, mid[i]);
      if (levels && mid[i] >= peak) {
        let v = shares * mid[i];
        balance += v * (1 - f);
        fees += v * f;
        shares = levels = 0;
      } else if (
        levels < 3 &&
        1 - mid[i] / peak + 1e-10 >= (levels + 1) * 0.1 &&
        balance >= 10000
      ) {
        balance -= 10000;
        let v = 10000 / (1 + f);
        fees += 10000 - v;
        shares += v / mid[i];
        levels++;
      }
    }
    a.push(u * sp[i] + shares * mid[i] + balance);
  }
  return { a, fees, balance, rate: last(a) / 1000 - 100 };
}
function stats(t) {
  let a = t.a,
    n = a.length - 1,
    r = a.slice(1).map((v, i) => v / a[i] - 1),
    avg = sum(r) / n,
    vol =
      n > 1 ? Math.sqrt((sum(r.map((x) => (x - avg) ** 2)) / (n - 1)) * 12) : 0,
    annual = ((last(a) / 1e5) ** (12 / n) - 1) * 100,
    dd = episodes(a),
    high = 0,
    peak = a[0];
  for (let x of a)
    if (x > peak) {
      high++;
      peak = x;
    }
  return {
    ...t,
    ...dd,
    annual,
    vol,
    high,
    sharpe: vol ? num((avg * 12) / vol) : "—",
    calmar: dd.max ? num(annual / -dd.max) : "—",
  };
}
function timeline(e, dates, col, current) {
  if (!e) return sm("区间内无回撤");
  let open = e.e == null,
    end = e.e ?? dates.length - 1;
  return (
    "<p>" +
    (open
      ? "期末仍低于前高 " +
        num(Math.abs(current)) +
        "% · 已过 " +
        (end - e.p) +
        " 天"
      : "下跌 " +
        (e.b - e.p) +
        " 天，修复 " +
        (end - e.b) +
        " 天，共 " +
        (end - e.p) +
        " 天") +
    '</p><div class="grid" style="text-align:center;margin:20px 0;background:linear-gradient(' +
    col +
    "," +
    col +
    ') center 7px/66% 1px no-repeat">' +
    [e.p, e.b, end]
      .map(
        (j, i) =>
          "<div>" +
          dot(col) +
          "<div>" +
          ["前高", "谷底", open ? "尚未收复" : "收复前高"][i] +
          "</div>" +
          sm(dates[j]) +
          (i === 1 ? pct(e.d) : "") +
          "</div>",
      )
      .join("") +
    "</div>"
  );
}
function daily() {
  let n = S.daily,
    dates = D.dates.slice(-n - 1),
    a = D.daily.map((x) =>
      slice(
        x.map((y) => 100 + y),
        n,
      ),
    ),
    stats = a.map((x) => episodes(x.map((v) => 100 + v))),
    z = stats[S.asset],
    e = z.list[0],
    active = z.list.find((x) => x.e == null),
    closed = z.list.slice(1).filter((x) => x.e != null),
    cs = ["var(--blue)", "#f79926", "#d4579d"];
  let worst = (j) => {
    let arr = a.map((l) =>
        l.slice(30).map((v, i) => 100 * ((100 + v) / (100 + l[i]) - 1)),
      ),
      g = arr[0].map((v, i) => v - arr[j][i]),
      v = Math.min(...g),
      i = g.indexOf(v);
    return row("对比" + names[j] + sm(dates[i] + " – " + dates[i + 30]), pp(v));
  };
  return (
    card(
      sm("独立日度回测 · 各投入 $100 · 分红再投 · 零费用") +
        seg("daily", ["30 日", "90 日", "1 年"], false, [30, 90, 365]) +
        seg("loss", ["累计回报", "回撤走势"]) +
        chart("daily", S.loss ? stats.map((x) => x.dd) : a, dates, names, {
          colors: cs,
          markers: S.loss ? stats.map((x) => x.list[0]?.b ?? 0) : null,
        }) +
        [1, 2]
          .map((j) =>
            row(
              "磐石相对" + names[j],
              pp(
                S.loss ? stats[0].max - stats[j].max : last(a[0]) - last(a[j]),
              ),
            ),
          )
          .join(""),
    ) +
    card(
      title("回撤与修复") +
        grid([
          ["标的", ""],
          ["最大回撤", ""],
          ["谷底至收复", ""],
        ]) +
        stats
          .map((x, j) =>
            btn(
              "set:asset:" + j,
              "<span>" +
                (S.asset === j ? "✓ " : dot(cs[j])) +
                names[j] +
                "</span><b>" +
                pct(x.max) +
                '</b><span class="right">' +
                (!x.list.length
                  ? "—"
                  : x.list[0].e == null
                    ? "未收复"
                    : x.list[0].e - x.list[0].b + " 天") +
                "</span>",
              "grid recovery",
            ),
          )
          .join("") +
        "<hr>" +
        title(names[S.asset] + " · 最大回撤") +
        timeline(e, dates, cs[S.asset], last(z.dd)) +
        (active && active !== e
          ? "<hr>" +
            title("当前回撤") +
            timeline(active, dates, cs[S.asset], last(z.dd))
          : "") +
        (closed.length
          ? fold(
              "other" + S.asset + n,
              "已收复的其他回撤（" + closed.length + "）",
              closed
                .sort((x, y) => y.p - x.p)
                .map((x) =>
                  fold(
                    "dip" + n + S.asset + "-" + x.p,
                    dates[x.b] + " 谷底　" + pct(x.d),
                    timeline(x, dates, cs[S.asset], 0),
                  ),
                )
                .join(""),
            )
          : ""),
    ) +
    (n > 30
      ? card(title("磐石相对收益最低的 30 天") + worst(1) + worst(2))
      : "") +
    sm("期间无出入金，未计滑点、换月成本和保证金占用。")
  );
}
const spans = [1, 3, 6, 12, 36, 60, 120],
  period = (n) => (n < 12 ? n + "月" : n / 12 + "年");
function studyTable(t, dates) {
  let tabs = seg("section", ["阶段业绩", "区间明细", "滚动持有"], true);
  if (!S.section)
    return (
      tabs +
      sm("累计收益 · 截至 " + day(729)) +
      table(
        ["区间", "磐石", "标普 500", "超额(百分点)"],
        spans.map((n) => {
          let a = trial(n).rate,
            b = trial(n, 120, false).rate;
          return [
            btn("period:" + n, "近" + period(n)),
            pct(a),
            pct(b),
            sg(a - b) + num(Math.abs(a - b)) + " ↗",
          ];
        }),
      ).replaceAll("<tr><td><button", '<tr class="period"><td><button') +
      "<hr>" +
      link("open:daily", "标普与中证 · 日度对照")
    );
  if (S.section === 1) {
    let pair = (k, f) => [k, ...t.map(f)],
      long = S.months >= 12;
    return (
      tabs +
      sm(dates[0] + " – " + last(dates)) +
      table(
        ["收益", "磐石", "标普 500"],
        [
          pair("累计收益", (x) => pct(x.rate)),
          ...(long ? [pair("年化收益", (x) => pct(x.annual))] : []),
          pair("创新高月数", (x) => x.high),
          ["风险", "", ""],
          pair(btn("riskJump", "最大回撤 ↗"), (x) => pct(x.max)),
          ...(long
            ? [
                pair("年化波动", (x) => num(x.vol * 100) + "%"),
                ["风险调整后收益", "", ""],
                pair("夏普比率", (x) => x.sharpe),
                pair("卡玛比率", (x) => x.calmar),
              ]
            : []),
          ["各投入 $100,000", "", ""],
          pair("期末金额", (x) => money(last(x.a))),
          pair("净盈利", (x) => cash(last(x.a) - 1e5)),
          pair("期末现金", (x) => money(x.balance)),
          pair("累计费用", (x) => money(x.fees)),
        ],
      )
    );
  }
  let n = S.horizon,
    windows = Array.from({ length: 121 - n }, (_, i) => [
      trial(n, n + i).rate,
      trial(n, n + i, false).rate,
    ]),
    down = windows.filter((x) => x[1] < 0),
    gap = windows.map((x) => x[0] - x[1]),
    idx = gap.indexOf(Math.min(...gap)),
    values = [0, 1].map((k) => windows.map((x) => x[k]).sort((a, b) => a - b)),
    win = (a) => a.filter((x) => x[0] > x[1]).length + " / " + a.length + " 次";
  return (
    tabs +
    seg(
      "horizon",
      ["持有 1 年", "持有 3 年", "持有 5 年"],
      false,
      [12, 36, 60],
    ) +
    sm("近十年逐月起算 · " + windows.length + " 个重叠区间") +
    table(
      ["持有结果", "磐石", "标普 500"],
      [
        [
          "盈利占比",
          ...values.map(
            (a) => num((a.filter((x) => x > 0).length / a.length) * 100) + "%",
          ),
        ],
        ["收益中位数", ...values.map((a) => pct(a[Math.floor(a.length / 2)]))],
        ["最低收益", ...values.map((a) => pct(a[0]))],
        ["最高收益", ...values.map((a) => pct(last(a)))],
      ],
    ) +
    "<hr>" +
    row("磐石跑赢标普", win(windows)) +
    (down.length ? row("标普下跌时跑赢", win(down)) : "") +
    link(
      "period:" + n + ":" + (idx + n),
      "相对收益最低" + sm(D.months[idx] + " 至 " + D.months[idx + n]),
      pp(gap[idx]),
    )
  );
}
function study() {
  let n = S.months,
    end = S.end,
    t = [true, false].map((l) => stats(trial(n, end, l))),
    dates = D.months.slice(end - n, end + 1),
    e = t[S.focus].list[0],
    a = t[0].rate - t[1].rate,
    b = t[0].max - t[1].max;
  let gap = (x, u, d) =>
    Math.abs(x) < 0.005
      ? "持平"
      : (x > 0 ? u : d) +
        " " +
        num(Math.abs(x)) +
        ' <small style="display:inline">个百分点</small>';
  return (
    '<div id="study">' +
    card(
      between(
        title("磐石与标普 500"),
        btn("open:method", icon("info", 16) + " 回测说明", "pos"),
      ) +
        (planName() !== planNames[0]
          ? sm("回测沿用原版规则，未套用当前配置。")
          : "") +
        '<div class="periods">' +
        spans
          .map((j) => btn("month:" + j, period(j), n === j ? "on" : ""))
          .join("") +
        '</div><div class="grid">' +
        [gap(a, "高", "低"), gap(b, "浅", "深")]
          .map((v, i) =>
            btn(
              "set:risk:" + i,
              sm(i ? "磐石最大回撤" : "磐石累计收益") +
                '<b style="font-size:19px">' +
                v +
                "</b>",
              S.risk === i ? "metric on" : "metric",
            ),
          )
          .join("") +
        "</div>" +
        chart(
          "study",
          t.map((x) => (S.risk ? x.dd : rel(x.a))),
          dates,
          ["磐石", "标普 500"],
          {
            dash: true,
            focus: !!S.risk,
            markers: S.risk ? t.map((x) => x.list[0]?.b ?? 0) : null,
            span: S.risk ? e : null,
          },
        ) +
        (S.risk
          ? e
            ? title(
                names[S.focus] +
                  " · " +
                  (e.e == null
                    ? "期末未收复"
                    : "谷底后 " + (e.e - e.b) + " 个月收复前高"),
              ) +
              grid([
                ["前高", dates[e.p].slice(0, 7)],
                ["谷底", dates[e.b].slice(0, 7)],
                [e.e == null ? "期末" : "收复", dates[e.e ?? n].slice(0, 7)],
              ])
            : sm("区间内无回撤")
          : "") +
        fold(
          "studydate",
          "查值与区间",
          row(
            "回测截止",
            select(
              "end",
              D.months
                .map((x, i) => [i, x])
                .slice(n)
                .reverse(),
            ),
          ) +
            row(
              "按月查值",
              select(
                "pick-study",
                dates.map((x, i) => [i, x]),
                picks.study ?? n,
              ),
            ) +
            btn("clear:study", "清除选点", "pos"),
        ),
    ) +
    card(studyTable(t, dates)) +
    "</div>"
  );
}
function planName(r = P.rules, exit = P.exit) {
  return exit
    ? "自定义阶梯"
    : planNames[presets.findIndex((p) => String(p) === String(r))] ||
        "自定义阶梯";
}
function signal(
  r = P.rules,
  s = {
    price: 4.92,
    budget: 1200000,
    held: 0,
    closed: true,
    btc: D.quotes[0].price,
  },
) {
  let [entry, btc, lots, tiers, reserve] = r,
    need = 11600 * reserve * lots,
    gap = Math.max(0, need - s.budget),
    cap = lots * tiers,
    near = s.btc <= btc,
    full = s.held >= cap,
    met = s.price <= entry,
    ready = !full && !s.held && met && s.closed && !gap;
  let decision = full
    ? "已到上限，暂停加仓"
    : s.held
      ? "第 " + (s.held / lots + 1) + " 档触发价待确认"
      : !met
        ? "今天不用动"
        : !s.closed
          ? "已到价，等收盘"
          : gap
            ? "已到价，本档跳过"
            : "可人工复核";
  let lead =
    !s.held &&
    !ready &&
    (near ||
      (s.closed &&
        Math.max(0, 1 - btc / s.btc) < Math.max(0, 1 - entry / s.price)));
  let btcState = near
    ? "复核 BTC 价格"
    : "还需下跌 " + num((1 - btc / s.btc) * 100) + "%";
  let ic = decision;
  if (!met && !full && !s.held && 1 - entry / s.price <= 0.05)
    decision = ic = "接近首档，继续等";
  if (lead)
    decision = near
      ? "复核 BTC 价格"
      : 1 - btc / s.btc <= 0.05
        ? "接近观察价"
        : "继续等价格";
  return {
    need,
    cap,
    gap,
    decision,
    btcState,
    ready,
    html:
      (lead
        ? '<div class="block">' +
          sm("BTC · 价格观察") +
          "<h1>" +
          decision +
          "</h1>" +
          (near ? "仅复核价格，仓位和预算仍需确认。" : btcState) +
          "</div>" +
          card(
            grid([
              ["当前价格", money(s.btc)],
              ["观察价", money(btc)],
            ]),
          )
        : "") +
      '<div class="block">' +
      sm("中证 500 · IC " + (s.held ? "加仓" : "首档") + " · " + planName(r)) +
      '<h1 style="margin:9px 0 12px;font-size:' +
      (lead ? 19 : 32) +
      'px">' +
      ic +
      '</h1><span class="tag">每档 ' +
      lots +
      " 手</span>　" +
      (full ? "已达仓位上限" : gap ? "预算还差 " + yuan(gap) : "预算已足") +
      "</div>" +
      card(
        (!s.held
          ? grid([
              ["参考值", num(s.price)],
              ["触发线", "≤ " + num(entry)],
              ["复核时点", s.closed ? "已收盘" : "待收盘"],
            ])
          : row("已有仓位", s.held + " / " + cap + " 手")) +
          (!full
            ? row("到账 / 预算", yuan(s.budget) + " / " + yuan(need)) +
              '<div class="track"><i style="width:' +
              Math.min(100, (s.budget / need) * 100) +
              '%"></i></div>'
            : "") +
          (s === sim
            ? ""
            : "<hr>" + link("open:sim", icon("sun", 19) + "　条件推演")),
      ) +
      card(
        (lead
          ? ""
          : row(
              "<b>BTC</b>" + sm(money(s.btc) + " · 观察 " + money(btc)),
              "<b>" + btcState + "</b>",
            )) +
          row("<b>标普 500</b>" + sm("长期底仓，不为阶梯筹资"), "定期投入") +
          row("<b>黄金</b>" + sm("防守仓 · 规则待定"), "—"),
      ),
  };
}
function weightDeltaBadge(n){
  if(!Number.isFinite(n))return "";
  const flat=Math.abs(n)<0.05, label=flat?"持平":(n>0?"上升 ":"下降 ")+num(Math.abs(n),1)+" 个百分点";
  const short=flat?"持平":(n>0?"↑":"↓")+num(Math.abs(n),1)+"pp";
  return '<span class="weight-delta'+(flat?"":" "+(n>0?"pos":"neg"))+'" aria-label="'+label+'" title="'+label+'">'+short+'</span>';
}
function executionModule(){
  const when=RockExecution.schedule(), b=1000000;
  const btc=VERIFIED_BTC_CLOSE;
  const age=Date.now()-Date.parse(btc.date+"T00:00:00Z")-86400000;
  const usable=btc.lastIsClosed&&age>=0&&age<2*86400000;
  const qualified=usable&&btc.price<=btc.line;
  const a=RockExecution.allocate(qualified?1:0,qualified?b:0,null);
  const positionsAfter=RockExecution.exposure(D,EXECUTION_REPLAY,{allocation:a,budget:qualified?b:0});
  const names=["BTC","标普 500","黄金","中证 500 · IC"], keys=["btc","sp","gold","ic"];
  const headline=!usable?"等待新一根已核验日线":qualified?"BTC 已达线，本期定投资金全买 BTC":"BTC 未达线 · 其余买入安排待核对";
  const ratio=btc.odds?.[when.days];
  const probability=usable&&ratio?.n>=30?num(ratio.hits/ratio.n*100,1)+"%":"—";
  const rows=keys.map((k,j)=>{
    const x=positionsAfter?.rows[k];
    const labels=qualified?(k==="btc"?"按当前信号计划 100%":"BTC 优先 · 按当前信号不买"):k==="btc"&&usable?"当前未达线":"待复核";
    const gap=k==="btc"?(btc.price<=btc.line?"":"距购入线还差 "+money(btc.price-btc.line)):
      k==="sp"?"默认承接余额，无价格线":"最新购入线待核对";
    return '<div class="execution-row"><div><strong>'+names[j]+'</strong>'+(gap?sm(gap):"")+
      (k==="btc"?sm("日收盘 "+money(btc.price)+" / 购入线 "+money(btc.line)):"")+'</div>'+
      '<div class="right"><strong class="'+(qualified&&k==="btc"?"pos":"mut")+'">'+labels+'</strong>'+
      sm("买入概率（历史估算）"+(k==="btc"?probability:"—"))+'</div>'+
      '<div class="execution-exposure" aria-label="'+names[j]+' 资金变化">'+
      [['当前持有',x?yuan(x.before):"—"],[k==="ic"?"预计占用资金":"预计买入",qualified&&x?yuan(x.buy):"—"],
       ["买入后占比",qualified&&x?num(x.share,1)+"%":"—",qualified&&x?weightDeltaBadge(x.delta):""]].map(([label,v,delta])=>'<span>'+sm(label)+'<b>'+v+(delta??"")+'</b></span>').join("")+
      '</div></div>';
  }).join("");
  return '<section class="block execution-top">'+
    sm("每月 15 日 · ¥100万")+
    '<h1 class="money execution-count">'+(when.days?"距离本次定投还有 <b>"+when.days+"</b> 天":"<b>今天</b>是定投复核日")+'</h1>'+
    '<p class="execution-lead">'+headline+'</p></section>'+
    card(
      rows+(qualified&&positionsAfter?row("模拟买入后总资产",yuan(positionsAfter.total))+sm("持仓金额为 Beta 示例；含现金及其他 "+num(positionsAfter.otherShare,1)+"%。IC 按资金占用，不计名义敞口。pp = 个百分点。"):sm("持仓金额为 Beta 示例。"))+
      fold("execution-detail","执行依据与概率说明",
        sm("Bitstamp BTC/USD · "+btc.date+" 已完成日线（UTC）。BTC 的最高日收盘为 "+money(btc.peak)+"（"+btc.peakDate+"），取其 40% 为购入线。当前回撤 "+num((1-btc.price/btc.peak)*100,2)+"%。如果定投日仍达线才执行上述安排，用最新已完成日线复核，不自动下单。")+
        sm("BTC 优先；若当时未触发，IC 按额度买整手，首档最多 4 手；黄金达线分余额 10%，标普承接其余。若 IC 到价且希望买满 4 手，再单独显示追加金额。")+
        sm("BTC 概率以距复核日同样长的历史日收盘变动估计，固定当前购入线，样本窗不重叠；未核验的标的不填概率。")
      ));
}
function strategy() {
  return (
    executionModule() +
    actions([
      ["rules", "执行规则", "rules"],
      ["note", "复盘手记", "notes"],
      ["write", "写手记", "write"],
      ["bell", "提醒", "alerts"],
    ]) +
    study()
  );
}
const pages = {
  settings: "设置",
  data: "行情与核对",
  market: "市场行情",
  history: "历史配置与目标偏离",
  ledger: "资产账本",
  add: "记一笔",
  year: "投资年册",
  marks: "投资里程碑",
  share: "分享长图",
  notes: "复盘手记",
  write: "写手记",
  alerts: "提醒",
  rules: "磐石执行规则",
  sim: "条件推演",
  method: "回测说明",
  daily: "标普与中证",
  backup: "备份与恢复",
  zoom: "图表详情",
};
const types = ["买入", "卖出", "入金", "出金", "分红", "费用"],
  todayISO = () => new Date().toLocaleDateString("sv-SE"),
  uid = () =>
    crypto.randomUUID?.() ||
    "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) =>
      (c === "x"
        ? (Math.random() * 16) | 0
        : (8 + Math.random() * 4) | 0
      ).toString(16),
    ),
  epoch = 978307200,
  submit = (t) => '<button class="primary">' + t + "</button>";
const defaultSim = () => ({
  price: 4.92,
  budget: 1200000,
  held: 0,
  closed: true,
  btc: D.quotes[0].price,
});
let previous = null,
  cover = false,
  shield = false;
function method() {
  let a = trial(S.months, S.end),
    b = trial(S.months, S.end, false);
  return (
    card(
      title("比较条件") +
        row("起始资金", "各 $100,000") +
        row("磐石", "标普 70% · 现金 30%") +
        row("基准", "标普 100%") +
        sm(
          "合成月度价格，期间无出入金，期末不强制卖出。未计分红、税、汇率、利息和滑点。",
        ),
    ) +
    card(
      title("交易费用") +
        row("单边费率", num(S.fee / 100) + "%") +
        slider("fee", S.fee, 0, 100) +
        sm(D.months[S.end - S.months] + " – " + D.months[S.end]) +
        row("磐石超额收益", pp(a.rate - b.rate)) +
        (S.fee !== 5 ? btn("set:fee:5", "恢复 0.05%", "pos") : ""),
    ) +
    card(
      title("阶梯规则") +
        row("中证 500 回撤", "10% / 20% / 30%") +
        row("每档投入", "初始本金的 10%") +
        sm("每月最多一档，预算不足跳过。收复前高后清空阶梯仓，重新计档。"),
    ) +
    card(
      title("风险") +
        row("持续上涨", "预留现金可能落后全仓标普") +
        row("持续下跌", "分档投入仍可能亏损") +
        sm(
          "月度样本可能遗漏月内跌幅，未计期货换月、保证金和强平风险。实际 IC 退出条件待定。",
        ) +
        fold(
          "metrics",
          "指标说明",
          "滚动区间重叠，历史盈利占比不代表未来概率。年化波动按月收益样本标准差乘 √12。夏普比率以零无风险利率计算，卡玛比率为年化收益除以最大回撤幅度。",
        ),
    )
  );
}
function ruleView() {
  let r = draft.r,
    [entry, btc, lots, tiers, reserve] = r,
    g = signal(r);
  return (
    '<form id="rules">' +
    seg("custom", ["推荐方案", "自定义"]) +
    (S.custom
      ? card(
          [
            "IC 首档参考值 ≤",
            "BTC 观察价 · USD",
            "每档手数",
            "档数",
            "预留比例 %",
          ]
            .map((x, i) =>
              field(
                "r" + i,
                x,
                r[i],
                "number",
                'min="' +
                  [0.01, 1, 1, 1, 1][i] +
                  '" max="' +
                  [100, 1e6, 12, 4, 100][i] +
                  '" step="' +
                  (i ? 1 : 0.01) +
                  '"',
              ),
            )
            .join("") +
            '<textarea name="exit" maxlength="160" placeholder="退出条件">' +
            esc(draft.exit) +
            "</textarea>",
        )
      : card(
          presets
            .map((p, i) =>
              btn(
                "preset:" + i,
                "<span>" +
                  planNames[i] +
                  sm(
                    p[2] +
                      " 手 × " +
                      p[3] +
                      " 档 · 每档 " +
                      yuan(11600 * p[2] * p[4]),
                  ) +
                  "</span>" +
                  (String(p) === String(r) && !draft.exit ? "✓" : ""),
                "row",
              ),
            )
            .join(""),
        )) +
    '<div id="rulePreview">' +
    rulePreview() +
    "</div>" +
    submit("保存") +
    "</form>"
  );
}
function rulePreview() {
  let r = draft.r,
    g = signal(r);
  return (
    card(
      sm("应用后") +
        title(g.decision) +
        row("每档预算", yuan(g.need)) +
        row("仓位上限", g.cap + " 手") +
        (g.cap > 12 ? '<p class="danger">总仓位不能超过 12 手</p>' : ""),
    ) +
    card(
      "标普 500 做长期底仓，不卖底仓补阶梯。" +
        row("进场", "IC ≤ " + num(r[0]) + "，资金到账后人工复核") +
        row("加仓", "每档 " + r[2] + " 手，预算不足跳过") +
        row("BTC", "到 " + money(r[1]) + " 复核资金和仓位") +
        row("退出", esc(draft.exit || "退出价和减仓比例待定，不自动交易")) +
        fold(
          "budget",
          "仓位与预算",
          row("账面现金", money(last(D.cash))) +
            row("每手预留", yuan(r[4] * 11600)) +
            sm("后续档位触发价待定。实际保证金、平仓和换月规则需另行核实。"),
        ),
    )
  );
}
function simulation() {
  let g = signal(P.rules, sim),
    r = P.rules;
  return (
    g.html +
    card(
      title("已有仓位") +
        seg(
          "simheld",
          Array.from({ length: r[3] + 1 }, (_, i) =>
            i ? i * r[2] + " 手" : "空仓",
          ),
          false,
          Array.from({ length: r[3] + 1 }, (_, i) => i * r[2]),
        ) +
        (!sim.held
          ? row("IC 参考值", num(sim.price)) +
            slider(
              "simprice",
              sim.price,
              Math.min(4, r[0]),
              Math.max(6, r[0] * 1.1),
              0.01,
            ) +
            check("simclosed", "已到复核时间", sim.closed)
          : "") +
        (sim.held < g.cap
          ? row("到账预算", yuan(sim.budget)) +
            slider("simbudget", sim.budget, 0, Math.max(2400000, g.need), 100) +
            btn("fund", "填入本档预算", "pos")
          : "") +
        row("BTC", money(sim.btc)) +
        slider(
          "simbtc",
          sim.btc,
          Math.min(40000, r[1]),
          Math.max(120000, r[1]),
        ) +
        between(
          btn("btc72", "按 $72,000 推演", "pos"),
          btn("btcLine", "到观察价", "pos"),
        ) +
        btn("resetSim", "还原条件", "primary") +
        sm("仅作条件推演，不修改执行规则。"),
    )
  );
}
function ledgerRows() {
  return (
    (S.book ? P.pending : D.ledger)
      .filter(
        (x) =>
          (S.filter === "全部" || x.kind === S.filter) &&
          (x.name + x.date).toLowerCase().includes(S.search.toLowerCase()),
      )
      .map((x) =>
        row(
          esc(x.name) + sm(esc(x.date) + " · " + x.kind),
          money(x.amount) +
            (S.book ? btn("removeTrade:" + x.id, "删除", "danger") : ""),
        ),
      )
      .join("") || sm("没有符合条件的流水")
  );
}
function ledger() {
  return (
    seg("book", ["组合流水", "待对账"]) +
    card(
      link("csv", "导入 CSV") +
        link("open:add", "手动记一笔") +
        fold(
          "template",
          "文件格式与模板",
          sm("日期、类型、标的、金额 · 美元正数") +
            btn("template", "下载模板", "pos"),
        ) +
        sm("新流水对账前不计入组合。"),
    ) +
    card(
      '<div class="tools"><input style="width:55%" id="search" placeholder="标的或日期" value="' +
        esc(S.search) +
        '">' +
        select(
          "filter",
          ["全部", ...types].map((x) => [x, x]),
        ) +
        '</div><div id="records">' +
        ledgerRows() +
        "</div>",
    )
  );
}
function yearData() {
  let ids = D.dates
      .map((d, i) => (d.startsWith(S.year) ? i : -1))
      .filter((i) => i >= 0),
    a = ids[0],
    b = last(ids),
    start = Math.max(0, a - 1),
    values = D.history[0].slice(start, b + 1).map((x) => 100 + x),
    curve = rel(values);
  return {
    a,
    b,
    curve,
    dates: D.dates.slice(start, b + 1),
    gain: D.profit[start] - D.profit[b],
    rate: last(curve),
    dd: episodes(values).max,
    div: sum(
      D.ledger
        .filter(
          (x) => x.kind === "分红" && x.date >= day(a) && x.date <= day(b),
        )
        .map((x) => x.amount),
    ),
    marks: D.marks.filter((x) => x.day >= a && x.day <= b),
  };
}
function annual() {
  const y = yearData(),
    year = S.year.slice(0, 4),
    months = [
      ...new Set(
        D.dates.filter((d) => d.startsWith(year)).map((d) => d.slice(0, 7)),
      ),
    ].reverse();
  return (
    '<div class="tools">' +
    select(
      "year",
      ["2026", "2025", "2024"].map((x) => [x, x + " 年"]),
      year,
    ) +
    select("year", [
      [year, "全年"],
      ...months.map((x) => [x, +x.slice(-2) + " 月"]),
    ]) +
    btn("open:marks", "里程碑", "pos") +
    "</div>" +
    check("showAmount", "显示金额", S.showAmount) +
    '<canvas id="poster" width="1080" height="1760" style="width:100%;border-radius:20px"></canvas>' +
    btn("poster:-1", "制作长图", "primary") +
    card(
      title("这段日子") +
        (y.marks.map(markRow).join("") || sm("平常的日子，也值得入册。")) +
        row("现金分红", money(y.div)),
    ) +
    card(
      title("逐月翻阅") +
        months
          .map((m) => link("readMonth:" + m, m.replace(".", " 年 ") + " 月"))
          .join(""),
    )
  );
}
function markRow(m) {
  return link(
    "poster:" + D.marks.indexOf(m),
    '<div class="between"><b class="seal">' +
      m.seal +
      '</b><div class="fill">' +
      sm(day(m.day)) +
      "<b>" +
      m.title +
      "</b>" +
      sm(m.line) +
      "</div></div>",
  );
}
function market() {
  const q = D.quotes[S.quote],
    daily = !!S.k,
    a = daily ? D.market[S.quote].slice(-30) : D.sessions[S.quote],
    j = picks.market ?? a.length - 1,
    v = a[j],
    prev = daily
      ? j
        ? a[j - 1]
        : D.market[S.quote][699]
      : q.price / (1 + q.change / 100),
    wick = v * 0.00448;
  const labels = daily
    ? D.dates.slice(-30)
    : a.map((_, i) =>
        i === 0
          ? "开盘"
          : i === a.length - 1
            ? "收盘"
            : "时段 " + Math.round((i * 100) / (a.length - 1)) + "%",
      );
  return card(
    title(q.name) +
      sm(q.cutoff) +
      '<div class="money">' +
      num(v) +
      "</div>" +
      row("较前收 " + num(prev), tag((v / prev - 1) * 100)) +
      (daily
        ? grid([
            ["开盘", num(prev)],
            ["最高", num(Math.max(prev, v) + wick)],
            ["最低", num(Math.min(prev, v) - wick)],
          ])
        : "") +
      seg("k", ["分时", "日 K"]) +
      chart("market", [a], labels, [q.symbol], {
        fmt: num2,
        candle: daily,
        prior: D.market[S.quote][699],
        colors: [q.change < 0 ? "var(--red)" : "var(--green)"],
      }) +
      row("区间最低", num(Math.min(...a))) +
      row("区间最高", num(Math.max(...a))),
  );
}
function sheetBody(k) {
  switch (k) {
    case "settings":
      return (
        card(
          link("open:backup", "备份与恢复") +
            link("open:ledger", "资产账本") +
            link("open:alerts", "提醒"),
        ) +
        card(
          title("阅读") +
            row(
              "打开时显示",
              select(
                "start",
                titles.map((x, i) => [i, x]),
                P.start,
              ),
            ) +
            row("外观", select("theme", [
              ["系统", "跟随系统"],
              ["浅色", "浅色"],
              ["深色", "深色"],
            ], P.theme, "外观")) +
            check("short", "观市短笺", P.short) +
            check("motion", "开屏动效", P.motion),
        ) +
        card(
          title("隐私") +
            check("mask", "切换页面时遮挡内容", P.mask) +
            btn("cover", "暂时遮住账户", "pos") +
            sm("数据仅保存在此浏览器。清除网站数据前请先备份。"),
        ) +
        card(
          row(
            '<img src="logo.svg" width="32" style="vertical-align:middle">　悟空造物',
            "观市",
          ),
        )
      );
    case "data":
      return (
        card(
          row("组合日终", day(729) + " · 北京时间") +
            row("计价", "美元") +
            row("本机记录", P.checked || "") +
            btn("refresh", "重新核对行情与账本", "pos"),
        ) +
        card(
          title("行情截点") +
            D.quotes.map((q) => row(q.name, q.cutoff)).join(""),
        )
      );
    case "market":
      return market();
    case "history":
      return historyView();
    case "rules":
      return card(title("磐石阶梯 · 执行顺序")+
        row("复核日","每月 15 日")+row("BTC","较历史收盘高点回撤 60%")+
        row("BTC 达标","本期新资金全部买 BTC")+
        row("IC 首档","中证 500 近一年回撤 15%，按额度买整手，最多 4 手")+
        row("IC 补档","较最新持仓均价再跌 15%，每档 4 手，累计最多 12 手")+
        row("黄金","近一年回撤 10% 时分余额的 10%")+
        row("标普 500","承接其余，不卖旧仓补 IC")+
        sm("此页只展示执行口径；历史回放和示例不触发真实订单。"));
    case "sim":
      return simulation();
    case "daily":
      return daily();
    case "method":
      return method();
    case "ledger":
      return ledger();
    case "add":
      return (
        '<form id="trade">' +
        card(
          field("date", "日期", todayISO(), "date") +
            row(
              "类型",
              '<select name="kind">' +
                types.map((x) => "<option>" + x + "</option>").join("") +
                "</select>",
            ) +
            field(
              "name",
              "标的或摘要",
              "",
              "text",
              'maxlength="100" list="lots"',
            ).replace(" required", "") +
            '<datalist id="lots">' +
            D.lots.map((x) => "<option>" + x.name + "</option>").join("") +
            "</datalist>" +
            field(
              "amount",
              "金额 · USD",
              "",
              "number",
              'min="0.01" max="999999999.99" step="0.01" inputmode="decimal"',
            ) +
            sm("保存至待对账，不计入组合。"),
        ) +
        submit("保存") +
        "</form>"
      );
    case "notes":
      return (
        btn("open:write", "写手记", "primary") +
        (P.notes
          .map((n) =>
            card(
              link(
                "edit:" + n.id,
                esc(n.body).replaceAll("\n", "<br>") +
                  sm(
                    new Date((n.date + epoch) * 1000).toLocaleDateString(
                      "zh-CN",
                    ),
                  ),
              ) + btn("delete:" + n.id, "删除", "danger"),
            ),
          )
          .join("") || sm("还没有手记"))
      );
    case "write":
      return (
        '<form id="journal"><textarea name="body" required maxlength="5000" placeholder="记下这次判断">' +
        esc(
          editing?.body ??
            RockExecution.schedule().date + " · 磐石阶梯\n定投复核\n",
        ) +
        "</textarea>" +
        submit("保存") +
        "</form>"
      );
    case "alerts":
      return card(
        row("策略状态提醒","待接正式行情") +
          check("review", "每日复盘", P.review) +
          (P.review
            ? field("reviewTime", "复盘时间", P.reviewTime || "20:00", "time")
            : "") +
          sm("旧信号提醒已暂停，等待接入实时报价。每日复盘仍可用。") +
          row("磐石阶梯", "待正式行情复核") +
          link("open:rules", "执行规则"),
      );
    case "backup":
      return (
        card(
          btn("backup", "导出本机备份", "row pos") +
            sm("含手记和待对账流水，文件未加密。"),
        ) +
        card(
          btn("restore", "从文件恢复", "row pos") +
            sm("只补入新记录，保留已有内容。"),
        )
      );
    case "year":
      return annual();
    case "marks":
      return (
        "<h1>日子有迹可循</h1>" +
        sm("从 " + day(0) + " 开始，已记 730 天。") +
        card(D.marks.slice().reverse().map(markRow).join(""))
      );
    case "share":
      return (
        seg("paper", ["月白", "松墨"]) +
        '<input id="inscription" maxlength="100" placeholder="留一句话给往后的自己" style="width:100%" value="' +
        esc(S.inscription) +
        '">' +
        (S.mark < 0 ? check("showAmount", "显示金额", S.showAmount) : "") +
        '<canvas id="poster" width="1080" height="1600" style="width:100%;border-radius:20px"></canvas>' +
        btn("share", "分享或保存图片", "primary") +
        btn("download", "下载 PNG", "row pos")
      );
    case "zoom": {
      let { lines, dates, labels, opt } = zoomSource,
        n = Math.max(2, Math.ceil(dates.length / S.zoom)),
        end = Math.round(n + ((dates.length - n) * S.pan) / 100),
        cut = (a) => a.slice(end - n, end);
      return card(
        chart("zoom", lines.map(cut), cut(dates), labels, {
          ...opt,
          markers: null,
          span: null,
          focus: false,
          h: 290,
          raw: opt.raw?.map(cut),
        }) +
          row("缩放", S.zoom + "×") +
          slider(
            "zoom",
            S.zoom,
            1,
            Math.max(1, Math.min(16, Math.floor(dates.length / 2))),
          ) +
          (S.zoom > 1 ? sm("历史位置") + slider("pan", S.pan, 0, 100) : "") +
          btn("resetZoom", "还原", "pos"),
      );
    }
  }
}
function drawPoster() {
  const c = $("#poster"),
    g = c.getContext("2d"),
    y = yearData(),
    m = last(stack) === "share" ? D.marks[S.mark] : null,
    dark =
      last(stack) === "share"
        ? S.paper
        : document.documentElement.classList.contains("dark"),
    ink = dark ? "#f6ecd5" : "#112f29",
    paper = dark ? "#142f2a" : "#f5efd9",
    gold = "#f6c56c",
    words = last(stack) === "share" ? S.inscription.trim() : "";
  c.height = (m ? 1250 : 1740) + (words ? 270 : 0);
  function text(x, h, t, size, color = ink, font = "serif") {
    g.fillStyle = color;
    g.font = "500 " + size + "px " + font;
    g.fillText(t, x, h, 920);
  }
  function wrap(t, x, h, w, size) {
    let line = "";
    g.font = "500 " + size + "px serif";
    for (let ch of t) {
      if (g.measureText(line + ch).width > w) {
        text(x, h, line, size, "#f7ecd3");
        h += size * 1.48;
        line = "";
      }
      line += ch;
    }
    text(x, h, line, size, "#f7ecd3");
  }
  g.fillStyle = paper;
  g.fillRect(0, 0, c.width, c.height);
  text(
    70,
    124,
    "观 市    /    " +
      (m ? "里 程 碑" : S.year.length === 4 ? "岁 录" : "月 记"),
    38,
  );
  g.fillStyle = "#bb432b";
  g.fillRect(913, 58, 96, 96);
  text(938, 126, m ? m.seal : S.year.length === 4 ? "岁" : "月", 48, "white");
  text(
    70,
    330,
    m
      ? m.title
      : S.year.replace(".", " 年 ") + (S.year.length === 4 ? " 年" : " 月"),
    106,
  );
  text(72, 435, m ? day(m.day) : day(y.a) + "  —  " + day(y.b), 38);
  g.fillStyle = "#ed5f32";
  g.beginPath();
  g.arc(814, 625, 87, 0, Math.PI * 2);
  g.fill();
  ["#859a81", "#486f61", "#244e43", "#102d27"].forEach((color, j) => {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, 950);
    for (let x = 0; x <= 1080; x += 3) {
      let u = x / 1080;
      g.lineTo(
        x,
        655 +
          j * 71 +
          63 * Math.sin(u * 5.7 + j * 1.35) +
          23 * Math.cos(u * 14 + j) +
          7 * Math.sin(u * 49) +
          3 * Math.cos(u * 141),
      );
    }
    g.lineTo(1080, 950);
    g.closePath();
    g.fill();
  });
  g.fillStyle = "#102d27";
  g.fillRect(0, 940, 1080, c.height - 1110);
  if (m) wrap(m.line, 72, 1005, 910, 43);
  else {
    text(
      72,
      1010,
      "时间加权回报   ·   " + (y.b - y.a + 1) + " 天",
      38,
      "#f7ecd3",
    );
    text(70, 1150, pct(y.rate), 114, gold);
    if (S.showAmount) text(625, 1138, cash(y.gain), 46, "#f7ecd3");
    g.save();
    g.translate(74, 1230);
    g.strokeStyle = gold;
    g.lineWidth = 5;
    g.stroke(new Path2D(line(y.curve, 925, 200)));
    g.restore();
    text(72, 1515, "期初  0%", 35, "#f7ecd3");
    text(650, 1515, "最大回撤  " + pct(y.dd), 35, "#f7ecd3");
  }
  if (words) wrap(words, 72, c.height - 358, 920, 34);
  g.drawImage($("header img"), 70, c.height - 117, 70, 70);
  text(165, c.height - 67, "观 市", 42);
  text(851, c.height - 67, "悟空造物", 34);
}
const system = matchMedia("(prefers-color-scheme: dark)"),
  reduce = matchMedia("(prefers-reduced-motion: reduce)");
function isDark() {
  return P.theme === "深色" || (P.theme === "系统" && system.matches);
}
function themeActionLabel(dark) {
  return dark ? "切换到浅色模式" : "切换到深色模式";
}
function theme() {
  const dark = isDark();
  document.documentElement.classList.toggle("dark", dark);
  $("meta[name=theme-color]").content = getComputedStyle(document.documentElement)
    .getPropertyValue("--bg")
    .trim();
  document.querySelectorAll('[data-do="toggle-theme"]').forEach((button) => {
    button.setAttribute("aria-label", themeActionLabel(dark));
  });
}
function toggleTheme() {
  P.theme = isDark() ? "浅色" : "深色";
  save();
  theme();
}
function render() {
  const y = scrollY;
  theme();
  app.innerHTML =
    '<header><div class="bar">' +
    btn("cover", '<img src="logo.svg" alt=""><b>观市</b>', "", "暂时遮住账户") +
    '<span class="fill"></span>' +
    btn("toggle-theme", '<span aria-hidden="true" style="font-size:22px">◐</span>', "", themeActionLabel(isDark())) +
    btn("open:data", "12 月 4 日 " + icon("info", 15), "", "行情与核对") +
    btn("open:settings", icon("settings"), "", "设置") +
    "</div></header><main>" +
    (previous && S.tab === 2
      ? between("执行规则已更新", btn("undo", "撤销", "pos"))
      : "") +
    [today, holdings, strategy][S.tab]() +
    (P.short
      ? card(
          [
            "日有盈亏，账有来去。",
            "时间替每一笔持有留下刻度。",
            "先定章法，再看涨落。",
          ][S.tab],
        )
      : "") +
    "</main><nav>" +
    titles
      .map((x, i) =>
        btn(
          "tab:" + i,
          icon(["today", "hold", "strategy"][i], 23) + x,
          S.tab === i ? "on" : "",
        ),
      )
      .join("") +
    "</nav>";
  scrollTo(0, y);
  header();
  if (stack.length) renderSheet();
  privacy();
}
function header() {
  $("header")?.classList.toggle("scrolled", scrollY > 140);
}
function renderSheet() {
  let k = last(stack),
    y = modal.scrollTop;
  if (modal.contains($("#toast"))) document.body.append($("#toast"));
  const pushed = [
    "daily",
    "rules",
    "notes",
    "market",
    "history",
    "ledger",
    "marks",
    "year",
  ].includes(k);
  modal.classList.toggle("pushed", pushed);
  modal.setAttribute("aria-label", pages[k]);
  modal.innerHTML =
    '<div class="sheetbar between">' +
    (stack.length > 1 || pushed
      ? btn("back", icon("back"), "", "返回")
      : '<span style="width:44px"></span>') +
    "<b>" +
    pages[k] +
    "</b>" +
    (pushed ? '<span style="width:44px"></span>' : btn("done", "完成")) +
    '</div><div class="wrap">' +
    sheetBody(k) +
    "</div>";
  if (!modal.open) modal.showModal();
  modal.scrollTop = y;
  if (k === "share" || k === "year") {
    let img = $("header img");
    if (img.complete && img.naturalWidth) drawPoster();
    else
      img.onload = () => {
        if ($("#poster")) drawPoster();
      };
  }
}
function openPage(k, preserve = false) {
  if (k === "rules") {
    draft = { r: [...P.rules], exit: P.exit };
    S.custom = planName() === "自定义阶梯" ? 1 : 0;
  }
  if (k === "sim") {
    sim = defaultSim();
    S.simheld = 0;
  }
  if (k === "write" && !preserve) editing = null;
  if (k === "daily") {
    S.asset = 0;
    delete picks.daily;
  }
  if (k === "ledger") {
    S.search = "";
    S.filter = "全部";
  }
  if (stack.length) stack.scrolls[stack.length - 1] = modal.scrollTop;
  stack.push(k);
  history.pushState({ gc: stack.length }, "", "#" + k);
  renderSheet();
  modal.scrollTop = 0;
}
stack.scrolls = [];
function closeTo(n) {
  if (modal.contains($("#toast"))) document.body.append($("#toast"));
  stack.length = n;
  if (!n) modal.close();
  render();
  if (n) modal.scrollTop = stack.scrolls[n - 1] || 0;
}
function dirty() {
  let f = $("#journal textarea");
  if (f && f.value !== f.defaultValue) return true;
  let a = $("#trade");
  if (a && (a.elements.name.value || a.elements.amount.value)) return true;
  return (
    last(stack) === "rules" &&
    (String(draft.r) !== String(P.rules) || draft.exit !== P.exit)
  );
}
function back(all = false, force = false) {
  if (force) modal.dataset.saved = "1";
  let n = all ? 0 : stack.length - 1;
  if (n >= 0 && stack.length) history.go(n - stack.length);
}
window.onpopstate = (e) => {
  let n = Math.min(stack.length, e.state?.gc || 0);
  if (!modal.dataset.saved && dirty() && !confirm("放弃尚未保存的修改？")) {
    history.pushState({ gc: stack.length }, "", "#" + last(stack));
    return;
  }
  delete modal.dataset.saved;
  closeTo(n);
};
history.replaceState({ gc: 0 }, "", location.href.split("#")[0]);
history.scrollRestoration = "manual";
modal.oncancel = (e) => {
  e.preventDefault();
  back();
};
function update() {
  if (stack.length) renderSheet();
  else render();
}
function set(k, v) {
  if (k.startsWith("pick-")) picks[k.slice(5)] = v;
  else if (
    [
      "motion",
      "targets",
      "theme",
      "start",
      "limit",
      "short",
      "alerts",
      "review",
      "mask",
    ].includes(k)
  ) {
    P[k] = v;
    save();
    theme();
  } else if (k.startsWith("sim")) {
    sim[k.slice(3)] = v;
    S[k] = v;
  } else S[k] = v;
  for (let [id, keys] of Object.entries({
    range: ["mode", "days", "ref"],
    hold: ["hold"],
    study: ["risk", "end", "focus", "fee"],
    daily: ["daily", "loss"],
    market: ["k"],
    weights: ["history", "historyDays"],
    annual: ["year"],
    zoom: ["zoom", "pan"],
  }))
    if (keys.includes(k)) delete picks[id];
  if (k === "date" && v < 730 - S.historyDays) {
    S.historyDays = v >= 365 ? 365 : 730;
    delete picks.weights;
  }
  if (k === "instruments" || (k === "date" && S.instruments)) S.cat = 0;
  update();
}
function choosePeriod(n, end = 120, jump = true) {
  S.months = n;
  S.end = Math.max(n, end);
  if (jump) S.risk = 0;
  delete picks.study;
  render();
  if (jump) jumpChart();
}
function jumpChart() {
  $("#study").scrollIntoView({
    behavior: reduce.matches ? "instant" : "smooth",
  });
}
function privacy() {
  let el = $("#veil");
  if (!cover && !shield) {
    el?.remove();
    return;
  }
  let root = modal.open ? modal : document.body;
  if (!el) {
    el = document.createElement("button");
    el.id = "veil";
    el.innerHTML = '<img src="logo.svg" width="64" alt="">轻点查看账户';
    el.onclick = () => {
      cover = false;
      shield = false;
      privacy();
    };
  }
  root.append(el);
}
function notify() {
  if (document.hidden) return;
  if (
    P.review &&
    new Date().toTimeString().slice(0, 5) >= (P.reviewTime || "20:00") &&
    P.reviewed !== todayISO()
  ) {
    P.reviewed = todayISO();
    save();
    toast("每日复盘 · 留几分钟，看看今日得失，写下判断。");
  }
}
document.addEventListener("visibilitychange", () => {
  shield = document.hidden && P.mask;
  privacy();
  if (!document.hidden) notify();
});
function download(blob, name) {
  let u = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = u;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 60000);
}
const validId = (x) =>
  typeof x === "string" &&
  /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(x);
function trade(date, kind, name, value, id = uid()) {
  let amount = Number(value),
    d = new Date(date + "T00:00:00Z");
  if (
    !validId(id) ||
    !Number.isFinite(+d) ||
    d.toISOString().slice(0, 10) !== date ||
    !types.includes(kind) ||
    typeof name !== "string" ||
    !name.trim() ||
    name.length > 100 ||
    !/^\d{1,12}(\.\d{1,2})?$/.test(String(value)) ||
    amount <= 0
  )
    throw Error("请核对日期、类型、标的与金额");
  return { id, date, kind, name: name.trim(), amount };
}
// Swift encodes UUIDs in uppercase. Preserve stored IDs while comparing both spellings.
function merge(rows, notes = []) {
  let count = 0;
  for (let x of rows)
    if (
      !P.pending.some(
        (y) =>
          x.id.toLowerCase() === y.id.toLowerCase() ||
          ["date", "kind", "name", "amount"].every((k) => x[k] === y[k]),
      )
    ) {
      P.pending.unshift(x);
      count++;
    }
  for (let n of notes)
    if (!P.notes.some((y) => y.id.toLowerCase() === n.id.toLowerCase())) {
      P.notes.unshift(n);
      count++;
    }
  save();
  return count;
}
function csvRows(s) {
  let rows = [],
    r = [],
    v = "",
    q = false;
  for (let i = 0; i < s.length; i++) {
    let c = s[i];
    if (c === '"') {
      if (q && s[i + 1] === '"') {
        v += '"';
        i++;
      } else q = !q;
    } else if (!q && (c === "," || c === "\n")) {
      r.push(v.trim());
      v = "";
      if (c === "\n") {
        if (r.some(Boolean)) rows.push(r);
        r = [];
      }
    } else v += c;
  }
  if (q) throw Error("CSV 引号未闭合");
  return rows;
}
function loadFile(kind) {
  let f = document.createElement("input");
  f.type = "file";
  f.accept = kind === "csv" ? ".csv" : ".json";
  f.onchange = async () => {
    try {
      let file = f.files[0];
      if (!file) return;
      if (file.size > 5000000) throw Error("文件超过 5 MB");
      let raw = await file.text(),
        count;
      if (kind === "csv") {
        let rows = csvRows(raw.replace(/^\uFEFF/, "") + "\n");
        if (rows.shift()?.join(",") !== "日期,类型,标的,金额")
          throw Error("请使用账本中的 CSV 模板");
        const pending = rows.map((r, i) => {
          if (r.length !== 4) throw Error("第 " + (i + 2) + " 行列数不符");
          return trade(...r);
        });
        if (
          !confirm(
            "将 " + pending.length + " 笔流水导入待对账？重复记录会跳过。",
          )
        )
          return;
        count = merge(pending);
        S.book = 1;
        S.filter = "全部";
        S.search = "";
      } else {
        let a = JSON.parse(raw);
        if (
          a.version !== 1 ||
          !Array.isArray(a.pages) ||
          !Array.isArray(a.trades) ||
          a.pages.some(
            (n) =>
              !validId(n.id) ||
              !Number.isFinite(n.date) ||
              typeof n.body !== "string",
          ) ||
          a.trades.some((x) => !validId(x.id) || !Number.isSafeInteger(x.cents))
        )
          throw Error("不支持此备份");
        let rows = a.trades.map((x) =>
          trade(x.date, x.kind, x.name, (x.cents / 100).toFixed(2), x.id),
        );
        if (
          !confirm(
            "合并 " +
              a.pages.length +
              " 篇手记和 " +
              rows.length +
              " 笔流水？已有记录会保留。",
          )
        )
          return;
        count = merge(rows, a.pages);
      }
      update();
      toast("新增 " + count + " 条记录");
    } catch (e) {
      alert(e.message);
    }
  };
  f.click();
}
document.addEventListener("submit", (e) => {
  e.preventDefault();
  let f = e.target,
    v = Object.fromEntries(new FormData(f));
  try {
    if (f.id === "rules") {
      if (!draft.r.every(Number.isFinite) || draft.r.some((x) => x <= 0))
        throw Error("请填写有效的规则参数");
      if (draft.r[2] * draft.r[3] > 12) throw Error("总仓位不能超过 12 手");
      previous = { rules: P.rules, exit: P.exit };
      P.rules = [...draft.r];
      P.exit = draft.exit;
    }
    if (f.id === "journal") {
      if (!v.body.trim()) throw Error("请填写手记");
      let n = {
        id: editing?.id || uid(),
        date: editing?.date ?? Date.now() / 1000 - epoch,
        body: v.body.trim(),
      };
      P.notes = [n, ...P.notes.filter((x) => x.id !== n.id)];
    }
    if (f.id === "trade") {
      if (
        !merge([
          trade(
            v.date,
            v.kind,
            v.name.trim() ||
              (["入金", "出金", "费用"].includes(v.kind) ? v.kind : ""),
            v.amount,
          ),
        ])
      )
        throw Error("待对账中已有相同流水");
      S.book = 1;
      S.search = "";
      S.filter = "全部";
    }
    save();
    back(false, true);
    setTimeout(() => toast(f.id === "trade" ? "已加入待对账" : "已保存"), 160);
  } catch (err) {
    alert(err.message);
  }
});
document.addEventListener("click", (e) => {
  let b = e.target.closest("[data-do]");
  if (!b && e.target.closest("tr.period"))
    b = e.target.closest("tr").querySelector("button");
  if (!b) return;
  let [a, k, v] = b.dataset.do.split(":"),
    n = Number(k);
  switch (a) {
    case "tab":
      scrolls[S.tab] = scrollY;
      if (n === S.tab) scrolls[n] = 0;
      S.tab = n;
      render();
      scrollTo(0, scrolls[n]);
      return;
    case "open":
      return openPage(k);
    case "back":
    case "done":
      return back(false);
    case "toggle-theme":
      return toggleTheme();
    case "set":
      return set(k, Number(v));
    case "cycle":
      return set("metric", (S.metric + 1) % 2);
    case "market":
      S.quote = n;
      S.k = 0;
      delete picks.market;
      return openPage("market");
    case "month":
      return choosePeriod(n, S.end, false);
    case "period":
      return choosePeriod(n, Number(v) || 120);
    case "riskJump":
      S.risk = 1;
      delete picks.study;
      render();
      return jumpChart();
    case "clear":
      delete picks[k];
      break;
    case "zoom":
      zoomSource = charts[k];
      S.zoom = 1;
      S.pan = 100;
      delete picks.zoom;
      return openPage("zoom");
    case "resetZoom":
      S.zoom = 1;
      S.pan = 100;
      delete picks.zoom;
      break;
    case "preset":
      draft = { r: [...presets[n]], exit: "" };
      break;
    case "undo":
      Object.assign(P, previous);
      previous = null;
      save();
      break;
    case "fund":
      sim.budget = signal().need;
      break;
    case "btc72":
      sim.btc = 72000;
      break;
    case "btcLine":
      sim.btc = P.rules[1];
      break;
    case "resetSim":
      sim = defaultSim();
      S.simheld = 0;
      break;
    case "cover":
      cover = true;
      if (modal.open) {
        modal.dataset.saved = "1";
        back(true, true);
        return;
      }
      return privacy();
    case "refresh":
      if (
        Math.abs(sum(D.weights[729]) - 100) > 0.001 ||
        Math.abs(sum(D.contrib.map((x) => x.amount)) - D.today) > 0.01
      )
        return toast("账本待核实");
      P.checked = new Date().toLocaleString("zh-CN");
      save();
      update();
      return toast("已核对本机记录");
    case "edit":
      editing = P.notes.find((x) => x.id === k);
      return openPage("write", true);
    case "delete":
      if (confirm("删除这篇手记？")) {
        P.notes = P.notes.filter((x) => x.id !== k);
        save();
      }
      break;
    case "removeTrade":
      if (confirm("移除这笔待对账流水？")) {
        P.pending = P.pending.filter((x) => x.id !== k);
        save();
      }
      break;
    case "csv":
    case "restore":
      return loadFile(a);
    case "template":
      return download(
        new Blob(["\uFEFF日期,类型,标的,金额\n"], { type: "text/csv" }),
        "观市模板.csv",
      );
    case "backup":
      return download(
        new Blob(
          [
            JSON.stringify({
              version: 1,
              pages: P.notes,
              trades: P.pending.map(({ id, date, kind, name, amount }) => ({
                id,
                date,
                kind,
                name,
                cents: Math.round(amount * 100),
              })),
            }),
          ],
          { type: "application/json" },
        ),
        "观市备份.json",
      );
    case "readMonth":
      S.year = k;
      modal.scrollTop = 0;
      break;
    case "poster":
      S.mark = n;
      S.inscription = "";
      S.paper = +document.documentElement.classList.contains("dark");
      return openPage("share");
    case "share":
    case "download":
      return $("#poster").toBlob(async (blob) => {
        if (!blob) {
          toast("生成失败，请重试");
          return;
        }
        let file = new File([blob], "观市.png", { type: "image/png" });
        try {
          if (a === "share" && navigator.canShare?.({ files: [file] }))
            await navigator.share({ files: [file] });
          else download(blob, file.name);
        } catch (err) {
          if (err.name !== "AbortError") download(blob, file.name);
        }
      });
  }
  update();
});
document.addEventListener(
  "toggle",
  (e) => {
    let t = e.target,
      k = t.dataset.key;
    if (!k || !t.isConnected) return;
    if (t.open) openKeys.add(k);
    else openKeys.delete(k);
  },
  true,
);
function inputValue(t) {
  let v = t.type === "checkbox" ? t.checked : t.value;
  return typeof v === "string" &&
    v !== "" &&
    !["year", "filter"].includes(t.dataset.set) &&
    Number.isFinite(+v)
    ? +v
    : v;
}
document.addEventListener("change", (e) => {
  let t = e.target,
    k = t.dataset.set;
  if (t.dataset.date && !t.value) {
    update();
    return;
  }
  if (t.name === "reviewTime") {
    P.reviewTime = t.value;
    save();
  }
  if (k) return set(k, inputValue(t));
  if (t.dataset.date && t.value) {
    let i = D.dates.indexOf(t.value.replaceAll("-", "."));
    if (i < 0) return;
    let key = t.dataset.date;
    if (key.startsWith("pick-"))
      i -= 729 - (charts[key.slice(5)].dates.length - 1);
    set(key, i);
  }
});
document.addEventListener("input", (e) => {
  let t = e.target;
  if (t.type === "range") {
    let k = t.dataset.set,
      v = Number(t.value);
    if (k.startsWith("sim")) sim[k.slice(3)] = v;
    else S[k] = v;
    if (k === "fee") delete picks.study;
    if (k === "zoom" || k === "pan") delete picks.zoom;
    // Keep the active native slider mounted throughout the gesture.
    let container = modal.open
        ? modal.querySelector(".wrap")
        : t.closest(".card"),
      fresh = document.createElement("div");
    fresh.innerHTML = modal.open ? sheetBody(last(stack)) : allocation();
    let next = fresh.querySelector('[data-set="' + k + '"]'),
      old = t;
    while (next && old !== container) {
      let parent = old.parentNode;
      while (old.previousSibling) old.previousSibling.remove();
      while (old.nextSibling) old.nextSibling.remove();
      old.before(
        ...Array.from(next.parentNode.childNodes).slice(
          0,
          Array.from(next.parentNode.childNodes).indexOf(next),
        ),
      );
      old.after(...Array.from(next.parentNode.childNodes).slice(1));
      old = parent;
      next = next.parentNode;
    }
  }
  if (t.id === "inscription") {
    S.inscription = t.value;
    drawPoster();
  }
  if (t.id === "search") {
    S.search = t.value;
    $("#records").innerHTML = ledgerRows();
  }
  if (t.form?.id === "rules") {
    if (t.name === "exit") draft.exit = t.value;
    else draft.r[Number(t.name.slice(1))] = Number(t.value);
    $("#rulePreview").innerHTML = rulePreview();
  }
});
let dragging = null;
document.addEventListener("click", (e) => {
  if (e.target === modal) {
    let r = modal.getBoundingClientRect();
    if (e.clientY < r.top || e.clientX < r.left || e.clientX > r.right) back();
  }
});
document.addEventListener(
  "toggle",
  (e) => {
    if (e.target.matches("details[data-key=profit]"))
      e.target
        .querySelector("summary")
        .setAttribute("aria-expanded", String(e.target.open));
  },
  true,
);

function inspect(id, i) {
  const q = charts[id],
    j = Math.max(0, Math.min(q.dates.length - 1, i));
  if (picks[id] === j) return;
  picks[id] = j;
  const el = $('[data-plot="' + id + '"]'),
    plot = el.querySelector(".chart");
  plot.querySelectorAll(".endMark").forEach((e) => e.remove());
  plot.querySelector(".cursor").innerHTML = q.cursor(j);
  let tip = plot.querySelector(".tip");
  if (!tip) {
    tip = document.createElement("div");
    tip.className = "tip";
    plot.append(tip);
  }
  tip.textContent = q.labelAt(j);
  const values = q.lines.map((a) => q.fmt(a[j]));
  el.querySelectorAll(".legend b").forEach(
    (b, k) => (b.textContent = values[k]),
  );
  plot.setAttribute("aria-valuenow", j);
  plot.setAttribute(
    "aria-valuetext",
    q.dates[j] + " " + values.map((v, k) => q.labels[k] + v).join(" "),
  );
}
function track(e) {
  if (!dragging) return;
  let { id, rect } = dragging;
  inspect(
    id,
    Math.round(
      ((((e.clientX - rect.x) / rect.width) * 352 - 6) / 282) *
        (charts[id].dates.length - 1),
    ),
  );
}
document.addEventListener("pointerdown", (e) => {
  let t = e.target.closest("[data-chart]");
  if (!t) return;
  (modal.open ? modal : app).setPointerCapture(e.pointerId);
  dragging = { id: t.dataset.chart, rect: t.getBoundingClientRect() };
  track(e);
});
document.addEventListener("pointermove", track);
for (let name of ["pointerup", "pointercancel"])
  document.addEventListener(name, () => {
    if (dragging) {
      dragging = null;
      update();
    }
  });
document.addEventListener("keydown", (e) => {
  let t = e.target.closest("[data-chart]");
  if (t && ["ArrowLeft", "ArrowRight"].includes(e.key)) {
    e.preventDefault();
    let id = t.dataset.chart;
    inspect(
      id,
      (picks[id] ?? charts[id].dates.length - 1) +
        (e.key === "ArrowLeft" ? -1 : 1),
    );
    update();
    $('[data-chart="' + id + '"]').focus();
  }
});
setInterval(notify, 30000);
window.addEventListener("scroll", header, { passive: true });
system.addEventListener("change", theme);
render();
let launch = $("#launch");
launch.onclick = () => launch.remove();
if (!P.motion || reduce.matches) launch.remove();
else setTimeout(() => launch.remove(), 780);
notify();
if (location.protocol.startsWith("http") && "serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js").catch(() => {});
