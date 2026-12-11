// iOS only. Keep the current page model and controls as adapters. The Swift
// core owns calculations, OCR reading order and unambiguous price matches.
(() => {
  const device = window.api;
  const lines = new WeakMap();
  const originalLines = window.readLines;
  window.api = async (action, body) => {
    const result = await device(action, body);
    if (action === "read") {
      // Vision already assembled the lines before crossing the bridge.
      // Only model-generated blocks need a separate ordering pass.
      lines.set(
        result,
        result.readingOrder ?? (await device("mealLines", { blocks: result })),
      );
    }
    return result;
  };
  // Directly supplied blocks (e.g. an older in-memory import) have no native result.
  window.readLines = (blocks) => lines.get(blocks) ?? originalLines(blocks);

  function mealInput(ids) {
    return {
      people: Number(n),
      currency: currency(),
      budget: Number(budget) || null,
      dishes: ids.map((i) => ({
        name: food[i][0],
        price: food[i][2] ?? null,
        quantity: qty(i),
        servings: Number(dishInfo(i).serves) || null,
        group: groups[i] || "",
        traits: traits(i),
      })),
    };
  }
  // Reuse the same assessment for dish details, swaps and alternative tables.
  window.assess = (ids) =>
    window.enjoyDomain.call("mealEstimate", {
      meal: mealInput(ids),
      fees: { tax: 0, service: 0, compound: false, unit: "", rate: 0 },
    }).notes;
  window.checkTable = function () {
    const store = s,
      saved = drafts[store]?.fees || {},
      meal = mealInput(table);
    show(`<h2>这一桌够吗？</h2><p id="mealSummary"></p>
      <button onclick="comparePlans(3)">少点一些</button> <button onclick="comparePlans(6)">再加一道</button>
      <h3>估算实付</h3><form id="feesForm">
      <label>税率 %<input type="number" min="0" step="any" name="tax"></label>
      <label>服务费 %<input type="number" min="0" step="any" name="service"></label>
      <label><input type="checkbox" name="compound">服务费也计税</label>
      <label>换算币种<select name="unit"></select></label>
      <label>每 1 ${esc(meal.currency)} 可兑换多少（自行填写）<input type="number" min="0" step="any" name="rate"></label>
      <output aria-live="polite"></output></form><small>按已知小计和手填费率估算，实际以账单为准。</small>`);
    const form = d.querySelector("#feesForm"),
      fields = form.elements;
    const summary = d.querySelector("#mealSummary"),
      output = form.querySelector("output");
    for (const name of ["tax", "service"])
      fields[name].value = saved[name] || 0;
    fields.compound.checked = !!saved.compound;
    fields.rate.value = saved.rate || "";
    for (const unit of currencies)
      fields.unit.add(
        new Option(unit, unit, false, unit === (saved.unit || "CNY")),
      );
    let revision = 0,
      rendered = false;
    form.oninput = async () => {
      const current = ++revision;
      const values = Object.fromEntries(new FormData(form));
      if (drafts[store]) {
        drafts[store].fees = values;
        sessionStorage.tables = JSON.stringify(drafts);
      }
      try {
        const result = await device("mealEstimate", {
          meal,
          fees: {
            tax: Math.max(0, Number(values.tax)),
            service: Math.max(0, Number(values.service)),
            compound: fields.compound.checked,
            unit: values.unit,
            rate: Math.max(0, Number(values.rate)),
          },
        });
        if (current !== revision) return;
        if (!rendered) {
          summary.textContent = result.summary;
          summary.after(
            ...result.notes.map((text) => {
              const p = document.createElement("p");
              p.textContent = text;
              return p;
            }),
          );
          rendered = true;
        }
        output.value = result.payment;
      } catch {
        if (current === revision)
          output.value = "暂时无法估算，请检查金额和费率。";
      }
    };
    form.oninput();
  };

  window.wirePriceScan = function (form, ids) {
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
    apply.onclick = async () => {
      const source = text.value;
      const dishes = ids.map((id) => ({
        id,
        names: food[id].slice(0, 2).map((x) => x || ""),
        multipleSizes: !!reference(dishInfo(id))?.row.sizes,
      }));
      const before = ids.map((_, i) => form.elements["p" + i].value);
      apply.disabled = true;
      try {
        const matches = await device("mealPrices", { text: source, dishes });
        if (!form.isConnected || !d.open) return;
        if (
          text.value !== source ||
          before.some((v, i) => form.elements["p" + i].value !== v)
        ) {
          out.value = "内容已修改，请重新匹配。";
          return;
        }
        for (const { id, price } of matches) {
          const field = form.elements["p" + ids.indexOf(id)];
          field.value = price;
          field.closest("label").classList.add("matchedPrice");
        }
        out.value = `预填 ${matches.length} 道。重名、多个规格和无法对应的行已跳过。请核对下方标记的价格，再保存。`;
      } catch {
        out.value = "匹配失败，请重试。";
      } finally {
        apply.disabled = false;
      }
    };
  };
})();
