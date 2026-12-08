const stages = ["收集中", "计划中", "开发中", "内测中", "暂缓", "已上线"],
  brands = [...productNames, "其他"];
const isUpcoming = t => ["计划中", "开发中", "内测中"].includes(t.stage);
const work = (path, data = {}) =>
  request("workshop/" + path, { ...data, owner: ownerKey() });
let board = { topics: [], versions: [], notices: [], email: "" },
  generation = 0;
async function openProduct(i) {
  rememberPage();
  history.pushState({fromPage:true},"","#p"+i);
  route();
}
function updateRows() {
  const extra = releases.flatMap((r, i) =>
    r.update &&
    !board.versions.some((v) => v.product === i && v.version === r.version)
      ? [
          {
            product: i,
            version: r.version || "",
            summary: r.update,
            created: Date.parse(r.updated) || 0,
          },
        ]
      : [],
  );
  return [...board.versions, ...extra].sort((a, b) => b.created - a.created);
}
async function syncBoard() {
  const seq = ++generation,
    data = await work("board");
  if (seq !== generation) return;
  board = data;
  const home = document.querySelector("#discover");
  if (!home) return;
  refreshIdentity();
  updateTopicLink();
  if (!home.hidden) renderTopics(home,null);
}
function homeTab(active) {
  const home = document.querySelector("#discover");
  document.querySelector("#picks").hidden = active;
  home.hidden = !active;
  document.querySelectorAll(".homeTabs button").forEach(b =>
    b.setAttribute("aria-pressed", String((b.getAttribute("aria-controls")==="discover")===active)));
  if (!active) return;
  if (!home.childNodes.length) home.textContent = "读取中…";
  syncBoard().catch(e => { if (!home.querySelector(".co")) home.textContent = e.message; });
}
async function topics(product) {
  rememberPage();
  show(pageBar("即将推出", "route()") + '<div id="topics">读取中…</div>');
  const host = d.querySelector("#topics");
  try {
    await syncBoard();
    renderTopics(host,product);
  } catch (e) {
    host.textContent = e.message;
  }
}
function renderTopics(host,product) {
  host.replaceChildren();
  const items = board.topics.filter(t => isUpcoming(t) && (product === null || t.product === product));
  for (const project of [true, false]) {
    const rows = items.filter(t => (t.product === 3) === project);
    if (!rows.length) continue;
    const group = document.createElement("div");
    group.className = project ? "newProjects" : "newFeatures";
    if (product === null) group.innerHTML = `<h2>${project ? "新项目" : "新功能"}</h2>`;
    for (const t of rows) {
      const el = document.createElement("section");
      el.className = "co";
      el.innerHTML = `${project ? "" : `<img class="topicArt" src="cover-${t.product}.jpg" alt="">`}
        <div class="topicCopy"><small>${project ? "" : safe(brands[t.product]) + " · "}${safe(t.stage)}</small>
        <h3>${safe(t.title)}</h3>${t.detail ? `<p>${safe(t.detail)}</p>` : ""}</div>`;
      group.append(el);
    }
    host.append(group);
  }
  if (!items.length) host.textContent = "暂无预告";
}
async function progressPanel(host) {
  try {
    await syncBoard();
    if (!host.isConnected || host.hidden) return;
    host.innerHTML =
      board.notices
        .map(
          (n) =>
            `<div class="notice">${n.seen ? "" : "● "}${safe(n.title)} ${n.product < 3 ? `<button onclick="openProduct(${n.product})">查看产品</button>` : ""}</div>`,
        )
        .join("") +
      `<details><summary>邮件提醒${board.email ? " · 已订阅" : ""}</summary><form><label>订阅预约、反馈和产品进展<input type="email" required autocomplete="email" value="${safe(board.email)}"></label><small>站内提醒始终可用。邮件需运营开启发送。</small><button>订阅</button>${board.email ? '<button type="button">取消订阅</button>' : ""}<output role="status"></output></form></details>`;
    const f = host.querySelector("form");
    async function save(email) {
      try {
        await work("subscribe", { email });
        await progressPanel(host);
        host.querySelector("details").open = true;
        host.querySelector("output").textContent = email
          ? "订阅已保存"
          : "已取消订阅";
      } catch (e) {
        f.querySelector("output").textContent = e.message;
      }
    }
    f.onsubmit = (e) => {
      e.preventDefault();
      save(f.querySelector("input").value.trim());
    };
    const cancel = f.querySelector("[type=button]");
    if (cancel) cancel.onclick = () => save("");
    const ids = board.notices.filter((n) => !n.seen).map((n) => n.id);
    if (ids.length) {
      await work("read", { ids });
      await syncBoard();
    }
  } catch (e) {
    host.textContent = e.message;
  }
}
function manageWorkshop(data, products, rows, token) {
  const post = (path, p) => request("workshop/" + path, p, token);
  const options = (list, value) =>
    list
      .map(
        ([k, v]) =>
          `<option value="${safe(k)}" ${k === value ? "selected" : ""}>${safe(v)}</option>`,
      )
      .join("");
  const host = document.createElement("div");
  host.id = "pool";
  host.innerHTML = `<h2>需求与预告</h2><button>新建需求</button><div class="editor"></div><div class="pool"></div><p>邮件队列 · ${
    Object.entries(data.mail)
      .map(([k, v]) => k + " " + v)
      .join(" · ") || "暂无"
  }（需单独启用投递）</p>`;
  main.querySelector("p").after(host);
  const editor = host.querySelector(".editor");
  function edit(t = { id: "", product: 3, stage: stages[0] }) {
    editor.innerHTML = `<form><label>预告归属<select name="product">${options(
      brands.map((v, i) => [i, i === 3 ? "独立新项目" : v + " · 新功能"]),
      t.product,
    )}</select></label><label>名称<input name="title" required maxlength="80" value="${safe(t.title)}"></label><label>说明<textarea name="detail" maxlength="1000">${safe(t.detail)}</textarea></label><label>进度<select name="stage">${options(
      stages.map((v) => [v, v]),
      t.stage,
    )}</select></label><label><input type="checkbox" style="width:auto" name="visible" ${t.public ? "checked" : ""}>公开预告</label><p>仅计划中、开发中和内测中的公开内容展示在「即将推出」。独立项目发布后请取消公开。取消公开会移除历史支持关系。</p><fieldset hidden><legend>关联正式版本</legend><p></p><label>公开更新说明<textarea name="summary" maxlength="500"></textarea></label></fieldset><button>保存需求</button> <button type="button">取消</button><output role="status"></output></form>`;
    const f = editor.firstChild,
      e = f.elements,
      field = f.querySelector("fieldset");
    function state() {
      const standalone = e.product.value === "3";
      e.stage.querySelector('option[value="已上线"]').disabled = standalone;
      if (standalone && e.stage.value === "已上线") e.stage.value = "暂缓";
      field.hidden = e.stage.value !== "已上线";
      const i = +e.product.value,
        r = products[i],
        version = t.version || r?.version || "",
        prior = data.versions.find(
          (v) => v.product === i && v.version === version,
        );
      field.querySelector("p").textContent = version
        ? "版本 " + version + " · 保存后通知相关用户"
        : "请先在产品配置中填写正式版本和入口";
      e.summary.value = prior?.summary || r?.update || "";
      e.summary.readOnly = !!prior;
      e.summary.required = !field.hidden;
    }
    e.stage.onchange = e.product.onchange = state;
    state();
    f.querySelector("[type=button]").onclick = () => editor.replaceChildren();
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      const product = +e.product.value,
        stage = e.stage.value,
        r = products[product];
      if (
        stage === "已上线" &&
        !t.version &&
        (!r?.version || r.state !== "live")
      ) {
        f.querySelector("output").value = "请先保存正式产品入口与版本";
        return;
      }
      if (
        t.public &&
        !e.visible.checked &&
        !confirm("取消公开并移除支持关系？")
      )
        return;
      if (
        stage === "已上线" &&
        !t.version &&
        !confirm("确认已上线？将记录版本、完成关联反馈并生成通知。")
      )
        return;
      f.inert = true;
      try {
        await post("topic", {
          id: t.id,
          product,
          stage,
          title: e.namedItem("title").value,
          detail: e.detail.value,
          public: e.visible.checked,
          version: t.version || r?.version || "",
          summary: e.summary.value,
        });
        await refresh();
      } catch (err) {
        f.querySelector("output").value = err.message;
      } finally {
        f.inert = false;
      }
    };
    if (t.version) {
      e.stage.disabled = true;
      e.product.disabled = true;
    }
    const linked = rows.filter((x) => t.id && data.links[x.id] === t.id);
    if (linked.length) {
      const h = document.createElement("h3");
      h.textContent = "关联反馈 · 仅后台可见";
      editor.append(h);
      for (const x of linked) {
        const a = document.createElement("a");
        a.href = "#message-" + x.id;
        a.textContent = x.note.slice(0, 70) || "查看附件";
        editor.append(a);
      }
    }
    editor.scrollIntoView({ block: "nearest" });
  }
  host.firstElementChild.nextElementSibling.onclick = () => edit();
  for (const t of data.topics) {
    const b = document.createElement("button");
    b.dataset.topic = t.id;
    b.innerHTML = `<small>${t.product === 3 ? "新项目" : brands[t.product]} · ${t.stage} · ${t.public ? "公开" : "内部"} ${safe(t.version)}</small><strong>${safe(t.title)}</strong><span>${t.count} 人支持　${data.comments[t.id] || 0} 条反馈　<i style="font-style:normal">${Object.values(data.links).filter((x) => x === t.id).length} 条反馈</i></span>`;
    b.onclick = () => edit(t);
    host.querySelector(".pool").append(b);
  }
  for (const el of main.querySelectorAll("[data-message]")) {
    const id = el.dataset.message,
      label = document.createElement("label");
    label.textContent = "关联需求";
    const select = document.createElement("select");
    select.innerHTML = options(
      [
        ["", "未关联"],
        ...data.topics.map((t) => [t.id, brands[t.product] + " · " + t.title]),
      ],
      data.links[id] || "",
    );
    label.append(select);
    el.append(label);
    select.onchange = async () => {
      select.disabled = true;
      try {
        await post("link", { message: id, id: select.value });
        data.links[id] = select.value;
        for (const b of host.querySelectorAll("[data-topic]"))
          b.querySelector("i").textContent =
            Object.values(data.links).filter((x) => x === b.dataset.topic)
              .length + " 条反馈";
        el.querySelector("output").value = "关联已保存";
      } catch (e) {
        select.value = data.links[id] || "";
        el.querySelector("output").value = e.message;
      } finally {
        select.disabled = false;
      }
    };
  }
}
