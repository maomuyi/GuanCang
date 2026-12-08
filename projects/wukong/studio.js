const safe = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const productNames = ["造己", "观市", "朵怡"];
function request(path, data, token, progress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(data ? "POST" : "GET", "/api/" + path);
    xhr.responseType = "json";
    xhr.timeout = 120000;
    if (data) xhr.setRequestHeader("Content-Type", "application/json");
    if (token) xhr.setRequestHeader("Authorization", "Bearer " + token);
    const fail = () =>
      reject(Error(xhr.response?.error || "未能确认结果，请检查连接后重试"));
    xhr.onerror = xhr.ontimeout = xhr.onabort = fail;
    if (progress)
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable)
          progress.textContent =
            e.loaded === e.total
              ? "正在确认保存…"
              : "上传 " + Math.floor((100 * e.loaded) / e.total) + "%";
      };
    xhr.onload = () =>
      xhr.status === 200 &&
      xhr.response &&
      (path !== "send" || xhr.response.ok === true)
        ? resolve(xhr.response)
        : fail();
    xhr.send(data ? JSON.stringify(data) : null);
  });
}
function fileData(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(
        "data:" +
          file.type.split(";")[0] +
          ";base64," +
          reader.result.split(",")[1],
      );
    reader.onerror = () => reject(Error("附件读取失败"));
    reader.readAsDataURL(file);
  });
}
function preview(file) {
  const kind = file.type.split("/")[0];
  const el = document.createElement(
    kind === "image" ? "img" : kind === "audio" ? "audio" : "video",
  );
  el.alt = "附件";
  el.controls = true;
  el.preload = "none";
  el.src = URL.createObjectURL(file);
  return el;
}
function mediaHTML(data) {
  const src = safe(data);
  if (data.startsWith("data:image/"))
    return `<img loading="lazy" style="max-width:100%" alt="附件" src="${src}">`;
  const tag = data.startsWith("data:video/") ? "video" : "audio";
  return `<${tag} controls preload="none" style="max-width:100%" src="${src}"></${tag}>`;
}
function ownerKey() {
  if (!localStorage.studioOwner)
    localStorage.studioOwner =
      crypto.randomUUID().replaceAll("-", "") +
      crypto.randomUUID().replaceAll("-", "");
  return localStorage.studioOwner;
}
function countEvent(kind, key = crypto.randomUUID()) {
  fetch("/api/event", {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, key }),
  }).catch(() => {});
}
function observeCards() {
  const seen = new WeakSet();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (
          e.intersectionRatio < 0.5 ||
          d.open ||
          document.hidden ||
          seen.has(e.target)
        )
          continue;
        seen.add(e.target);
        countEvent("visible");
      }
    },
    { threshold: 0.5 },
  );
  function refresh() {
    observer.disconnect();
    document
      .querySelectorAll("main article")
      .forEach((card) => observer.observe(card));
  }
  d.addEventListener("close", refresh);
  document.addEventListener("visibilitychange", refresh);
  refresh();
}
document.addEventListener("click", (e) => {
  if (e.target.closest("a[data-launch]")) countEvent("launch");
});
async function submitIdea(button, id, entry) {
  const out = button?.closest(".ideaItem,dialog")?.querySelector("output");
  if (button) {
    button.disabled = true;
    out.textContent = "正在提交…";
  }
  try {
    countEvent("start", id);
    const { product, note, email, files } = entry;
    await request(
      "send",
      {
        owner: ownerKey(),
        id,
        kind: "想法",
        product,
        note,
        email,
        files: await Promise.all(files.map(fileData)),
      },
      null,
      out,
    );
    if (button) {
      if (button.id === "sendSaved" && button.isConnected && d.open) { mine(); return; }
      button.textContent = "已提交";
      out.textContent = "收到了，可在「我的反馈」查看进展。";
    }
  } catch (error) {
    if (button) {
      button.textContent = "重新提交";
      out.textContent = error.message;
      button.disabled = false;
    }
  }
}
// Older servers return inline files. New servers send only the count until opened.
function attachments(host, row, token) {
  if (row.files.length) {
    host.innerHTML = row.files.map(mediaHTML).join("");
  } else if (row.fileCount) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "查看附件（" + row.fileCount + "）";
    button.onclick = async () => {
      button.disabled = true;
      try {
        const data = token ? { id: row.id } : { id: row.id, owner: ownerKey() };
        host.innerHTML = (await request(row.kind === "公开反馈" ? "comments/images" : "files", data, token))
          .map(mediaHTML)
          .join("");
      } catch {
        button.disabled = false;
        button.textContent = "附件读取失败，重试";
      }
    };
    host.append(button);
  }
}
function pageBar(title, back = "center()", extra = "") {
  return `<nav class="bar pageBar"><button aria-label="返回" onclick="${back}">${icon("back")}<span class="sr">返回</span></button><h1>${title}</h1>${extra}</nav>`;
}
async function localEntries(db, table) {
  if (!db) throw Error("本机存储不可用");
  return new Promise((resolve, reject) => {
    const rows = [], cursor = db.transaction(table).objectStore(table).openCursor();
    cursor.onerror = () => reject(cursor.error);
    cursor.onsuccess = () => {
      const c = cursor.result;
      if (!c) return resolve(rows);
      rows.push({...c.value, id:c.key});
      c.continue();
    };
  });
}

function mine(initial = "全部", restoreOffset = 0) {
  if (location.hash) history.replaceState(null, "", location.pathname);
  show(pageBar("我的反馈","center()",'<button class="reloadIdeas">刷新</button>') +
    '<div class="ideaLedger"><nav aria-label="反馈筛选"></nav><output role="status"></output><div class="records"></div><div id="progressPanel" hidden></div></div>');
  const host = d.querySelector(".ideaLedger"), tabs = host.querySelector("nav"),
    list = host.querySelector(".records"), progress = host.querySelector("#progressPanel"),
    notice = host.querySelector("output");
  let filter = initial, local = [], draftsOnDisk = [], remote = [], synced = false;
  const errors = new Set(), expanded = new Set();
  d.querySelector(".reloadIdeas").onclick = () => mine(filter);
  for (const name of ["全部","本机","已提交","动态"]) {
    const b = document.createElement("button");
    b.textContent = name;
    b.onclick = () => { filter = name; render(); };
    tabs.append(b);
  }
  function action(parent, label, fn) {
    const b = document.createElement("button");
    b.textContent = label;
    b.onclick = async () => {
      b.disabled = true;
      try { await fn(b); } catch(e) { notice.textContent = e.message || "操作失败，请重试"; }
      finally { if (b.isConnected) b.disabled = false; }
    };
    parent.append(b);
    return b;
  }
  function render() {
    if (!host.isConnected) return;
    for (const b of tabs.children) {
      b.setAttribute("aria-pressed", b.textContent === filter);
      b.classList.toggle("hasUnread", b.textContent === "动态" && filter !== "动态" && board.notices.some(n=>!n.seen));
    }
    const activity = filter === "动态";
    list.hidden = activity;
    progress.hidden = !activity;
    notice.textContent = activity ? "" : [...errors].join(" · ");
    if (activity) {
      const offset = restoreOffset;
      restoreOffset = 0;
      progressPanel(progress).then(() => {
        if (offset && progress.isConnected && !progress.hidden && !d.scrollTop) d.scrollTop = offset;
      });
      return;
    }
    releasePreviews();
    list.replaceChildren();
    const copies = new Map(local.map(x=>[x.id,x]));
    const rows = remote.map(x=>{
      const copy = x.kind === "公开反馈" ? null : copies.get(x.id);
      if (copy) copies.delete(x.id);
      return {x,copy,sent:true};
    });
    for (const x of copies.values()) rows.push({x,copy:x});
    for (const x of draftsOnDisk) rows.push({x,draft:true});
    const date = r => r.x.created || r.x.updated || 0;
    for (const record of rows.sort((a,b)=>date(b)-date(a))) {
      const {x,copy,sent,draft} = record;
      if (filter === "本机" && sent || filter === "已提交" && !sent) continue;
      const pub = x.kind === "公开反馈";
      const state = draft ? "草稿" : sent ? (x.status === "新收" ? "已提交" : x.status) :
        !synced ? "本机记录" : x.status === "已归档" ? "已归档" : "仅本机";
      const row = document.createElement("article");
      row.className = "entry ideaItem";
      const key = (draft ? "draft:" : pub ? "public:" : "private:")+x.id;
      const stamp = date(record) ? new Date(date(record)).toLocaleDateString("zh-CN",{month:"long",day:"numeric",year:new Date(date(record)).getFullYear()===new Date().getFullYear()?undefined:"numeric"}) : "";
      const label = x.kind === "预约" ? x.product+" · 预约" : x.product;
      const summary = x.note || "附件反馈";
      row.innerHTML = `<button class="recordSummary"><span class="ideaMeta"><strong>${safe(label)}</strong><time>${stamp}</time><small>${safe(state)}</small></span><span class="recordText">${safe(summary)}</span></button>
        <div class="recordBody"><div class="attachments"></div>
        ${x.reply ? "<blockquote>团队回复　"+safe(x.reply)+"</blockquote>" : ""}
        <div class="ideaTools"></div><output role="status"></output></div>`;
      list.append(row);
      const head=row.firstElementChild, body=row.lastElementChild;
      function disclose(open) {
        head.setAttribute("aria-expanded",String(open));
        body.hidden=!open;
        if(open) expanded.add(key); else expanded.delete(key);
      }
      disclose(expanded.has(key));
      head.onclick=()=>{
        if(body.hidden) list.querySelector('.recordSummary[aria-expanded="true"]')?.click();
        disclose(body.hidden);
      };
      if(sent && x.kind!=="预约") {
        const scope=document.createElement("small");
        scope.textContent=pub ? "公开反馈" : "仅团队可见";
        body.prepend(scope);
      }
      if(x.reply) head.querySelector("small").setAttribute("data-reply","true");
      const tools = row.querySelector(".ideaTools"), files = row.querySelector(".attachments");
      if (draft) {
        action(tools,"继续写",()=>{
          const source = x.source ?? x.id;
          if (typeof x.id === "string" && sessionStorage.getItem("draft:"+source) !== x.id) {
            sessionStorage.setItem("draft:"+source,x.id);
            drafts.delete(source);
          }
          idea(source);
        });
        continue;
      }
      if (sent) attachments(files,x);
      else if (copy.files?.length) action(files,"查看附件（"+copy.files.length+"）",()=>{
        files.replaceChildren();
        for (const file of copy.files) {
          const media = preview(file);
          localPreviews.add(media.src);
          files.append(media);
        }
      });
      if (sent) action(tools,pub ? "删除反馈" : "撤回",async ()=>{
        if (!confirm(pub ? "删除公开反馈、图片和点赞？" : copy ? "撤回后仅保留本机副本。继续？" : "撤回这条提交和附件？")) return;
        await request(pub ? "comments/delete" : "withdraw",{owner:ownerKey(),id:x.id});
        if (host.isConnected) mine(filter);
      });
      if (copy && !sent && synced) action(tools,"提交给团队",async b=>{
        await submitIdea(b,x.id,copy);
        if (host.isConnected && b.textContent === "已提交") mine("全部");
      });
      if (copy) {
        const details = document.createElement("div");
        details.className="copyOptions";
        details.hidden = true;
        details.innerHTML = '<select aria-label="处理状态"></select>';
        const more = action(tools,"•••",()=>{
          details.hidden = !details.hidden;
          more.setAttribute("aria-expanded",String(!details.hidden));
        });
        more.setAttribute("aria-label","管理本机副本");
        more.setAttribute("aria-expanded","false");
        more.className="copyMenu";
        const select = details.querySelector("select");
        for (const v of ["新收","待澄清","已归档"]) select.add(new Option(v,v,false,v===copy.status));
        select.onchange = async ()=>{
          const previous = copy.status;
          copy.status = select.value;
          select.disabled = true;
          try { await writeIdea(copy.id,copy); render(); }
          catch { copy.status=previous; render(); notice.textContent="保存失败"; }
        };
        if (copy.email && !sent) details.append(document.createTextNode(copy.email));
        action(details,"删除本机副本",async ()=>{
          if (!confirm("只删除本机副本，已提交内容不受影响。继续？")) return;
          await writeIdea(copy.id,null);
          local = local.filter(v=>v.id!==copy.id);
          render();
          undoBar(d,"已删除本机副本",()=>writeIdea(copy.id,copy).then(()=>mine(filter),()=>alert("恢复失败")));
        });
        body.append(details);
      }
      if (sent && x.email) tools.before(document.createTextNode(x.email));
    }
    if (!list.childElementCount) list.textContent = synced ? "暂无记录" : errors.size ? "" : "正在同步…";
  }
  render();
  const update = () => { if (filter !== "动态") render(); };
  Promise.all([savedIdeas().then(db=>localEntries(db,"inbox")).then(rows=>local=rows),
    draftDB.then(db=>localEntries(db,"forms")).then(rows=>draftsOnDisk=rows)]
    .map(job=>job.catch(()=>errors.add("部分本机记录读取失败")))).then(update);
  request("mine",{owner:ownerKey(),summary:true,includePublic:true}).then(rows=>{
    remote=rows; synced=true;
  }).catch(()=>errors.add("离线，仅显示本机内容")).finally(update);
}
function reserve(i) {
  rememberPage();
  show(
    pageBar("预约" + productNames[i], "route()") +
      `<form class="reservation"><div class="group"><input type=email required aria-label="联系邮箱" placeholder="联系邮箱" autocomplete=email></div><button class=go>确认预约</button><output role=status></output></form>`,
  );
  const f = d.querySelector("form");
  f.onsubmit = async (e) => {
    e.preventDefault();
    const b = f.querySelector("button");
    b.disabled = true;
    try {
      const email = f.querySelector("input").value.trim();
      const digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(email),
      );
      const k =
        "reservation" + i + "-" + Array.from(new Uint8Array(digest)).join(".");
      localStorage[k] ||= crypto.randomUUID();
      await request("send", {
        owner: ownerKey(),
        id: localStorage[k],
        kind: "预约",
        product: productNames[i],
        note: "希望参加体验",
        email,
        files: [],
      });
      if (f.isConnected && d.open) mine();
    } catch (err) {
      f.querySelector("output").value = err.message;
      b.disabled = false;
    }
  };
}
function updates(fromCenter = false) {
  show(
    pageBar("最近更新", fromCenter ? "center()" : "d.close()") +
      (updateRows()
        .map(
          (x) =>
            `<section class="entry"><h3>${productNames[x.product]} ${safe(x.version)}</h3><p>${safe(x.summary)}</p><button onclick="openProduct(${x.product})">查看专题</button></section>`,
        )
        .join("") || "暂无更新"),
  );
}
function privacy() {
  if(location.hash) rememberPage();
  show(
    pageBar("隐私与使用说明", location.hash ? "route()" : "center()") +
      `<div class="privacyCopy"><h2>仅团队可见</h2><p>团队可以查看你提交的内容、附件和联系邮箱。预约也只发给团队。</p>
      <h2>公开反馈</h2><p>审核通过后展示正文、图片和发布时的头像、昵称。匿名发布不发送头像和昵称，正文和图片仍会公开。</p>
      <h2>本机记录</h2><p>草稿、个人资料和本机副本留在当前浏览器。「我的反馈」可以撤回提交或删除公开反馈。删除本机副本不会撤回提交。清除浏览器数据后将失去查询和撤回凭据。</p>
      <h2>提醒与统计</h2><p>在「我的反馈 → 动态」管理邮件提醒。我们统计曝光、专题打开、入口点击和提交结果，不在统计中记录正文和附件。</p>
      <h2>产品体验</h2><p>概念预览仅作示意。进入外部产品后，适用该产品的隐私政策。</p></div>`,
  );
}
async function shareProduct(i, b) {
  const url = new URL("#p" + i, location.href).href;
  try {
    if (navigator.share) await navigator.share({ title: productNames[i], url });
    else {
      await navigator.clipboard.writeText(url);
      b.textContent = "已复制本机链接";
    }
  } catch (e) {
    if (e.name !== "AbortError") prompt("本机专题链接", url);
  }
}
async function loadProducts(redraw = true) {
  try {
    const config = await request("products");
    releases.splice(0, 3, ...config);
    for (const i of [0, 1, 2].sort(
      (a, b) => config[a].order - config[b].order,
    )) {
      const card = cards[i],
        r = config[i];
      document.documentElement.classList.toggle("custom" + i, Boolean(r.cover));
      if (r.cover)
        document.documentElement.style.setProperty(
          "--art" + i,
          'url("' + r.cover + '")',
        );
      if (!r.cover) document.documentElement.style.removeProperty("--art" + i);
      document.querySelector("main").append(card);
    }
    if (redraw && d.querySelector(".story") && d.open) {
      const reviewing = d.querySelector(".community:not([hidden])");
      route();
      if (reviewing) d.querySelector(".tabs button:last-child").click();
    }
  } catch {}
}
