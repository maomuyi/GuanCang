// The model interprets requests and supplies preferences. Only ENJOY builds a table.
(() => {
  const text = (value, limit = 120) =>
    typeof value === "string"
      ? value
          .replace(/[\r\n\t]+/g, " ")
          .trim()
          .slice(0, limit)
      : "";
  const unavailable =
    "本机模型暂时不可用。请检查 Mac 上的模型服务，或继续使用普通搭配。";

  async function infer(task, data, photos = []) {
    return JSON.parse(await api("localMenuModel", { task, data, photos }));
  }

  function control(label, action) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.onclick = action;
    return button;
  }


  function conditions(result, people, cap, request, ids = []) {
    const intent = enjoyDomain.call("modelIntent", { result, people, cap, request, ids });
    if (intent.range) throw Error("range");
    return intent;
  }

  let homeRequest = "";
  const applyNormally = window.apply;
  window.apply = function () {
    const input = d.querySelector("#wish");
    const request = input?.value.trim() || "";
    applyNormally();
    if (!d.open) homeRequest = request;
  };
  const previousConditions = new WeakMap();
  const revertTable = window.revert;
  window.revert = function () {
    const previous = previousConditions.get(undo.at(-1));
    if (previous) {
      n = previous.count;
      budget = previous.cap;
      avoid = previous.ban;
    }
    revertTable();
  };
  const askNormally = window.ask;
  window.ask = function () {
    askNormally();
    const input = d.querySelector("#wish"),
      limit = d.querySelector("#cap");
    const count = d.querySelector("#count"),
      ban = d.querySelector("#ban");
    let originalCap = budget;
    limit.step = "any";
    limit.addEventListener("input", () => {
      originalCap = Number(limit.value);
    });

    const hint = document.createElement("output");
    hint.setAttribute("role", "status");
    const button = control("用本机模型理解需求", async () => {
      const request = input.value.trim();
      if (!request) {
        input.focus();
        return;
      }
      const state = () =>
        [input.value, count.value, limit.value, ban.value].join("\n");
      const before = state();
      button.disabled = true;
      hint.value = "正在整理人数、预算和忌口…";
      try {
        const result = await infer("intent", { request });
        if (!input.isConnected || !d.open || state() !== before) {
          hint.value = "条件已变化，请重新整理。";
          return;
        }
        const intent = conditions(result, +count.value, originalCap, request);
        count.value = String(intent.count);
        limit.step = "any";
        limit.value = intent.cap
          ? Math.floor(intent.cap * 100 + 1e-6) / 100
          : "";
        ban.value = [
          ...new Set([...wordsOf(ban.dataset.manual), ...intent.avoid]),
        ].join(" ");
        ban.dispatchEvent(new Event("input", { bubbles: true }));
        limit.closest("details").open = true;
        hint.value = "请核对人均预算和忌口。选店后在「帮我搭一桌」继续。";
      } catch (error) {
        hint.value =
          error.message === "range"
            ? "支持 1 至 6 人，请核对人数和预算。"
            : unavailable;
      } finally {
        button.disabled = false;
      }
    });
    input.after(button, hint);
    input.addEventListener("input", () => {
      homeRequest = "";
      hint.value = "";
    });
  };

  function contextKey() {
    return JSON.stringify([
      s,
      n,
      time,
      goal,
      avoid,
      budget,
      focusMeal,
      table,
      locks,
      counts,
      planConditions(),
      drafts[s]?.blocked,
      catalog.dishes
        .filter((x) => x.store === s)
        .map((x) => [
          x.raw,
          x.cn,
          x.price,
          x.portion,
          x.period,
          x.until,
          x.ingredients,
        ]),
    ]);
  }

  // compose() reads the current table synchronously. Restore its inputs before
  // yielding, so dismissing a preview cannot change the user's actual order.
  function propose(intent) {
    const previous = { n, budget, avoid, locks, allowed, fit };
    try {
      n = intent.count;
      budget = intent.cap;
      avoid = intent.ban;
      locks = [...new Set([...locks, ...intent.keep])];
      window.allowed = (id) =>
        previous.allowed(id) &&
        !intent.exclude.includes(id) &&
        (!budget || food[id][2] != null);
      const fixed =
        intent.style === 6 ? [...new Set([...locks, ...table])] : locks;
      if (
        fixed.some((id) => !eligible(id)) ||
        (budget && costOf(fixed) > budget * n + 1e-7)
      )
        return {
          error: "保留的菜与忌口、供应时间或预算冲突。请检查价格或解锁后再试。",
        };
      const last = logs
        .filter((x) => x.s === s)
        .sort((a, b) => b.date.localeCompare(a.date))[0];
      const adjustments = enjoyDomain.call("adjustments", {
        intent, last: last?.table || [], traits: food.map((_, i) => traits(i)),
      });
      window.fit = (id) => {
        const base = previous.fit(id);
        return { ...base, score: base.score + (adjustments[id] || 0) };
      };
      const options = [...new Set([intent.style, 0, 2])].map((style) => {
        const ids = compose(style);
        return { ids, style, eligible: ids.every(eligible), cost: costOf(ids) };
      });
      const accepted = enjoyDomain.call("previews", {
        fixed, options, limit: budget * n,
      });
      const plans = accepted.map((index) => {
        const { ids, style } = options[index];
        return { ids, style, total: totalText(ids), notes: assess(ids), pins: [...locks] };
      });
      return { plans };
    } finally {
      n = previous.n;
      budget = previous.budget;
      avoid = previous.avoid;
      locks = previous.locks;
      window.allowed = previous.allowed;
      window.fit = previous.fit;
    }
  }

  async function explain(plan, request, output) {
    output.value = "正在解释搭配…";
    try {
      const dishes = plan.ids.map((id) => ({
        name: food[id][0],
        category: groups[id],
        quantity: qty(id),
        feedback: latestRatings().get(id) || "",
        description: text(dishInfo(id).description),
      }));
      const answer = await infer(
        "reason",
        { request, dishes },
      );
      output.value =
        text(answer.reason, 180) || "暂时无法生成说明，仍可采用这桌菜。";
    } catch {
      output.value = "暂时无法生成说明，仍可采用这桌菜。";
    }
  }

  function renderPlans(host, intent, request, key) {
    host.replaceChildren();
    const result = propose(intent);
    const summary = document.createElement("p");
    summary.textContent = [
      intent.count + " 人",
      intent.cap ? "全桌上限 " + cash(intent.cap * intent.count) : "不限预算",
      intent.ban && "避开 " + intent.ban,
      intent.prefer.join("、"),
      intent.fresh && "优先尝新",
    ]
      .filter(Boolean)
      .join(" · ");
    host.append(summary);
    if (!result.plans?.length) {
      host.append(
        result.error || "当前条件下没有合适搭配。请调整预算或核对菜单价格。",
      );
      return;
    }
    for (const plan of result.plans) {
      const card = document.createElement("article");
      card.className = "proposal";
      card.innerHTML = `<h3>${esc(styles[plan.style])} · ${esc(plan.total)}</h3>
        ${plan.ids.map((id) => `<p>${esc(food[id][0])} × ${qty(id)} · ${cash(food[id][2] == null ? null : food[id][2] * qty(id), s)}</p>`).join("")}
        <small>${esc(plan.notes.join(" "))} 价格未含附加费，忌口请向店员确认。</small>`;
      const reason = document.createElement("output");
      const apply = control("采用这桌", () => {
        if (
          key !== contextKey() ||
          !propose(intent).plans?.some((x) => x.ids.join() === plan.ids.join())
        ) {
          reason.value = "菜单或条件已变化，请重新搭配。";
          return;
        }
        const previous = { count: n, cap: budget, ban: avoid };
        n = intent.count;
        budget = intent.cap;
        avoid = intent.ban;
        mode = "table";
        change(plan.ids, plan.pins);
        previousConditions.set(undo.at(-1), previous);
        homeRequest = "";
      });
      apply.className = "blue";
      const photos = planPreview(plan.ids);
      if (photos) {
        const gallery = document.createElement("details");
        gallery.innerHTML = "<summary>查看菜图</summary>" + photos;
        card.append(gallery);
      }
      card.append(reason, apply);
      host.append(card);
      explain(plan, request, reason);
    }
  }

  const standardPlans = window.comparePlans;
  window.comparePlans = function (...args) {
    standardPlans(...args);
    const form = d.querySelector("#adjustHint")?.closest("form");
    if (!form) return;
    const input = document.createElement("textarea");
    input.name = "request";
    input.rows = 2;
    form.elements.request.replaceWith(input);
    input.setAttribute("aria-label", "人数、预算和口味");
    input.placeholder = "例如四人共 180，清淡、不吃虾，尽量换新菜";
    input.value = homeRequest;
    const host = document.createElement("div");
    host.className = "localPlans";
    const status = form.querySelector("output");
    const original = form.onsubmit;
    const regular = form.querySelector("button");
    regular.type = "button";
    regular.textContent = "普通调整";
    regular.onclick = () => original.call(form, new Event("submit"));
    const button = control("按这句话搭配", () => form.requestSubmit());
    button.className = "blue";
    regular.before(button);
    form.after(host);
    input.closest(".row").classList.add("localRequest");
    const alternatives = [
      ...d.querySelectorAll(":scope > .proposal, :scope > p, :scope > label"),
    ];
    const reset = () => {
      host.replaceChildren();
      status.value = "";
      for (const card of alternatives) card.hidden = false;
    };
    input.addEventListener("input", reset);
    form.onsubmit = async (event) => {
      event.preventDefault();
      const request = input.value.trim();
      if (!request) {
        status.value = "请写下这顿想怎么吃。";
        input.focus();
        return;
      }
      const key = contextKey();
      const ids = menu();
      const menuRows = ids.map((id) => [
        id,
        food[id][0],
        food[id][1],
        groups[id],
        food[id][2],
        text(dishInfo(id).ingredients),
      ]);
      button.disabled = true;
      reset();
      for (const card of alternatives) card.hidden = true;
      status.value = "本机模型正在理解需求，随后按本店菜单核价…";
      try {
        const result = await infer("intent", {
          request,
          people: n,
          perPersonBudget: budget,
          currency: currency(),
          menuColumns: ["编号", "菜名", "原文", "分类", "单价", "食材"],
          menu: menuRows,
        });
        if (
          !form.isConnected ||
          !d.open ||
          input.value.trim() !== request ||
          contextKey() !== key
        ) {
          status.value = "条件已变化，请重新搭配。";
          return;
        }
        const intent = conditions(result, n, budget, request, ids);
        const explicit = [
          ...request.matchAll(/(?:不吃|忌口|过敏于|避开)\s*([^，。；,;\s]+)/g),
        ].flatMap((match) => wordsOf(match[1]));
        intent.ban = [
          ...new Set([...wordsOf(avoid), ...intent.avoid, ...explicit]),
        ].join(" ");
        status.value = "采用后更新人数、预算和忌口。设预算时只选已标价的菜。";
        renderPlans(host, intent, request, key);
        host.append(control("返回普通方案", reset));
      } catch (error) {
        reset();
        status.value =
          error.message === "range"
            ? "支持 1 至 6 人，请核对人数和预算。"
            : unavailable;
      } finally {
        button.disabled = false;
      }
    };
  };

  async function understandMenu(raw, photos) {
    const result = await infer("menu", { ocr: raw.slice(0, 6000) }, photos);
    return enjoyDomain.call("modelMenu", { result, units: currencies });
  }

  // Pass reviewed data through the same editor, translation layers and catalog
  // transaction as Vision. Only the synchronous rebuild consumes these rows.
  let incoming = null;
  const bindNormally = window.bindLayers;
  window.bindLayers = function (form, source, seeds) {
    const rows = incoming;
    if (!rows || !form.closest("#reviewMenu"))
      return bindNormally(form, source, seeds);
    const fields = [...form.querySelectorAll("fieldset")];
    form.querySelector(".layerTools select").value = "zh";
    fields.forEach((field, index) => {
      const row = rows[index];
      field.elements.raw.value = row.raw;
      field.elements.price.value = row.price ?? "";
      field.elements.group.value = row.group;
      seeds[index] = { ...row, translations: { zh: row.cn } };
      field.insertAdjacentHTML(
        "beforeend",
        `<label>菜单注明的食材<input name="readIngredients" value="${esc(row.ingredients)}"></label>
        <label>菜品说明（AI 整理，请核对）<input name="readDescription" value="${esc(row.description)}"></label>`,
      );
    });
    const read = bindNormally(form, source, seeds);
    return (field) => ({
      ...read(field),
      ingredients: field.elements.readIngredients.value.trim(),
      description: field.elements.readDescription.value.trim(),
      modelReviewed: true,
    });
  };

  // Retain the source only for the lifetime of this scan. Re-encode on demand
  // to keep small print legible without sending camera metadata.
  const scanFiles = new WeakMap();
  const arrangeNormally = window.arrangePreview;
  window.arrangePreview = function (form, settings) {
    arrangeNormally(form, settings);
    const body = form.querySelector(".previewBody");
    const status = document.createElement("output");
    status.setAttribute("role", "status");
    const panel = document.createElement("div");
    panel.className = "localRead";
    const review = document.createElement("div");
    const actions = document.createElement("div");
    actions.className = "reviewActions";
    form.append(actions);
    form.addEventListener(
      "submit",
      (event) => {
        if (!form.classList.contains("checkingMenu")) return;
        event.preventDefault();
        event.stopImmediatePropagation();
      },
      true,
    );
    function leaveReview() {
      form.classList.remove("checkingMenu");
      actions.replaceChildren();
      review.replaceChildren();
      status.value = "";
      body.scrollTop = 0;
    }
    const button = control("用本机模型核对菜单", async () => {
      const raw = form.querySelector("#rawMenu");
      const files = scanFiles.get(d.querySelector("#menuPhoto")) || [];
      let edited = false;
      const markEdited = (event) => {
        if (!panel.contains(event.target)) edited = true;
      };
      form.addEventListener("input", markEdited);
      button.disabled = true;
      review.replaceChildren();
      status.value = "正在核对原文、译名、分类和单价…";
      try {
        const photos = await Promise.all(
          files.map((file) => dishPhoto(file, 1500)),
        );
        const { rows, unit } = await understandMenu(raw.value, photos);
        if (!form.isConnected || !d.open) return;
        if (!rows.length) {
          status.value = "没有识别到菜品，仍可编辑原菜单。";
          return;
        }
        form.classList.add("checkingMenu");
        body.scrollTop = 0;
        status.value =
          "识别到 " +
          rows.length +
          " 项" +
          (unit ? " · " + unit : "") +
          "。取消勾选标题或重复项，下一步可修改菜名和价格。";
        if (photos.length) {
          const originals = document.createElement("details");
          originals.innerHTML = "<summary>对照菜单原图</summary>";
          for (const url of photos) {
            const image = new Image();
            image.src = url;
            image.alt = "菜单原图";
            originals.append(image);
          }
          review.append(originals);
        }
        const list = document.createElement("div");
        list.className = "reviewChoices";
        list.innerHTML = rows
          .map(
            (row) => `<label><input type=checkbox checked>
          <span><b>${esc(row.cn || row.raw)}</b><small>${esc(row.raw)} · ${row.group}</small></span>
          <strong>${row.price ?? "待核价"}</strong></label>`,
          )
          .join("");
        const checked = () =>
          rows.filter(
            (_, i) => list.children[i].querySelector("input").checked,
          );
        const use = control("采用所选", () => {
          const selected = checked();
          if (!selected.length) return;
          if (edited && !confirm("采用后会替换刚修改的菜品，继续吗？")) return;
          const branch = form.elements.branch?.value;
          const store = branch === undefined ? s : Number(branch);
          if (unit && branch !== "" && currency(store) !== unit) {
            status.value = "菜单币种与门店不同，请先核对门店。";
            return;
          }
          if (unit && branch === "") form.elements.money.value = unit;
          raw.value = selected
            .map((row) => row.raw + (row.price == null ? "" : " " + row.price))
            .join("\n");
          incoming = selected;
          try {
            form.querySelector("#parseMenu").click();
          } finally {
            incoming = null;
          }
        });
        use.className = "blue";
        const updateCount = () => {
          const count = checked().length;
          use.disabled = !count;
          use.textContent = "采用所选（" + count + "）";
        };
        list.onchange = updateCount;
        updateCount();
        review.append(list);
        actions.append(control("保留原预览", leaveReview), use);
      } catch {
        leaveReview();
        status.value = "模型未能整理菜单。原预览已保留，可直接修改后保存。";
      } finally {
        form.removeEventListener("input", markEdited);
        button.disabled = false;
      }
    });
    if (incoming)
      status.value =
        "已采用本机识别结果。点菜名可修改食材、分类和价格，过敏原请向门店确认。";
    panel.append(button, status, review);
    body.prepend(panel);
    // Match credited menu photographs in the same preview that will be saved.
    const refresh = form.refreshPaper;
    form.refreshPaper = () => {
      refresh();
      let generated = false;
      for (const tile of form.querySelectorAll(".paperDish")) {
        const row = tile.editor;
        if (!row) continue;
        const raw = row.layer.raw.value.trim(),
          cn = row.layer.input.value.trim();
        const art = publicArt({ raw, cn });
        if (!art) {
          generated ||= !!row.layer.image;
          continue;
        }
        const img = document.createElement("img");
        img.src = art.url;
        img.alt = art.label;
        tile.querySelector(".paperPhoto").replaceChildren(img);
        tile.querySelector("small").textContent = [
          cn && cn !== raw ? raw : "",
          art.label,
        ]
          .filter(Boolean)
          .join(" · ");
      }
      const grid = form.querySelector(".paperGrid");
      if (grid.querySelector("img")) grid.classList.remove("textMenu");
      form.querySelector(".paperCredit").hidden = !generated;
    };
    form.refreshPaper();
  };

  // If Vision finds no lines, use the original photo on the same loopback service.
  const device = window.api;
  window.api = async function (action, body) {
    const scan = d.querySelector("#menuPhoto");
    if (action !== "read" || !scan) return device(action, body);
    const blocks = await device(action, body).catch(() => []);
    if (blocks.length) {
      scanFiles.set(scan, [...(scanFiles.get(scan) || []), body]);
      return blocks;
    }
    const photo = await dishPhoto(body, 1400);
    const { rows } = await understandMenu("", [photo]);
    if (rows.length)
      scanFiles.set(scan, [...(scanFiles.get(scan) || []), body]);
    return rows.map((row, i) => ({
      text: row.raw + (row.price == null ? "" : " " + row.price),
      confidence: 0,
      x: 0,
      y: 1 - i / (rows.length + 1),
      height: 0.001,
    }));
  };

  // A reference belongs to a dish name, not to every future edit of that row.
  const normalize = (name) =>
    String(name || "")
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[\s·-]+/g, "");
  const artByName = new Map();
  for (const row of Object.values(sgMenuData.menus).flat()) {
    if (!row.art || !sgMenuData.credits[row.art]) continue;
    for (const name of [row.raw, row.cn])
      if (name) artByName.set(normalize(name), row.art);
  }
  const originalArt = window.publicArt;
  window.publicArt = function (dish) {
    if (!dish) return null;
    const saved = dish.referencePhoto;
    if (
      saved?.raw === dish.raw &&
      /^data:image\/jpeg;base64,[a-z0-9+/]+=*$/i.test(saved.url) &&
      saved.page?.startsWith("https://commons.wikimedia.org/wiki/")
    ) {
      return { url: saved.url, credit: saved, label: "同类参考图" };
    }
    const original = originalArt(dish);
    if (original) return original;
    const key =
      artByName.get(normalize(dish.raw)) || artByName.get(normalize(dish.cn));
    return key
      ? {
          key,
          url: "sg-" + key + ".jpg",
          credit: sgMenuData.credits[key],
          label: "同类参考图",
        }
      : null;
  };
  window.imageFor = (dish) =>
    dish.photo || publicArt(dish)?.url || dish.generatedImage || "";
  const savedMenu = window.savedPaper;
  window.savedPaper = function () {
    savedMenu();
    const ids = menu();
    const grid = d.querySelector(".paperGrid");
    grid.querySelectorAll(".paperDish").forEach((button, index) => {
      const dish = dishInfo(ids[index]);
      const art = publicArt(dish);
      if (!art || dish.photo) return;
      paperDish(
        button,
        dish.raw,
        dish.cn,
        dish.price,
        currency(),
        art.url,
        false,
        [art.label, dish.ingredients].filter(Boolean).join(" · "),
      );
    });
    grid.classList.toggle("textMenu", !grid.querySelector("img"));
    d.querySelector(".paperCredit").hidden = !ids.some((id) => {
      const dish = dishInfo(id);
      return dish.generatedImage && !dish.photo && !publicArt(dish);
    });
  };
  const oldLabel = window.imageLabel;
  window.imageLabel = (dish) =>
    !dish.photo && publicArt(dish) ? publicArt(dish).label : oldLabel(dish);
  const oldDish = window.dish;
  window.dish = (id) => {
    const dish = dishInfo(id),
      html = oldDish(id);
    return !dish.photo && publicArt(dish)
      ? html.replace(">AI 示意</span>", ">参考图</span>")
      : html;
  };
  const oldSource = window.sourceDetail;
  window.sourceDetail = (id) => {
    const dish = dishInfo(id),
      art = publicArt(dish);
    const html = oldSource(id);
    if (dish.photo || !art || (!dish.referencePhoto && originalArt(dish)))
      return html;
    return html + credit(art.credit);
  };
  function credit(item) {
    const license = /^https:\/\/creativecommons\.org\//.test(item.link)
      ? external(item.link, item.license)
      : esc(item.license);
    return `<details><summary>图片来源与许可</summary><p>${esc(item.author)} · 缩略图</p>${license}${external(item.page, "查看原作")}</details>`;
  }
  function saveReference(id, original, choice, status) {
    try {
      mutateCatalog((data) => {
        const row = data.dishes[id - 8];
        if (
          row.raw !== original.raw ||
          row.store !== original.store ||
          row.photo
        )
          throw Error();
        if (choice) row.referencePhoto = { ...choice, raw: row.raw };
        else delete row.referencePhoto;
      });
      meal();
      inspectDish(id);
    } catch {
      status.value = "保存失败，请检查存储空间或重新打开菜品。";
    }
  }
  const inspect = window.inspectDish;
  window.inspectDish = function (id) {
    inspect(id);
    const dish = dishInfo(id),
      body = d.querySelector(".dishBody");
    if (!body || id < 8 || dish.photo) return;
    if (dish.modelReviewed && dish.description) {
      const note = document.createElement("small");
      note.textContent = "菜品说明由本机模型整理，请向店员核对。";
      body.append(note);
    }
    const panel = document.createElement("details");
    panel.className = "photoLookup";
    panel.innerHTML = `<summary>找实拍参考图</summary><p>仅将搜索词发送给 Wikimedia Commons。图片由本机模型比对，可能来自其他餐厅。</p>
      <input aria-label="图片搜索词" maxlength="100" value="${esc(dish.raw)}"><output role="status"></output><div></div>`;
    const input = panel.querySelector("input"),
      status = panel.querySelector("output"),
      list = panel.querySelector("div");
    const search = control("搜索照片", async () => {
      if (!input.value.trim()) {
        input.focus();
        return;
      }
      list.replaceChildren();
      search.disabled = true;
      status.value = "正在查找有来源的照片…";
      try {
        const photos = await api("dishReferences", {
          name: input.value.trim(),
        });
        if (!photos.length) {
          status.value = "没有找到可用照片，试试其他菜名。";
          return;
        }
        status.value = "正在比对照片，也可以直接选择。";
        const cards = photos.map((item) => {
          const card = document.createElement("section");
          card.innerHTML = `<img class=detailPhoto src="${esc(item.url)}" alt="候选参考图">${credit(item)}`;
          card.append(
            control("选作参考图", () => saveReference(id, dish, item, status)),
          );
          list.append(card);
          return card;
        });
        try {
          const answer = await infer(
            "photo",
            { dish: dish.raw, translation: dish.cn },
            photos.map((x) => x.url),
          );
          const match = cards[Number(answer.index) - 1];
          if (match) list.prepend(match);
          status.value = match
            ? "本机模型认为第一张最接近，请核对。"
            : "没有明确匹配，请自行核对。";
        } catch {
          status.value = "本机未完成比对，请自行选择。";
        }
      } catch {
        status.value = "暂时无法获取照片，请稍后重试。";
      } finally {
        search.disabled = false;
      }
    });
    status.before(search);
    if (dish.referencePhoto)
      panel.append(
        control("移除所选参考图", () => saveReference(id, dish, null, status)),
      );
    body.append(panel);
  };
})();
