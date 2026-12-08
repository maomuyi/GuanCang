// Render the existing illustrative scenarios as clearly labelled editorial previews.
const { chromium } = require("playwright"),
  path = require("path");
const products = [
  [
    "造己",
    "#dcebd6",
    "#20492f",
    [
      ["记下这一餐", "午餐", "鸡肉饭", "时蔬", "记录午餐"],
      [
        "回看一天",
        "今天的饮食",
        "早餐  ·  燕麦、鸡蛋和牛奶",
        "午餐  ·  鸡肉饭、时蔬",
        "晚餐  ·  还没记录",
      ],
      ["从早到晚", "用餐记录", "早上   08:15", "中午   12:20", "晚上   待记录"],
    ],
  ],
  [
    "观市",
    "#dbe7fa",
    "#1d3868",
    [
      ["看清市场走势", "市场走势", "近一个月", "市场", ""],
      ["对照自己的仓位", "持仓对照", "近一个月", "市场     ·     持仓", ""],
      [
        "收盘后回看",
        "今日回顾",
        "今日变化",
        "市场走势与持仓表现",
        "关注两者的差异",
      ],
    ],
  ],
  [
    "朵怡",
    "#ffe3c9",
    "#733b1d",
    [
      [
        "今晚吃什么？",
        "这顿怎么吃",
        "今晚   19:00",
        "两个人",
        "想找个安静的地方",
      ],
      [
        "说说你的偏好",
        "用餐偏好",
        "安静，适合聊天",
        "想吃烤鱼和时蔬",
        "靠窗的双人桌",
      ],
      [
        "选一家合适的店",
        "今晚的建议",
        "街角小馆",
        "靠窗的位置适合聊天",
        "烤鱼和时蔬可以分着吃",
      ],
    ],
  ],
];
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({
      viewport: { width: 300, height: 410 },
      deviceScaleFactor: 2,
    });
    for (const [i, [name, bg, ink, cards]] of products.entries())
      for (const [j, [title, head, ...rows]] of cards.entries()) {
        const graph =
          i === 1 && j < 2
            ? `<svg viewBox="0 0 200 115"><path d="M0 20H200M0 55H200M0 90H200" stroke="#e8ebf0"/><path d="M1 88L25 75 40 82 65 44 82 55 107 23 126 36 146 25 162 38 199 10" fill="none" stroke="#3167cf" stroke-width="3"/>${j ? '<path d="M1 95L40 86 65 92 111 62 145 67 199 43" fill="none" stroke="#d0954c" stroke-width="3"/>' : ""}</svg>`
            : "";
        await p.setContent(
          `<style>*{box-sizing:border-box}body{margin:0;background:linear-gradient(145deg,${bg},${bg}99);color:${ink};font:16px "PingFang SC",sans-serif;padding:26px 19px;text-align:center}small{font-size:14px;letter-spacing:1px}h1{font-size:26px;margin:9px 0 25px}main{background:white;color:#192332;min-height:340px;padding:28px 19px;text-align:left;border-radius:28px;border:4px solid #ffffff90;box-shadow:0 14px 42px ${ink}28}b{font-size:21px}p{padding:15px 0;margin:0;border-bottom:1px solid #eee;font-size:15px}p:first-of-type{margin-top:15px;color:${ink};background:${bg}77;padding:17px 12px;border:0;border-radius:12px;font-weight:600}svg{margin-top:16px;width:100%}</style><small>${name}　·　概念预览</small><h1>${title}</h1><main><b>${head}</b><p>${rows[0]}</p>${graph}${rows
            .slice(1)
            .filter(Boolean)
            .map((x) => "<p>" + x + "</p>")
            .join("")}</main>`,
        );
        await p.screenshot({
          path: path.join(
            __dirname,
            "../iOS/App/preview-" + i + "-" + j + ".png",
          ),
        });
      }
  } finally {
    await b.close();
  }
})();
