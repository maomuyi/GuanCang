const featureDefaults = [
  "饮食记录\n回看每日饮食",
  "市场走势\n持仓对照",
  "用餐偏好\n餐厅推荐",
];
const releaseLabels = {
  live: "已上线",
  beta: "开放体验",
  building: "开发中",
  pending: "筹备中",
};
function badge(i) {
  const src = releases[i].icon;
  return src
    ? `<img class="appBadge" alt="" src="${safe(src)}">`
    : `<span class="appBadge badge${i}" aria-hidden="true">${items[i][0][0]}</span>`;
}
function productDetail(i) {
  const r = releases[i],
    info = [
      ["状态", releaseLabels[r.state]],
      ["版本", r.version],
      ["平台", r.platform],
      ["更新", r.updated],
    ].filter((x) => x[1]);
  const latest = updateRows().find(x => x.product === i);
  const images = r.images?.length
    ? r.images
    : [0, 1, 2].map((j) => `preview-${i}-${j}.png`);
  return `<div class="productHead">${badge(i)}<div><h1>${items[i][0]}</h1>${items[i][2]}</div></div>
 <dl class="facts">${info.map(([k, v]) => `<div><dt class="sr">${k}</dt><dd>${safe(v)}</dd></div>`).join("")}</dl>
 <nav class="tabs" aria-label="专题内容"><button aria-pressed="true">详情</button><button aria-pressed="false">反馈</button></nav>
 <div class="detailBody">
 ${r.images?.length ? "" : '<small class="concept">概念预览</small>'}
 ${images.length ? '<div class="gallery">' + images.map((src, j) => `<button aria-label="放大第${j + 1}张截图"><img alt="${r.images?.length ? "产品截图" : "概念预览"} ${j + 1}" src="${safe(src)}"></button>`).join("") + "</div>" : ""}
 <p class="overview">${safe(r.description || items[i][3])}</p>
 <button class="topicLink" hidden onclick="topics(${i})">即将推出</button>
 <details class="productFold"><summary>${r.state === "live" || r.state === "beta" ? "功能与场景" : "功能方向与场景"}</summary>
 ${r.why ? "<p>" + safe(r.why) + "</p>" : ""}
 <ul>${(r.features || featureDefaults[i]).split("\n").filter(Boolean).map(x=>"<li>"+safe(x)+"</li>").join("")}</ul>
 <div class="sample">${examples[i]}</div></details>
 ${latest || r.history ? `<button class="releasePreview" onclick="openVersions(${i})"><strong>新功能 <span>›</span></strong>${latest ? releaseMarkup(latest,true) : "<span>"+safe(r.history)+"</span>"}</button>` : ""}
 <details class="productFold"><summary>产品信息与隐私</summary><p>开发者　${safe(r.developer || "悟空造物")}</p>
 ${r.privacy ? '<a href="' + safe(r.privacy) + '" target="_blank" rel="noopener">隐私政策</a>' : '<button class="plain" onclick="privacy()">悟空造物隐私说明</button>'}
 </details><h2>更多产品</h2>${[0, 1, 2]
   .filter((j) => j !== i)
   .map(
     (j) =>
       `<a class="related" href="#p${j}">${badge(j)}<span><b>${items[j][0]}</b><br>${items[j][2]}</span>›</a>`,
   )
   .join("")}
 </div><div class="community" hidden></div>`;
}
function enlarge(src) {
  const viewer = document.createElement("dialog");
  viewer.className = "zoom";
  viewer.innerHTML = '<button>关闭</button><img alt="图片预览">';
  viewer.querySelector("img").src = src;
  document.body.append(viewer);
  viewer.onclick = () => viewer.close();
  viewer.onclose = () => viewer.remove();
  viewer.showModal();
}

async function publicPhoto(file) {
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas"),
      scale = Math.min(1, 2048 / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const src = canvas.toDataURL("image/jpeg", 0.86);
    if (src.length > 4194304) throw Error("请压缩图片后重试");
    return src;
  } finally {
    image.close();
  }
}
function portrait(src) {
  const face = document.createElement("span");
  face.className = "portrait";
  face.setAttribute("aria-hidden", "true");
  face.innerHTML = '<svg viewBox="0 0 32 32" fill="currentColor"><circle cx="16" cy="12" r="5"/><path d="M6 28a10 10 0 0 1 20 0Z"/></svg>';
  if (src) {
    const img = new Image();
    img.alt = "";
    img.src = src;
    img.onload = () => face.replaceChildren(img);
  }
  return face;
}
async function avatarJPEG(file) {
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 160;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0,0,160,160);
    const side = Math.min(image.width,image.height);
    ctx.drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,0,0,160,160);
    return canvas.toDataURL("image/jpeg",0.83);
  } finally { image.close(); }
}
function updateTopicLink() {
  const link=d.querySelector(".topicLink");
  if (link) link.hidden=!board.topics.some(t=>t.product===Number(d.dataset.topic.slice(2)) && isUpcoming(t));
}
function bindDetail(i) {
  updateTopicLink();
  d.querySelectorAll(".related").forEach(link=>link.onclick=event=>{
    if(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openProduct(Number(link.hash.slice(2)));
  });
  const body = d.querySelector(".detailBody"),
    panel = d.querySelector(".community"),
    tabs = d.querySelectorAll(".tabs button");
  body
    .querySelectorAll(".gallery button")
    .forEach((b) => (b.onclick = () => enlarge(b.querySelector("img").src)));
  tabs.forEach(
    (b, k) =>
      (b.onclick = () => {
        tabs.forEach((t) => t.setAttribute("aria-pressed", String(t === b)));
        body.hidden = !!k;
        panel.hidden = !k;
        if (k) {
          if (!panel.childElementCount) comments(panel, i);
          else panel.querySelector(".reloadFeed").click();
        }
        d.scrollTop = 0;
      }),
  );
}
function comments(host, product, token) {
  const admin = !!token;
  const api = (path, data) =>
    request(
      "comments/" + path,
      { ...data, ...(admin ? {} : { owner: ownerKey() }) },
      token,
    );
  host.innerHTML =
    '<div class="sort"><select aria-label="反馈排序"><option>最新</option><option>热门</option></select><button class="reloadFeed" aria-label="刷新">刷新</button></div><output role="status"></output><div class="feed"></div><button hidden>加载更多</button>';
  const sort = host.querySelector("select"),
    msg = host.querySelector("output"),
    feed = host.querySelector(".feed"),
    more = host.lastElementChild;
  const prior = !admin && history.state?.feedback ? history.state : null;
  if (prior?.hot) sort.selectedIndex = 1;
  let offset = 0,
    revision = 0;
  async function load(reset = true) {
    const rev = ++revision;
    if (reset) {
      offset = 0;
      feed.replaceChildren();
    }
    more.hidden = true;
    msg.textContent = "读取中…";
    try {
      const r = await api("list", {
        product,
        hot: sort.selectedIndex === 1,
        offset,
      });
      if (rev !== revision) return;
      // Only restore after the first page has height, and never override a new scroll.
      const restore = prior && rev === 1 && host.isConnected && !host.hidden &&
        d.scrollTop === Math.min(prior.offset, Math.max(0, d.scrollHeight - d.clientHeight));
      for (const row of r.items) render(row);
      offset += r.items.length;
      more.hidden = !r.more;
      msg.textContent = offset ? "" : "还没有反馈";
      if (restore) d.scrollTop = prior.offset;
    } catch (e) {
      if (rev === revision) msg.textContent = e.message;
    }
  }
  function render(x) {
    const row = document.createElement("section");
    row.className = "comment";
    row.innerHTML = `<small>${x.featured ? "官方精选 · " : ""}${x.mine ? "我" : "匿名用户"} · ${new Date(x.created).toLocaleDateString()}${admin || x.state !== "已公开" ? " · " + x.state : ""}</small><p>${safe(x.note)}</p><div class="pictures"></div>${x.reply ? "<blockquote>官方回复<p>" + safe(x.reply) + "</p></blockquote>" : ""}<div class="ops"></div><output role="status"></output>`;
    const ops = row.querySelector(".ops"),
      pics = row.querySelector(".pictures");
    const name = x.nickname || "匿名用户";
    const byline = document.createElement("div");
    byline.className = "byline";
    byline.append(portrait(x.avatar), name);
    row.prepend(byline);
    if (!admin) {
      const meta = row.querySelector("small");
      const date = new Date(x.created);
      meta.textContent = [x.mine ? "我" : "", date.toLocaleDateString("zh-CN", {
        year: date.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
        month: "long", day: "numeric"
      }), x.state === "已公开" ? "" : x.state].filter(Boolean).join(" · ");
      ops.prepend(meta);
      if (x.featured) {
        const tag = document.createElement("strong");
        tag.className = "featuredNote";
        tag.textContent = "官方精选";
        byline.append(tag);
      }
      const reply = row.querySelector("blockquote");
      if (reply) {
        const label = document.createElement("strong");
        label.textContent = "官方回复";
        reply.firstChild.replaceWith(label);
      }
    }
    function button(label, fn, parent = ops) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      parent.append(b);
      b.onclick = async () => {
        b.disabled = true;
        try {
          await fn(b);
        } catch (e) {
          row.querySelector("output").textContent = e.message;
        } finally {
          b.disabled = false;
        }
      };
      return b;
    }
    if (!admin && (Array.from(x.note).length > 68 || x.note.split("\n").length > 4)) {
      const body = row.querySelector("p");
      const preview = Array.from(x.note.split("\n").slice(0,4).join("\n")).slice(0,68).join("") + "…";
      const expand = document.createElement("button");
      expand.className = "expandNote";
      function show(full) {
        body.replaceChildren(full ? x.note : preview, expand);
        expand.textContent = full ? "收起" : "展开";
        expand.setAttribute("aria-expanded", String(full));
        expand.onclick = () => show(!full);
      }
      show(false);
    }
    if (x.count)
      button(
        "查看图片（" + x.count + "）",
        async () => {
          const files = await api("images", { id: x.id });
          pics.replaceChildren();
          for (const src of files) {
            const b = button("", () => enlarge(src), pics);
            b.innerHTML = mediaHTML(src);
            b.setAttribute("aria-label", "放大反馈图片");
          }
        },
        pics,
      );
    if (!admin && x.count) {
      const trigger = pics.firstElementChild;
      const observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          observer.disconnect();
          if (trigger.isConnected) trigger.click();
        }
      });
      observer.observe(pics);
    }
    if (admin) {
      const state = document.createElement("select");
      state.setAttribute("aria-label", "审核状态");
      for (const s of ["待审核", "已公开", "已隐藏"])
        state.add(new Option(s, s, false, s === x.state));
      const reply = document.createElement("textarea");
      reply.placeholder = "官方回复（选填）";
      reply.maxLength = 2000;
      reply.value = x.reply;
      const pick = document.createElement("label"),
        linked = document.createElement("select");
      pick.innerHTML = '<input type="checkbox" style="width:auto"> 官方精选';
      pick.firstChild.checked = x.featured;
      linked.setAttribute("aria-label", "关联需求");
      linked.add(new Option("不关联需求", ""));
      for (const t of window.reviewTopics || [])
        linked.add(new Option(t.title, t.id, false, t.id === x.topic));
      ops.append(state, pick, linked, reply);
      button("保存审核", async () => {
        await api("moderate", {
          id: x.id,
          state: state.value,
          featured: pick.firstChild.checked,
          topic: linked.value,
          reply: reply.value,
        });
        await load();
      });
    } else if (x.state === "已公开") {
      const b = button("", async () => {
        await api("like", { id: x.id, liked: !x.liked });
        x.liked = !x.liked;
        x.likes += x.liked ? 1 : -1;
        paintLike();
        if (sort.selectedIndex) await load();
      });
      b.className = "like";
      b.innerHTML = '<span></span><svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="2" y="10" width="4" height="11" rx="2"/><path d="M6 12c4-3 5-6 6-10 3 0 4 2 3 7h4a3 3 0 0 1 3 3.6l-1.4 6A3 3 0 0 1 17.7 21H10l-4-2z"/></svg>';
      function paintLike() {
        b.firstChild.textContent = x.likes;
        b.setAttribute("aria-label", (x.liked ? "已赞 " : "点赞 ") + x.likes);
        b.setAttribute("aria-pressed", x.liked);
      }
      paintLike();
    }
    if (admin || x.mine) {
      const remove = button("删除反馈", async () => {
        if (confirm("删除这条反馈、图片和点赞？")) {
          await api("delete", { id: x.id });
          await load();
        }
      });
      if (!admin) {
        remove.hidden = true;
        const more = button("•••", () => {
          remove.hidden = !remove.hidden;
          more.setAttribute("aria-expanded",String(!remove.hidden));
        });
        more.setAttribute("aria-label","管理反馈");
        more.setAttribute("aria-expanded","false");
      }
    }
    feed.append(row);
  }
  if (!admin) {
    host.querySelector(".reloadFeed").textContent = "↻";
    sort.hidden = true;
    const pills = Array.from(sort.options, (option, index) => {
      const b = document.createElement("button");
      b.textContent = option.text;
      b.setAttribute("aria-pressed", String(index === sort.selectedIndex));
      b.onclick = () => {
        sort.selectedIndex = index;
        pills.forEach(item => item.setAttribute("aria-pressed", String(item === b)));
        load();
      };
      sort.before(b);
      return b;
    });
  }
  sort.onchange = () => load();
  host.querySelector(".reloadFeed").onclick = () => load();
  more.onclick = () => load(false);
  load();
}

function editProfile(saved) {
  const sheet = document.createElement("dialog");
  sheet.className = "profileSheet";
  sheet.setAttribute("aria-label", "个人资料");
  sheet.innerHTML = `<form><header><button type="button">取消</button><strong>个人资料</strong><button>保存</button></header>
    <button type="button" class="pickFace" aria-label="设置头像"></button>
    <input hidden class="avatarFile" type="file" accept="image/*">
    <button type="button" class="removeFace">移除头像</button>
    <label>昵称<input class="nickname" maxlength="16" placeholder="输入昵称"></label>
    <output role="status"></output></form>`;
  const form = sheet.querySelector("form"), face = form.querySelector(".pickFace"),
    picker = form.querySelector(".avatarFile"), remove = form.querySelector(".removeFace"),
    nickname = form.querySelector(".nickname"), status = form.querySelector("output");
  let avatar = localStorage.feedbackFace || "";
  nickname.value = localStorage.feedbackName || "";
  function paint() {
    face.replaceChildren(portrait(avatar));
      face.insertAdjacentHTML("beforeend", '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7h4l2-3h6l2 3h4v13H3Z"/><circle cx="12" cy="13" r="4"/></svg>');
    remove.hidden = !avatar;
  }
  paint();
  form.querySelector("header button").onclick = () => sheet.close();
  face.onclick = () => picker.click();
  remove.onclick = () => { avatar = ""; paint(); };
  picker.onchange = async () => {
    if (!picker.files.length) return;
    form.inert = true;
    try { avatar = await avatarJPEG(picker.files[0]); paint(); status.textContent = ""; }
    catch { status.textContent = "无法读取头像"; }
    finally { picker.value = ""; form.inert = false; }
  };
  form.onsubmit = e => {
    e.preventDefault();
    const name = nickname.value.trim();
    if (!name && avatar) { status.textContent = "请填写昵称"; return; }
    if (/官方|管理员|悟空造物|[\p{C}]/u.test(name)) { status.textContent = "请换一个昵称"; return; }
    try {
      localStorage.feedbackFace = avatar;
      localStorage.feedbackName = name;
    } catch { status.textContent = "本机空间不足，未能保存"; return; }
    sheet.close();
    refreshIdentity();
    saved?.();
  };
  sheet.onclose = () => sheet.remove();
  document.body.append(sheet);
  sheet.showModal();
}

function releaseMarkup(row, preview=false) {
  let date = "";
  if(row.created > 0) {
    const seconds = (Date.now()-row.created)/1000;
    const [unit,n] = [["year",31536000],["month",2592000],["week",604800],["day",86400],["hour",3600],["minute",60]].find(([,n])=>seconds>=n) || ["second",1];
    date = seconds < 60 ? "刚刚" : new Intl.RelativeTimeFormat("zh").format(-Math.floor(seconds/n),unit);
  }
  return `<span class="releaseMeta"><b>${row.version ? (preview?"版本 ":"")+safe(row.version) : ""}</b><time>${date}</time></span><span class="releaseText">${safe(row.summary)}</span>`;
}
function openVersions(i) {
  rememberPage();
  history.pushState({page:"versions",product:i},"");
  renderVersions(i);
}
function renderVersions(i) {
  show(`<section class="versionPage"><button aria-label="返回" onclick="history.back()">${icon("back")}</button><h1>版本历史记录</h1>
    ${updateRows().filter(x=>x.product===i).map(x=>"<article>"+releaseMarkup(x)+"</article>").join("")}
    <div class="releaseText">${safe(releases[i].history || "")}</div></section>`);
}
