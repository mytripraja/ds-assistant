var DSRuntime = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key2 of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key2) && key2 !== except)
          __defProp(to, key2, { get: () => from[key2], enumerable: !(desc = __getOwnPropDesc(from, key2)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // apps/web/src/index.mjs
  var index_exports = {};
  __export(index_exports, {
    allowProposals: () => allowProposals,
    calls: () => calls,
    cancelReview: () => cancelReview,
    commit: () => commit,
    compactRecords: () => compactRecords,
    contextSlice: () => contextSlice,
    pushSchedule: () => pushSchedule,
    review: () => review,
    topicRows: () => topicRows,
    verifyRecord: () => verifyRecord
  });

  // apps/web/src/shell/index.mjs
  var pending;
  function cancelReview() {
    pending?.(false);
  }
  function review(message) {
    if (locked || pending) return Promise.resolve(false);
    return new Promise((resolve) => {
      const view = page, thread = threadId, version = revision;
      const panel = document.createElement("section");
      panel.id = "ds-review";
      panel.className = "card";
      panel.setAttribute("aria-label", "Review request");
      panel.style.cssText = "position:fixed;z-index:10000;bottom:1rem;left:50%;transform:translateX(-50%);width:min(92vw,36rem);max-height:50dvh;overflow:auto;background:var(--panel,#20253a);color:var(--text,#fff);padding:16px;box-shadow:0 8px 40px #0006;border-radius:16px";
      const details = document.createElement("p");
      details.style.cssText = "white-space:pre-wrap;overflow-wrap:anywhere;max-height:28dvh;overflow:auto";
      details.textContent = message;
      panel.append(details);
      const escape = (e) => {
        if (e.key === "Escape") finish(false);
      };
      const hide = () => {
        if (document.hidden) finish(false);
      };
      const finish = (ok) => {
        if (pending !== finish) return;
        pending = null;
        panel.remove();
        document.removeEventListener("keydown", escape);
        document.removeEventListener("visibilitychange", hide);
        document.removeEventListener("input", cancelReview);
        resolve(ok && !locked && view === page && thread === threadId && version === revision);
      };
      pending = finish;
      for (const label of ["Confirm", "Cancel"]) {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = label;
        b.onclick = () => finish(label === "Confirm");
        panel.append(b);
      }
      document.addEventListener("input", cancelReview);
      document.addEventListener("keydown", escape);
      document.addEventListener("visibilitychange", hide);
      document.body.append(panel);
      panel.querySelector("button:last-child").focus({ preventScroll: true });
    });
  }

  // packages/contracts/dsTools.json
  var dsTools_default = [
    {
      type: "function",
      function: {
        name: "propose_task_reminder",
        description: "Propose a single task or reminder card (Confirm/Edit/Cancel) for Tasks, Domains, Vehicle, Rent, Solar, or Billing. Call once per distinct reminder time.",
        parameters: {
          type: "object",
          properties: {
            title: {
              type: "string",
              description: "Short action title, e.g. 'Buy birthday gift' or 'Renew deepusiva.com'."
            },
            date: {
              type: "string",
              description: "ISO date YYYY-MM-DD in Asia/Kolkata timezone."
            },
            time: {
              type: "string",
              description: "24-hour time HH:MM (e.g. '12:00', '16:00'). Omit if untimed."
            },
            module: {
              type: "string",
              enum: [
                "tasks",
                "domains",
                "vehicle",
                "rent",
                "solar",
                "billing"
              ]
            },
            sync_google_calendar: {
              type: "boolean",
              description: "True if the user asks to add it to Calendar."
            },
            notes: {
              type: "string",
              description: "Optional short details."
            }
          },
          required: [
            "title",
            "date",
            "module"
          ]
        }
      }
    },
    {
      type: "function",
      function: {
        name: "propose_planner_event",
        description: "Propose an event or function card for the Planner module.",
        parameters: {
          type: "object",
          properties: {
            event_name: {
              type: "string"
            },
            date: {
              type: "string",
              description: "ISO date YYYY-MM-DD."
            },
            time: {
              type: "string",
              description: "24-hour time HH:MM."
            },
            notes: {
              type: "string"
            }
          },
          required: [
            "event_name",
            "date"
          ]
        }
      }
    },
    {
      type: "function",
      function: {
        name: "propose_note",
        description: "Propose saving a quick note or permanent notepad entry.",
        parameters: {
          type: "object",
          properties: {
            content: {
              type: "string"
            },
            date: {
              type: "string",
              description: "ISO date YYYY-MM-DD."
            },
            permanent: {
              type: "boolean",
              description: "True for permanent Notepad; false for 24-hour Quick Note."
            }
          },
          required: [
            "content",
            "permanent"
          ]
        }
      }
    },
    {
      type: "function",
      function: {
        name: "get_records",
        description: "Read live encrypted records from the user's local/synced vault to answer questions about tasks, planner events, notes, domains, vehicles, rent, solar, or billing.",
        parameters: {
          type: "object",
          properties: {
            module: {
              type: "string",
              enum: [
                "all",
                "tasks",
                "planner",
                "notes",
                "domains",
                "vehicle",
                "rent",
                "solar",
                "billing"
              ]
            },
            date: {
              type: "string",
              description: "Optional ISO date YYYY-MM-DD filter."
            },
            query: {
              type: "string",
              description: "Optional keyword filter."
            }
          },
          required: [
            "module"
          ]
        }
      }
    }
  ];

  // packages/contracts/index.mjs
  function validated(name, args) {
    const schema = dsTools_default.find((t) => t.function.name === name)?.function.parameters;
    if (typeof args === "string") args = JSON.parse(args);
    if (!schema || !args || typeof args !== "object" || Array.isArray(args) || schema.required.some((k) => !Object.hasOwn(args, k))) throw Error("Invalid call");
    for (const [key2, value] of Object.entries(args)) {
      const rule = schema.properties[key2];
      if (!Object.hasOwn(schema.properties, key2) || typeof value !== rule.type || rule.enum && !rule.enum.includes(value)) throw Error("Invalid argument");
      if (typeof value === "string" && (value.length > 850 || schema.required.includes(key2) && !value.trim())) throw Error("Invalid text");
      if (key2 === "date" && (!/^\d{4}-\d\d-\d\d$/.test(value) || new Date(value).toISOString().slice(0, 10) !== value)) throw Error("Invalid date");
      if (key2 === "time" && !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) throw Error("Invalid time");
    }
    return { name, args };
  }

  // apps/web/src/orchestrator/index.mjs
  function allowProposals(text) {
    return !/^(?:(?:hey ds|hi|hello)[, ]+)?(?:what|which|when|how|why|who|where|show|list|tell me|explain|do you|are you)\b/i.test(text) && !/\b(?:don't|do not|never|cancel)\b/i.test(text) && /\b(?:create|add|save|schedule|remind|set|book|plan|note|remember|organize|arrange|put|log|pencil|jot|record|write|register|need to|want to)\b/i.test(text);
  }
  function calls(list = [], readOnly = false) {
    if (!Array.isArray(list) || list.length > 12) throw Error("Invalid tool list");
    return list.map((c) => validated(c.name, c.args)).filter((c) => !readOnly || c.name === "get_records");
  }

  // apps/web/src/memory/index.mjs
  function compactRecords(rows, limit = 2800) {
    const out = [];
    for (const row of rows) {
      if (out.length === 16 || new TextEncoder().encode(JSON.stringify([...out, row])).length > limit) break;
      out.push(row);
    }
    return out;
  }
  function topicRows(question, rows) {
    const ignored = new Set("what about your know which where when does have tell that this from with show tasks task reminders reminder tomorrow today please more".split(" "));
    const words = [...new Set(question.toLowerCase().match(/[a-z0-9]{3,}/g) || [])].filter((w) => !ignored.has(w));
    return rows.map((row) => {
      const title = row.title.toLowerCase().match(/[a-z0-9]+/g) || [];
      const score = words.reduce((n, w) => n + (title.includes(w) ? 3 : row.module.replace(/s$/, "") === w.replace(/s$/, "") ? 1 : 0), 0);
      return { row, score };
    }).filter((x) => x.score).sort((a, b) => b.score - a.score).slice(0, 6).map((x) => x.row);
  }
  function contextSlice(question, rows, usual, today, tomorrow) {
    const date = /\btomorrow\b/i.test(question) ? tomorrow : /\btoday\b/i.test(question) ? today : null;
    const scope = date ? rows.filter((r) => r.date === date || r.module === "routines") : rows;
    const matches = topicRows(question, scope);
    const agenda = /\b(priorities|overview|briefing|agenda|plans?|upcoming|day|schedule|deadlines?|summary|summarize)\b/i.test(question);
    const tasks = /\b(tasks?|reminders?)\b/i.test(question);
    const extra = date ? scope : agenda ? usual : tasks ? usual.filter((r) => r.module === "tasks") : [];
    return compactRecords([.../* @__PURE__ */ new Set([...matches, ...extra])]);
  }

  // apps/web/src/state/index.mjs
  async function commit(snapshot) {
    let iv = crypto.getRandomValues(bytes(12));
    let cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, snapshot);
    if (localStorage.ds !== revision) throw Error("Vault changed in another tab. Close duplicate tabs and reload after backing up.");
    let record = JSON.stringify({ iv: [...iv], cipher: [...bytes(cipher)], salt: [...salt] });
    localStorage.ds = record;
    if (localStorage.ds !== record) throw Error("Vault storage verification failed.");
    revision = record;
    localStorage.removeItem("daybook");
    planSync();
    return true;
  }

  // apps/web/src/execution/index.mjs
  async function verifyRecord(same) {
    const deadline = Date.now() + 15e3;
    while (syncBusy && !locked && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 100));
    if (!await syncNow() || locked) throw Error(syncDetail || "Sync still pending. Finish any active recording or edit, then retry in Devices.");
    try {
      const { etag, payload } = await api("vault");
      if (!etag || !payload || locked) throw Error("Missing receipt.");
      const snapshot = await decryptCloud(await sealKey(syncRoot, un64(payload.salt)), payload);
      if (!snapshot.records.some(same)) throw Error("Vault does not contain the saved record.");
    } catch (e) {
      diagnostic(e.endpoint || e.status ? "Verify save" : "Verify save \xB7 GET /api/vault \xB7 HTTP 200", e);
      statusText("Sync incomplete \xB7 open Devices");
      throw Error(syncDetail);
    }
    return "confirmed";
  }

  // apps/web/src/pulse/index.mjs
  async function pushSchedule(tag) {
    if (!data.some((r) => r.kind === "PushConfig") || !tag || locked) return;
    const times = pushTimes(), receipt = JSON.stringify([day, times]);
    if (pushReceipt === receipt) return;
    try {
      const result = await api("push", "POST", { action: "schedule", etag: tag, times });
      if (!result.ok) throw Error("Missing schedule receipt");
      pushReceipt = receipt;
      pushNotice(result.devices ? "Schedule verified \xB7 " + result.devices + " device(s)" + (result.lastFailure ? " \xB7 Last delivery issue " + new Date(result.lastFailure).toLocaleString() : "") : "No active push devices");
    } catch (e) {
      pushNotice("Schedule not verified. " + e.message);
      diagnostic("Schedule notifications", e);
      statusText("Reminder sync failed");
      return false;
    }
  }
  return __toCommonJS(index_exports);
})();
