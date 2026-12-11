// Existing controls and the model assistant call these functions synchronously.
// Only pass the current decision inputs, never menu photos or private notes.
(() => {
  const domain = window.enjoyDomain;
  if (!domain) return;
  const state = () => ({ table, locks, offer: !!offerPlan, counts });
  function install(next) {
    table = next.table;
    locks = next.locks;
    offerPlan = next.offer;
    counts = next.counts;
    meal();
  }
  function update(action) {
    const before = state();
    const {
      state: next,
      token,
      depth,
    } = domain.call("order", {
      state: before,
      action,
      previous: undo.at(-1)?.[0] || null,
    });
    if (!token) return;
    if (action.kind !== "quantity")
      document.querySelector("#toast")?.replaceChildren();
    // repeatLast reads the previous locks and the assistant keys its temporary
    // preferences by this entry. The full undo snapshot lives in Swift.
    undo.push([token, locks]);
    if (undo.length > depth) undo.splice(0, undo.length - depth);
    const added = next.table.find((i) => !table.includes(i)),
      removed = table.find((i) => !next.table.includes(i));
    install(next);
    if (action.kind === "quantity") return;
    if (added != null) toast("已加入" + food[added][0], revert);
    else if (removed != null) toast("已移除" + food[removed][0], revert);
    else pulse(document.activeElement?.closest(".ops button"));
  }
  window.change = (next, pins) =>
    update({
      kind: "change",
      table: next,
      locks: pins,
      keepOffer: next === table,
    });
  window.changeQty = (id, delta) => update({ kind: "quantity", id, delta });
  window.replaceDish = (old, id) => update({ kind: "replace", old, id });
  window.dropDish = (id) => update({ kind: "drop", id });
  window.revert = () => {
    if (!undo.length) return;
    const restored = domain.call("undo", { token: undo.at(-1)[0] });
    undo.pop();
    install(restored);
    toast("已撤销");
  };
  window.sameTable = (order, draft) => {
    if (!draft?.table || !order?.table || draft.n !== order.n) return false;
    const identity = (x) => ({
      n: x.n,
      table: x.table,
      counts: { ...x.counts },
    });
    return domain.call("sameTable", {
      order: identity(order),
      draft: identity(draft),
    });
  };
  window.setSize = (i, index) => {
    const x = dishInfo(i),
      choice = reference(x)?.row.sizes?.[+index];
    if (!choice) return;
    try {
      const patch = domain.call("portion", {
        current: x.portion || "",
        target: choice[0],
        price: choice[1],
        notes: x.sizeNotes || {},
        previous: {
          price: x.price ?? null,
          priceNote: x.priceNote || "",
          low: x.low ?? null,
          high: x.high ?? null,
          serves: x.serves ?? null,
        },
      });
      mutateCatalog((c) => {
        const current = c.dishes[i - 8];
        if (JSON.stringify(current) !== JSON.stringify(x)) throw Error();
        Object.assign(current, patch);
      });
      meal();
      inspectDish(i);
    } catch {
      alert("菜品已变化或本机空间不足，请重新打开核对。");
    }
  };

  // Evaluate the whole menu once per set of inputs, not once per visible row.
  // The model assistant can still overlay its temporary exclusions and scores.
  let cached, previousCatalog, previousLogs, previousKey;
  function policy(id) {
    const p = prefs(),
      day = [todayLocal(), sessionStorage.phoneDay || ""].sort().pop();
    const blocked = Object.entries(drafts)
      .filter(([, v]) => v?.blocked?.length)
      .map(([id, v]) => [id, v.blocked]);
    const signature = JSON.stringify([s, day, time, avoid, p, blocked]);
    if (
      catalog !== previousCatalog ||
      logs !== previousLogs ||
      signature !== previousKey
    ) {
      cached = domain.call("policy", {
        items: food.map((_, id) => ({
          id,
          traits: traits(id),
          period: dishInfo(id).period || "",
          until: dishInfo(id).until || "",
          blocked: !!drafts[dishInfo(id).store ?? s]?.blocked?.includes(id),
        })),
        visits: logs.map((x) => ({
          date: x.date,
          table: x.table,
          ratings: { ...x.ratings },
          liked: x.liked || [],
        })),
        likes: p.likes || [],
        tastes,
        avoid: [avoid, p.avoid].filter(Boolean).join(" "),
        dislike: p.dislike || "",
        day,
        hour: parseInt(time, 10) || 0,
      });
      previousCatalog = catalog;
      previousLogs = logs;
      previousKey = signature;
    }
    return (
      cached[id] || {
        allowed: false,
        available: false,
        score: 0,
        why: "",
        repeatScore: 0,
      }
    );
  }
  window.allowed = (id) => policy(id).allowed;
  window.availableForPlan = (id) => policy(id).available;
  window.fit = (id) => {
    const { score, why } = policy(id);
    return { score, why };
  };
  window.repeatScore = (id) => policy(id).repeatScore;
  window.openShop = function (id) {
    dishQuery = "";
    let added = false;
    try {
      added = attachMenu(id);
    } catch {
      alert("本机空间不足，未能载入分店菜单。请先备份资料。");
    }
    navigate("shop", id);
    window.discoveryY = scrollY;
    mode = "table";
    category = "全部";
    s = id;
    undo = [];
    const prior = drafts[id],
      ids = prior?.table || [];
    const result = domain.call("resume", {
      prior: prior
        ? {
            table: ids,
            locks: prior.locks || [],
            offer: !!prior.offerPlan,
            counts: { ...prior.counts },
          }
        : null,
      items: ids.map((i) => ({
        id: i,
        allowed: allowed(i),
        available: !personal(id) || availableForPlan(i),
        price: food[i]?.[2] ?? null,
      })),
      conditionsChanged: prior?.conditions !== planConditions(),
      menuAdded: !!added,
      pricesChanged:
        prior?.prices !== JSON.stringify(ids.map((i) => food[i]?.[2])),
      partyChanged: prior?.n !== n,
      budget: (+budget || 0) * n,
    });
    counts = result.state.counts;
    locks = result.state.locks;
    offerPlan = result.state.offer;
    table = result.replan ? plan() : result.state.table;
    meal();
  };
  function recommend(style, anchor, sample) {
    const fixed = [...new Set(style === 6 ? table : locks)].filter(allowed);
    const active = new Set(menu().filter((i) => sample || eligible(i)));
    const ids = [...new Set([...active, ...fixed, ...table])].filter(
      (i) => food[i],
    );
    return domain.call("recommend", {
      style,
      sample,
      people: +n,
      store: s,
      main: mains[s] ?? null,
      budget: +budget || 0,
      goal: goal || "",
      focus: focusMeal || "",
      fixed,
      old: table,
      tastes,
      liked: [...new Set(logs.flatMap((x) => x.table))],
      anchor: anchor?.table || [],
      reference: anchor?.table.map((i) => traits(i)) || [],
      items: ids.map((id) => ({
        id,
        group: groups[id] || "",
        traits: traits(id),
        price: food[id][2] ?? null,
        servings: +dishInfo(id).serves || 0,
        quantity: qty(id),
        fit: active.has(id) ? fit(id).score : 0,
        repeatScore: sample ? repeatScore(id) : 0,
        taste: taste[id] || "",
        eligible: active.has(id),
      })),
    });
  }
  window.compose = (style = 0, anchor = null) =>
    recommend(+style, anchor, false);
  window.plan = () => (personal(s) ? personalPlan() : recommend(0, null, true));

  window.exportPrivate = () =>
    api("privateBackup", {}).catch(() => alert("无法导出，请重试。"));
  function resetSession() {
    for (const key of ["tables", "conditions", "enjoyInvite", "enjoyCity"])
      sessionStorage.removeItem(key);
    cancelReminder("*");
    location.replace(location.pathname);
  }
  window.erasePrivate = () => {
    if (
      !confirm(
        "永久删除当前设备此版本的 ENJOY 门店、收藏、菜单、照片、偏好和手记？请先导出并关闭其他 ENJOY 页面。",
      )
    )
      return;
    try {
      domain.replaceKeys([...privateKeys, "menuSource"], []);
    } catch {
      alert("清除失败，请重试。");
      return;
    }
    resetSession();
  };
  window.restorePrivate = async (input) => {
    const file = input.files[0],
      out = document.getElementById("restoreStatus");
    input.value = "";
    if (!file) return;
    let data;
    try {
      data = domain.call("prepareRestore", { raw: await file.text(), units: currencies, tastes });
    } catch {
      out.value =
        "文件无效或记录不完整。请选择从数据与权限导出的 ENJOY-private.json。原资料未改动。";
      return;
    }
    if (
      !input.isConnected ||
      !confirm(
        "恢复 " +
          data.places +
          " 家门店、" +
          data.meals +
          " 条手记？将替换本机全部 ENJOY 资料并清空临时配菜。请先导出当前资料并关闭其他 ENJOY 页面。",
      )
    ) {
      domain.call("cancelRestore", { token: data.token });
      return;
    }
    try {
      domain.commitRestore(data.token, [...privateKeys, "menuSource"]);
    } catch {
      out.value = "恢复失败，原资料未改动。";
      return;
    }
    resetSession();
  };
})();
