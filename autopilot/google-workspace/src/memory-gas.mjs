// An in-memory Apps Script runtime: a stand-in for the services Code.gs uses (only the methods it calls, with the same names and return shapes as
// the Apps Script reference). It runs the built dist/Code.gs in a node:vm context, without the browser globals the engine would
// otherwise find (no TextDecoder, TextEncoder, DecompressionStream or crypto), so the Apps Script fallbacks are what the tests exercise.
import vm from "node:vm";
import { inflateRawSync } from "node:zlib";
import { createHash, randomUUID } from "node:crypto";

const signed = u => Array.from(u, b => (b > 127 ? b - 256 : b));
const unsigned = a => Uint8Array.from(a, b => b & 255);

class Blob {
  constructor(bytes, contentType, name) { this.b = bytes instanceof Uint8Array ? bytes : unsigned(bytes ?? []); this.t = contentType ?? null; this.n = name ?? null; }
  getBytes() { return signed(this.b); }
  getDataAsString(cs) { return Buffer.from(this.b).toString(cs && /utf-?8/i.test(cs) ? "utf8" : "utf8"); }
  setDataFromString(s) { this.b = new Uint8Array(Buffer.from(s, "utf8")); return this; }
  getName() { return this.n; }
  setName(n) { this.n = n; return this; }
  getContentType() { return this.t; }
  getSize() { return this.b.length; }
  copyBlob() { return new Blob(this.b.slice(), this.t, this.n); }
}

// A zip that inflates far beyond its size (a "zip bomb") must not take the process down: each entry and the whole archive are capped.
export const UNZIP_MAX_ENTRY_BYTES = 40 * 1024 * 1024;
export const UNZIP_MAX_TOTAL_BYTES = 80 * 1024 * 1024;
function unzipBytes(b) {
  const u16 = o => b[o] | (b[o + 1] << 8), u32 = o => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
  let eocd = -1;
  for (let i = b.length - 22; i >= 0; i--) if (u32(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("Invalid argument: blob");
  const out = []; let p = u32(eocd + 16), total = 0;
  for (let n = 0; n < u16(eocd + 10); n++) {
    const method = u16(p + 10), csize = u32(p + 20), nlen = u16(p + 28), local = u32(p + 42);
    const name = Buffer.from(b.subarray(p + 46, p + 46 + nlen)).toString("utf8");
    p += 46 + nlen + u16(p + 30) + u16(p + 32);
    if (name.endsWith("/")) continue;
    const start = local + 30 + u16(local + 26) + u16(local + 28), data = b.subarray(start, start + csize);
    const bytes = method === 8 ? new Uint8Array(inflateRawSync(data, { maxOutputLength: UNZIP_MAX_ENTRY_BYTES })) : data.slice();
    if ((total += bytes.length) > UNZIP_MAX_TOTAL_BYTES) throw new Error("Invalid argument: blob (too large once unzipped)");
    out.push(new Blob(bytes, null, name));
  }
  return out;
}

export function makeGas({ me = "owner@example.test", tz = "Asia/Riyadh", engine = null } = {}) {
  let seq = 0; const id = p => `${p}${(++seq).toString(16).padStart(6, "0")}`;
  const state = { labels: {}, threads: [], files: {}, folders: {}, sheets: {}, props: {}, triggers: [], drafts: [], sent: [], log: [], toasts: [], fetches: [] };

  const makeMessage = (thread, { from, to, subject, body, attachments = [], draft = false, messageId, date }) => {
    const m = {
      _id: messageId ?? id("18c"), _from: from, _to: to, _subject: subject, _body: body, _atts: attachments, _draft: draft, _date: date ?? new Date(Date.UTC(2026, 11, 20, 18, 0, seq)),
      getId() { return this._id; }, getFrom() { return this._from; }, getTo() { return this._to; }, getSubject() { return this._subject; }, getDate() { return this._date; },
      getPlainBody() { return this._body; }, isDraft() { return this._draft; }, isInTrash() { return false; }, getThread() { return thread; },
      getAttachments(opts) { return this._atts.map(a => a.copyBlob()); },
      createDraftReply(body) { const d = makeMessage(thread, { from: me, to: this._from, subject: "Re: " + this._subject, body, draft: true }); thread._msgs.push(d); const g = { _id: id("r"), getId() { return this._id; }, getMessage() { return d; } }; state.drafts.push({ id: g._id, to: this._from, body }); return g; },
    };
    return m;
  };
  const makeThread = () => {
    const t = { _id: id("18t"), _msgs: [], _labels: new Set(),
      getId() { return this._id; }, getMessages() { return this._msgs.slice(); }, getPermalink() { return "https://mail.google.com/mail/u/0/#all/" + this._id; },
      getFirstMessageSubject() { return this._msgs[0]?._subject; }, addLabel(l) { this._labels.add(l._name); return this; } };
    state.threads.push(t); return t;
  };
  const label = name => ({ _name: name, getName() { return name; }, getThreads(start, max) { return state.threads.filter(t => t._labels.has(name)).slice(start, start + max); } });

  const GmailApp = {
    getUserLabelByName(n) { return state.labels[n] ?? null; },
    createLabel(n) { return (state.labels[n] = label(n)); },
    // the two searches Code.gs makes: the self-test's exact subject, and the intake rule «has:attachment newer_than:14d {from:a subject:"w" …}»
    search(q, start = 0, max = 500) {
      const brace = /\{([^}]*)\}/.exec(q);
      if (brace) {
        const froms = [...brace[1].matchAll(/from:(\S+)/g)].map(x => x[1].toLowerCase()), words = [...brace[1].matchAll(/subject:"([^"]+)"/g)].map(x => x[1].toLowerCase());
        return state.threads.filter(t => t._msgs.some(x => !x._draft && x._atts.length && (froms.some(f => String(x._from).toLowerCase().includes(f)) || words.some(w => String(x._subject).toLowerCase().includes(w))))).slice(start, start + max);
      }
      const m = /subject:"([^"]+)"/.exec(q); return state.threads.filter(t => !m || t._msgs.some(x => x._subject === m[1]));
    },
    sendEmail(to, subject, body, opts = {}) {
      if (to !== me) throw new Error("fake: Code.gs sent mail to someone other than the account itself: " + to);
      const t = makeThread(); t._msgs.push(makeMessage(t, { from: me, to, subject, body, attachments: (opts.attachments ?? []).map(a => a.copyBlob()) })); state.sent.push({ to, subject, body, html: opts.htmlBody ?? null, name: opts.name ?? null }); return GmailApp;
    },
  };
  // a message arriving from outside (what a customer's supplier would send)
  const deliver = ({ from, subject, body = "", attachments = [], labelName, messageId, date, permalink }) => {
    const t = makeThread(); if (permalink) t.getPermalink = () => permalink;
    t._msgs.push(makeMessage(t, { from, to: me, subject, body, messageId, date, attachments: attachments.map(([name, bytes, type]) => new Blob(bytes, type, name)) }));
    if (labelName) t._labels.add(labelName);
    return t;
  };

  const makeFile = (name, blob, folderId) => { const f = { _id: id("1f"), _name: name, _blob: blob, _folder: folderId, _desc: "", getId() { return this._id; }, getUrl() { return "https://drive.google.com/file/d/" + this._id + "/view"; }, getName() { return this._name; }, setDescription(d) { this._desc = d; return this; }, moveTo(folder) { this._folder = folder.getId(); return this; } }; state.files[f._id] = f; return f; };
  const makeFolder = (name, parent = null) => { const f = { _id: id("1d"), _name: name, _parent: parent, getId() { return this._id; }, getName() { return this._name; }, getUrl() { return "https://drive.google.com/drive/folders/" + this._id; }, createFile(blob) { return makeFile(blob.getName(), blob, this._id); },
    createFolder(n) { return makeFolder(n, this._id); },
    getFoldersByName(n) { const list = Object.values(state.folders).filter(x => x._parent === this._id && x._name === n); let i = 0; return { hasNext: () => i < list.length, next: () => list[i++] }; } }; state.folders[f._id] = f; return f; };
  const DriveApp = {
    getFolderById(i) { const f = state.folders[i]; if (!f) throw new Error("No item with the given ID could be found."); return f; },
    createFolder: n => makeFolder(n),
    getFileById(i) { const f = state.files[i] ?? state.sheets[i]?._file; if (!f) throw new Error("No item with the given ID could be found."); return f; },
  };

  const makeSheet = name => {
    const s = { _name: name, _rows: [], _rtl: false, _frozen: 0, _header: {}, _font: null, _tabColor: null,
      getName() { return this._name; }, setName(n) { this._name = n; return this; }, setRightToLeft(v) { this._rtl = v; return this; }, setFrozenRows(n) { this._frozen = n; }, setTabColor(c) { this._tabColor = c; return this; }, getMaxRows() { return Math.max(1000, this._rows.length); },
      getLastRow() { return this._rows.length; },
      getRange(r, c, nr = 1, nc = 1) {
        const sh = this;
        if (r < 1 || c < 1 || nr < 1 || nc < 1) throw new Error("The coordinates of the range are outside the dimensions of the sheet.");
        return {
          setValues(v) { if (v.length !== nr || v.some(x => x.length !== nc)) throw new Error(`The number of rows/columns in the data does not match the range (${v.length}x${v[0]?.length} vs ${nr}x${nc}).`); v.forEach((row, i) => { const target = (sh._rows[r - 1 + i] ??= []); row.forEach((val, j) => { target[c - 1 + j] = val; }); }); for (let i = 0; i < sh._rows.length; i++) sh._rows[i] ??= []; return this; },
          getValues() { return Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => sh._rows[r - 1 + i]?.[c - 1 + j] ?? "")); },
          setFontWeight(w) { if (r === 1) sh._header.weight = w; return this; },
          // the header's look (row 1) and the font of the columns, kept so a test can read what the customer will see
          setBackground(c) { if (r === 1 && nr === 1) sh._header.background = c; return this; },
          setFontColor(c) { if (r === 1 && nr === 1) sh._header.color = c; return this; },
          setFontFamily(f) { sh._font = f; return this; },
        };
      } };
    return s;
  };
  const makeSpreadsheet = name => { const ss = { _id: id("1s"), _name: name, _tabs: [makeSheet("Sheet1")], getId() { return this._id; }, getUrl() { return "https://docs.google.com/spreadsheets/d/" + this._id + "/edit"; }, getSheetByName(n) { return this._tabs.find(t => t._name === n) ?? null; }, insertSheet(n, index) { if (this.getSheetByName(n)) throw new Error("A sheet with the name already exists"); const t = makeSheet(n); if (index === 0) this._tabs.unshift(t); else this._tabs.push(t); return t; }, getSheets() { return this._tabs.slice(); }, toast(text, title) { state.toasts.push(String(text)); } }; ss._file = makeFile(name, null, null); ss._file._id = ss._id; state.sheets[ss._id] = ss; return ss; };
  const SpreadsheetApp = { create: makeSpreadsheet, openById(i) { const s = state.sheets[i]; if (!s) throw new Error("Unexpected error while getting the method or property openById"); return s; } };

  const Utilities = {
    DigestAlgorithm: { SHA_256: "SHA_256" },
    getUuid() { return randomUUID(); },
    base64Encode(data) { return Buffer.from(unsigned(data)).toString("base64"); },
    newBlob(data, type, name) { return typeof data === "string" ? new Blob(new Uint8Array(Buffer.from(data, "utf8")), type, name) : new Blob(unsigned(data), type, name); },
    unzip(blob) { return unzipBytes(blob.b); },
    computeDigest(alg, value) { if (alg !== "SHA_256") throw new Error("alg"); return signed(new Uint8Array(createHash("sha256").update(Buffer.from(unsigned(value))).digest())); },
    formatDate(d, zone, fmt) { const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(d).map(x => [x.type, x.value])); return fmt.replace("yyyy", p.year).replace("MM", p.month).replace("dd", p.day).replace("HH", p.hour).replace("mm", p.minute).replace("ss", p.second); },
  };
  // the DASHIO document engine, answered by the test (engine(request) → { status, body }); no network here
  const UrlFetchApp = {
    fetch(url, opts = {}) {
      const req = { url, method: opts.method, headers: opts.headers ?? {}, body: opts.payload ? JSON.parse(opts.payload) : null };
      state.fetches.push({ url, authorization: req.headers.Authorization ?? null, fileName: req.body?.fileName ?? null, history: req.body?.history?.length ?? 0 });
      if (!engine) throw new Error("Address unavailable: " + url);
      const res = engine(req);
      return { getResponseCode: () => res.status, getContentText: () => JSON.stringify(res.body) };
    },
  };
  const props = { getProperty(k) { return state.props[k] ?? null; }, setProperty(k, v) { state.props[k] = String(v); return props; }, deleteProperty(k) { delete state.props[k]; return props; } };
  const trigger = (fn, every) => ({ _fn: fn, _every: every, getHandlerFunction() { return fn; } });
  const ScriptApp = {
    newTrigger(fn) { let every = null, hour = null, days = null; const b = { timeBased() { return b; }, everyMinutes(n) { if (![1, 5, 10, 15, 30].includes(n)) throw new Error("everyMinutes must be 1, 5, 10, 15 or 30"); every = n; return b; },
      atHour(h) { if (!(Number.isInteger(h) && h >= 0 && h <= 23)) throw new Error("atHour must be 0-23"); hour = h; return b; }, everyDays(n) { days = n; return b; },
      create() { if (hour !== null && days === null) throw new Error("atHour needs everyDays"); const t = { ...trigger(fn, every), _hour: hour, _days: days }; state.triggers.push(t); return t; } }; return b; },
    getProjectTriggers() { return state.triggers.slice(); },
    deleteTrigger(t) { state.triggers = state.triggers.filter(x => x !== t); },
  };
  let locked = false;
  const LockService = { getScriptLock() { return { tryLock() { if (locked) return false; locked = true; return true; }, releaseLock() { locked = false; } }; } };
  const Session = { getEffectiveUser() { return { getEmail() { return me; } }; }, getScriptTimeZone() { return tz; } };
  const Logger = { log(x) { state.log.push(String(x)); } };

  const context = vm.createContext({ GmailApp, DriveApp, SpreadsheetApp, Utilities, UrlFetchApp, PropertiesService: { getScriptProperties: () => props }, ScriptApp, LockService, Session, Logger, console });
  // the browser APIs the engine uses must NOT be there, as in Apps Script
  for (const k of ["TextDecoder", "TextEncoder", "DecompressionStream", "crypto", "Blob"]) if (k in context) delete context[k];
  // what Apps Script's scheduler does when a time-driven trigger is due: call its handler with an event object
  // fireTriggers() runs the every-N-minutes ones, fireTriggers("daily") the once-a-day ones (the morning summary)
  const fireTriggers = (which = "minutes") => state.triggers.filter(t => which === "daily" ? t._days : !t._days).map(t => context[t._fn]({ authMode: "FULL", triggerUid: String(state.triggers.indexOf(t)) }));
  return { context, state, deliver, me, fireTriggers, load(code) { vm.runInContext(code, context, { filename: "Code.gs" }); return context; } };
}
