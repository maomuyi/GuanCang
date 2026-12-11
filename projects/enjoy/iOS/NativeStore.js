// Installed before the page reads its first record. The synchronous delegate
// preserves read-after-write semantics for the existing event handlers.
(() => {
  const call = (op, payload) => {
    const response = window.prompt(
      "ENJOY.local.v1",
      JSON.stringify({ op, ...payload }),
    );
    if (response === null) throw new Error("本机数据操作失败");
    return JSON.parse(response);
  };
  const read = (storage) =>
    Object.fromEntries(
      Array.from({ length: storage.length }, (_, i) => storage.key(i)).map(
        (k) => [k, storage.getItem(k)],
      ),
    );
  const legacy = window.localStorage,
    temporary = window.sessionStorage;
  let records, session;
  try {
    records = new Map(
      Object.entries(
        call("load", {}) ?? call("open", { values: read(legacy) }),
      ),
    );
    session = new Map(
      Object.entries(call("sessionOpen", { values: read(temporary) })),
    );
  } catch {
    // Never fork into stale browser data if the native document cannot open.
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("本机资料暂不可用");
      },
    });
    addEventListener(
      "DOMContentLoaded",
      () => alert("无法打开本机资料，请重新启动应用。原资料未被覆盖。"),
      { once: true },
    );
    return;
  }
  function commitJournal(fields) {
    const result = call("commitJournal", fields);
    if (result.conflict) throw Error("conflict");
    records.set("meals", result.raw);
    legacy.removeItem("meals");
    return JSON.parse(result.raw);
  }
  function commitRestore(token, keys) {
    call("commitRestore", { token });
    // The page reloads immediately. The native document is authoritative.
    // Legacy cleanup is best effort after a successful atomic commit.
    for (const key of keys) {
      try { legacy.removeItem(key); } catch {}
    }
  }
  function replaceKeys(keys, entries) {
    const next = new Map(records);
    for (const k of keys) next.delete(k);
    for (const [k, v] of entries) if (v != null) next.set(k, v);
    call("replace", { values: Object.fromEntries(next) });
    records.clear();
    for (const [k, v] of next) records.set(k, v);
    for (const k of keys) legacy.removeItem(k);
  }
  function storage(values, old, operation) {
    function write(key, value) {
      key = String(key);
      if (value !== null && values.get(key) === value) return;
      call(operation, { key, value });
      if (value === null) values.delete(key);
      else values.set(key, value);
      // Retire a stale legacy value only after its replacement has committed.
      old.removeItem(key);
    }
    const methods = {
      getItem: (key) => values.get(String(key)) ?? null,
      setItem: (key, value) => write(key, String(value)),
      removeItem: (key) => write(key, null),
      clear() {
        if (values === records) replaceKeys([...values.keys()], []);
        else for (const key of [...values.keys()]) write(key, null);
        old.clear();
      },
      key: (i) => Array.from(values.keys())[i] ?? null,
    };
    return new Proxy(Object.create(null), {
      get: (_, k) =>
        k === "length"
          ? values.size
          : Object.hasOwn(methods, k)
            ? methods[k]
            : values.get(k),
      set: (_, k, v) => {
        methods.setItem(k, v);
        return true;
      },
      deleteProperty: (_, k) => {
        methods.removeItem(k);
        return true;
      },
      has: (_, k) =>
        values.has(k) || Object.hasOwn(methods, k) || k === "length",
      ownKeys: () => Array.from(values.keys()),
      getOwnPropertyDescriptor: (_, k) =>
        values.has(k)
          ? {
              configurable: true,
              enumerable: true,
              value: values.get(k),
              writable: true,
            }
          : undefined,
    });
  }
  Object.defineProperty(window, "localStorage", {
    value: storage(records, legacy, "write"),
  });
  Object.defineProperty(window, "sessionStorage", {
    value: storage(session, temporary, "sessionWrite"),
  });
  Object.defineProperty(window, "enjoyDomain", {
    value: { call, replaceKeys, commitJournal, commitRestore },
  });
})();
