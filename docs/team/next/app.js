// © Transfer. Alle Rechte vorbehalten.
// Transfer Team Next: the new interface for Transfer Team (shell, router, sign-in, data, push).
// Same server functions and the same sign-in as /team/ (same localStorage keys), so a person signed in there is signed in here.
// Screens live in screens/*.js and get everything through `ctx` (see TEAM-NEXT.md), so each agent can own single screens.
import * as ui5 from "./vendor/ui5.js";
import { esc, makeFmt, plural, initials, ymd, addDays, weekdays, minutes } from "./lib/fmt.js?v=20261129a";
import { buildWork, runWork, tx, openBills, counts, kindOf } from "./lib/work.js?v=20261129a";
import * as UI from "./lib/ui.js?v=20261129a";

const V = "20261129a";
const API = "https://qdrwssvwlpbloqnnyrzk.supabase.co/rest/v1/rpc/";
const KEY = "sb_publishable_hLvHm_ujPZSNsEoxoiEdiw_2h7lTKjC";
const VAPID = "BI9kZOlGqYdjcQjuijQsMtEFQ3Z1xeZ-vYiWrHAqtOVo9kpnkXrG1urFnevXhm4Vt-4FkWWVDLpoDnYhhJUkjuE";
const PDFJS = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/";
const DEMO = /[?&]demo\b/.test(location.search);
const LANGS = ["de", "en", "el"];
const AGENTS = [
  { k: "lisa", n: "Lisa", c: "Accent6", icon: "employee", r: "ag_lisa_r", i: "ag_lisa_i", q: ["q_lisa1", "q_lisa2", "q_lisa3"] },
  { k: "jonas", n: "Jonas", c: "Accent9", icon: "receipt", r: "ag_jonas_r", i: "ag_jonas_i", q: ["q_jonas1", "q_jonas2", "q_jonas3"] },
  { k: "daniel", n: "Daniel", c: "Accent2", icon: "car-rental", r: "ag_daniel_r", i: "ag_daniel_i", q: ["q_daniel1", "q_daniel2", "q_daniel3"] },
  { k: "tobias", n: "Tobias", c: "Accent8", icon: "taxi", r: "ag_tobias_r", i: "ag_tobias_i", q: ["q_tobias1", "q_tobias2"] },
];
// Apps on the launchpad (and in search). owner: only for the owner. classic: still opens the classic app.
const APPS = [
  { id: "timeoff", icon: "general-leave-request", t: "app_timeoff", s: "app_timeoff_s", owner: "lisa" },
  { id: "schedule", icon: "appointment-2", t: "app_schedule", s: "app_schedule_s", owner: "lisa" },
  { id: "pay", icon: "wallet", t: "app_pay", s: "app_pay_s", owner: "lisa" },
  { id: "expenses", icon: "receipt", t: "app_expenses", s: "app_expenses_s", owner: "jonas" },
  { id: "documents", icon: "documents", t: "app_documents", s: "app_documents_s", owner: "lisa" },
  { id: "requests", icon: "request", t: "app_requests", s: "app_requests_s", go: "#/inbox/mine" },
  { id: "carslots", icon: "car-rental", t: "app_carslots", s: "app_carslots_s", owner: "daniel" },
  { id: "bonus", icon: "present", t: "app_bonus", s: "app_bonus_s", owner: "lisa" },
  { id: "news", icon: "feed", t: "app_news", s: "app_news_s", owner: "lisa" },
  { id: "check", icon: "shield", t: "app_check", s: "app_check_s", owner: "lisa" },
  { id: "onboarding", icon: "survey", t: "app_onb", s: "app_onb_s", classic: "#home", only: "planned" },
  { id: "team", icon: "group", t: "app_team", s: "app_team_s", boss: true, owner: "lisa" },
  { id: "approvals", icon: "employee-approvals", t: "app_approvals", s: "app_approvals_s", boss: true, go: "#/inbox" },
  { id: "fleet", icon: "car-rental", t: "app_fleet", s: "app_fleet_s", boss: true, owner: "daniel" },
  { id: "payments", icon: "monitor-payments", t: "app_payments", s: "app_payments_s", boss: true, owner: "jonas" },
  { id: "reports", icon: "bar-chart", t: "app_reports", s: "app_reports_s", boss: true, owner: "jonas" },
];
const DOC_KEYS = { fuehrerschein: "doc_licence", p_schein: "doc_pschein", arbeitsvertrag: "doc_contract", sofortmeldung: "doc_sofort", gesundheitszeugnis: "doc_health", fuehrungszeugnis: "doc_police", personalausweis: "doc_id", aufenthaltstitel: "doc_permit" };

/* ---------------- storage (same keys as /team/) ---------------- */
function store(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function cacheSet(k, v) { if (!DEMO) try { localStorage.setItem("team_c_" + k, JSON.stringify(v)); } catch (e) {} }
function cacheGet(k) { if (DEMO) return null; try { return JSON.parse(localStorage.getItem("team_c_" + k) || "null"); } catch (e) { return null; } }

const S = {
  token: DEMO && !/[?&]firstpin\b/.test(location.search) ? "demo" : load("team_token"),
  lang: initialLang(), data: null, receipts: null, chat: null, people: null, persons: {}, bills: null, cars: null, onb: null,
  stale: false, lastError: "", chatSeen: parseJson(load("team_seen"), {}),
};
function parseJson(s, d) { try { return JSON.parse(s) || d; } catch (e) { return d; } }
function initialLang() { const s = load("team_lang"); if (LANGS.includes(s)) return s; const n = (navigator.language || "de").slice(0, 2); return LANGS.includes(n) ? n : "de"; }

/* ---------------- texts ---------------- */
let TX = {}, TXDE = {};
async function loadTexts(l) {
  const get = (x) => fetch("i18n/" + x + ".json?v=" + V).then((r) => r.json());
  const [a, b] = await Promise.all([get(l), l === "de" ? null : get("de")]);
  TX = a; TXDE = b || a;
}
// t("key"), t("key", n) for "one|many", t("key", n, {d: "…"}) for named parts.
function t(k, n, vars) {
  let s = TX[k] != null ? TX[k] : TXDE[k] != null ? TXDE[k] : k;
  s = plural(s, n);
  if (vars) for (const v in vars) s = s.split("{" + v + "}").join(vars[v]);
  return s;
}
let fmt = makeFmt(S.lang, t);

/* ---------------- server ---------------- */
let demoMod = null;
async function rpc(fn, args, tries) {
  if (DEMO) { demoMod = demoMod || (await import("./demo.js?v=" + V)); return demoMod.rpc(fn, args || {}); }
  tries = tries == null ? 2 : tries;
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 20000);
  let r;
  try {
    r = await fetch(API + fn, { method: "POST", headers: { "Content-Type": "application/json", apikey: KEY }, body: JSON.stringify(args || {}), signal: ctl.signal, cache: "no-store" });
  } catch (err) {
    clearTimeout(timer);
    S.lastError = fn + " " + ((err && err.name + ": " + err.message) || "network");
    if (tries > 0) { await new Promise((ok) => setTimeout(ok, 1200)); return rpc(fn, args, tries - 1); }
    const e = new Error(t("offline")); e.network = true; throw e;
  }
  clearTimeout(timer);
  const txt = await r.text(); let j = null; try { j = JSON.parse(txt); } catch (e) {}
  if (!r.ok) {
    const code = j && j.code;
    S.lastError = fn + " " + r.status + (code ? " " + code : "") + (j && j.message ? " " + j.message : "");
    if (code === "28000") signOut(true);
    const e = new Error(code === "KB429" ? t("too_many") : (j && j.message && /wrong|taken|signed in/i.test(j.message) ? j.message : t("err"))); e.code = code; e.http = r.status; throw e;
  }
  return j;
}
const call = (fn, args) => rpc(fn, Object.assign({ p_token: S.token }, args || {}));

/* ---------------- helpers ---------------- */
const $ = (s, r) => (r || document).querySelector(s);
function isOwner() { return ((S.data && S.data.profile) || {}).type === "inhaber"; }
function profile() { return (S.data && S.data.profile) || {}; }
function firstName() { const p = profile(); return String(p.first_name || p.full_name || (S.data && S.data.me && S.data.me.name) || "").split(" ")[0]; }
function docName(k) { return DOC_KEYS[k] ? t(DOC_KEYS[k]) : k.replace(/_/g, " "); }
function bigScreen() { const a = window.screen || {}, small = Math.min(a.width || 0, a.height || 0); return window.innerWidth >= 700 && small >= 600; }
let WIDE = bigScreen();
function leaveLeft() {
  const p = profile(), per = p.vacation_days_this_year != null ? p.vacation_days_this_year : p.vacation_days_per_year; if (per == null) return null;
  const y = fmt.today().slice(0, 4); let used = 0;
  ((S.data && S.data.leave) || []).forEach((l) => { if (l.kind === "urlaub" && l.status === "approved" && String(l.from).slice(0, 4) === y) used += l.days != null ? +l.days : weekdays(l.from, l.to); });
  return { per, used, left: per - used };
}
function nextShift() {
  const today = fmt.today(), now = new Date().toLocaleTimeString("en-GB", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return ((S.data && S.data.shifts) || []).filter((s) => s.day > today || (s.day === today && s.end > now)).sort((a, b) => (a.day + a.start < b.day + b.start ? -1 : 1))[0];
}
function isAppt(s) { return !!s && (s.start === s.end || /^📅/.test(s.note || "")); }
function tagDesign(state) { return { Positive: "Positive", Critical: "Critical", Negative: "Negative", Information: "Information" }[state] || "Neutral"; }

/* ---------------- chat threads (same rules as /team/) ---------------- */
const TAG_RE = /^\[@(jonas|daniel|tobias)\]\s*/, HEAD_RE = /^(Jonas|Daniel|Tobias) \([^)]{1,40}\):\s*/;
function threadOf(m) {
  const b = String(m.body || ""); let x;
  if (m.sender === "employee") { x = TAG_RE.exec(b); return x ? x[1] : "lisa"; }
  x = HEAD_RE.exec(b); return x ? x[1].toLowerCase() : "lisa";
}
function cleanBody(m) { return String(m.body || "").replace(m.sender === "employee" ? TAG_RE : HEAD_RE, ""); }
function threadUnread(k) { if (!S.chat) return 0; const seen = S.chatSeen[k] || 0; return S.chat.filter((m) => m.sender !== "employee" && m.id > seen && threadOf(m) === k).length; }
function chatUnread() { return S.chat ? AGENTS.reduce((a, g) => a + threadUnread(g.k), 0) : (S.data && S.data.unread) || 0; }
function markSeen(k) {
  let mx = 0; (S.chat || []).forEach((m) => { if (threadOf(m) === k && m.id > mx) mx = m.id; });
  if (mx > (S.chatSeen[k] || 0)) { S.chatSeen[k] = mx; store("team_seen", JSON.stringify(S.chatSeen)); }
}
async function loadChat() { const l = await call("team_chat", { p_after: 0 }); const changed = JSON.stringify(l) !== JSON.stringify(S.chat); S.chat = l || []; if (S.data) S.data.unread = 0; return changed; }
async function sendChat(agent, text) {
  const body = agent === "lisa" ? text : "[@" + agent + "] " + text;
  S.chat = (S.chat || []).concat([{ id: -1, at: new Date().toISOString(), sender: "employee", body }]);
  emit("chat");
  try { S.chat = (await call("team_send", { p_body: body })) || S.chat; }
  catch (e) { toast(e.message); S.chat = S.chat.filter((m) => m.id !== -1); }
  emit("chat");
}

/* ---------------- data ---------------- */
const listeners = new Set();
function emit(what) { listeners.forEach((f) => { try { f(what); } catch (e) { console.error(e); } }); }
async function loadHome() {
  const d = await call("team_home");
  S.data = d; S.stale = false; cacheSet("home", d);
  if (d && (!d.prefs || d.prefs.lang !== S.lang) && !DEMO) call("team_prefs", { p_prefs: Object.assign({}, d.prefs || {}, { lang: S.lang }) }).catch(() => {});
  await nativeLang();
}
async function loadReceipts() { const r = await call("team_receipts"); S.receipts = r; cacheSet("rc", r); }
async function loadCars() { try { S.cars = await call("team_cars"); } catch (e) { S.cars = S.cars || null; } }
async function loadPeople() {
  if (!isOwner()) return;
  S.people = (await call("team_owner_people")) || [];
  for (const x of S.people) { // one after the other, like /team/, so the server is not hammered
    try { S.persons[x.id] = await call("team_owner_person", { p_driver: x.id }); } catch (e) {}
  }
}
async function loadPerson(id) { S.persons[id] = await call("team_owner_person", { p_driver: id }); return S.persons[id]; }
async function loadBills() { if (isOwner()) S.bills = (await call("team_owner_receipts", { p_from: addDays(fmt.today(), -400) })) || []; }
async function loadOnb() { if (profile().status === "planned") try { S.onb = await call("team_onboarding_get"); } catch (e) {} }
let refreshing = null;
async function refreshAll(quiet) {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    try {
      await loadHome();
      await Promise.all([loadReceipts().catch(() => {}), loadCars(), loadOnb()]);
      emit("data");
      if (isOwner()) { await Promise.all([loadBills().catch(() => {}), loadPeople().catch(() => {})]); emit("data"); }
    } catch (e) {
      if (S.data && e.network) { S.stale = true; emit("data"); } else if (!quiet) throw e;
    } finally { refreshing = null; }
  })();
  return refreshing;
}

/* ---------------- language + theme ---------------- */
function ui5Lang(l) { return l === "en" ? "en-GB" : l; }
async function setLang(l, manual) {
  if (!LANGS.includes(l)) return;
  if (manual) store("team_lang_set", "1");
  if (l === S.lang && Object.keys(TX).length) return;
  S.lang = l; store("team_lang", l); document.documentElement.lang = l;
  await loadTexts(l); fmt = makeFmt(l, t);
  await ui5.setLanguage(ui5Lang(l));
  if (S.token && S.data && !DEMO) call("team_prefs", { p_prefs: Object.assign({}, S.data.prefs || {}, { lang: l }) }).then((h) => { if (h) S.data = h; }).catch(() => {});
  if (S.data) { buildShell(); route(); }
}
// The person's own language (HR file / questionnaire) wins over the phone language until they pick one by hand.
async function nativeLang() {
  const n = S.data && S.data.profile && S.data.profile.native_lang;
  if (n && LANGS.includes(n) && n !== S.lang && load("team_lang_set") !== "1") await setLang(n, false);
}
function themeMode() { return load("tn_theme") || "auto"; }
function wantDark() { const m = themeMode(); return m === "dark" || (m === "auto" && matchMedia("(prefers-color-scheme: dark)").matches); }
function applyTheme() {
  const dark = wantDark(), th = dark ? "sap_horizon_dark" : "sap_horizon";
  document.documentElement.classList.toggle("dark", dark);
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", dark ? "#12171c" : "#ffffff"));
  if (ui5.getTheme() !== th) ui5.setTheme(th);
}
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);

/* ---------------- toast, busy, dialogs ---------------- */
let toastEl = null;
function toast(msg) {
  if (!msg) return;
  if (!toastEl) { toastEl = document.createElement("ui5-toast"); toastEl.placement = "BottomCenter"; toastEl.duration = 2800; document.body.appendChild(toastEl); }
  toastEl.textContent = msg; toastEl.open = false; requestAnimationFrame(() => { toastEl.open = true; });
}
// A dialog; resolves with the id of the button pressed (or null). onButton(id, dlg) may return false to keep it open
// or a promise (buttons are disabled while it runs).
function dialog(o) {
  const d = document.createElement("ui5-dialog");
  d.headerText = o.title || ""; if (o.stretch || (!WIDE && o.form)) d.stretch = true;
  if (o.state) d.state = o.state;
  d.className = "tn-dlg" + (o.cls ? " " + o.cls : "");
  d.innerHTML = '<div class="tn-dlg-body">' + (o.body || "") + "</div>" +
    '<div slot="footer" class="tn-dlg-foot">' + (o.buttons || [{ id: "ok", text: t("ok"), design: "Emphasized" }]).map((b) =>
      '<ui5-button data-b="' + esc(b.id) + '" design="' + esc(b.design || "Transparent") + '"' + (b.icon ? ' icon="' + esc(b.icon) + '"' : "") + ">" + esc(b.text) + "</ui5-button>").join("") + "</div>";
  document.body.appendChild(d);
  return new Promise((res) => {
    let done = false;
    const finish = (v) => { if (done) return; done = true; d.open = false; setTimeout(() => d.remove(), 400); res(v); };
    d.addEventListener("click", async (e) => {
      const b = e.target.closest && e.target.closest("[data-b]"); if (!b || b.disabled) return;
      const id = b.dataset.b;
      if (o.onButton) {
        const btns = d.querySelectorAll("[data-b]");
        try {
          const r = o.onButton(id, d);
          if (r && r.then) { btns.forEach((x) => (x.disabled = true)); b.loading = true; const v = await r; b.loading = false; btns.forEach((x) => (x.disabled = false)); if (v === false) return; }
          else if (r === false) return;
        } catch (err) { b.loading = false; d.querySelectorAll("[data-b]").forEach((x) => (x.disabled = false)); toast(err.message || t("err")); return; }
      }
      finish(id);
    });
    d.addEventListener("close", () => finish(null));
    d.addEventListener("keydown", (e) => { if (e.key === "Enter" && o.enter && e.target.tagName !== "UI5-TEXTAREA") { const b = d.querySelector('[data-b="' + o.enter + '"]'); if (b) b.click(); } });
    if (o.onOpen) o.onOpen(d);
    requestAnimationFrame(() => { d.open = true; });
  });
}
async function confirmBox(text, okText, design) {
  const r = await dialog({ title: t("confirm_title"), body: '<p class="tn-p">' + esc(text) + "</p>", state: design === "Negative" ? "Critical" : undefined,
    buttons: [{ id: "ok", text: okText || t("ok"), design: design || "Emphasized" }, { id: "cancel", text: t("cancel") }] });
  return r === "ok";
}
// Optional note before a decision; resolves with {note} or null on cancel.
async function noteBox(title, label, okText, design) {
  let note = "";
  const r = await dialog({ title, form: true, body: '<ui5-label for="tn-note" wrapping-type="Normal">' + esc(label) + '</ui5-label><ui5-textarea id="tn-note" rows="3" growing growing-max-rows="6" style="width:100%"></ui5-textarea>',
    buttons: [{ id: "ok", text: okText, design: design || "Emphasized" }, { id: "cancel", text: t("cancel") }],
    onButton: (id, d) => { note = ($("#tn-note", d).value || "").trim(); } });
  return r === "ok" ? { note } : null;
}

/* ---------------- upload: receipts and documents (same path as /team/) ---------------- */
function pdfLib() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  return new Promise((ok, bad) => {
    const sc = document.createElement("script"); sc.src = PDFJS + "pdf.min.js";
    sc.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + "pdf.worker.min.js"; ok(window.pdfjsLib); };
    sc.onerror = () => bad(new Error(t("offline"))); document.head.appendChild(sc);
  });
}
async function pdfToJpeg(f) {
  const [lib, buf] = await Promise.all([pdfLib(), f.arrayBuffer()]);
  const doc = await lib.getDocument({ data: buf }).promise, n = Math.min(doc.numPages, 3), pages = [];
  for (let i = 1; i <= n; i++) {
    const pg = await doc.getPage(i), v0 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: 1400 / v0.width }), c = document.createElement("canvas");
    c.width = Math.round(v.width); c.height = Math.round(v.height); const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    await pg.render({ canvasContext: g, viewport: v }).promise; pages.push(c);
  }
  const w = pages[0].width, h = pages.reduce((a, c) => a + c.height, 0), k = Math.min(1, 4200 / h), out = document.createElement("canvas");
  out.width = Math.round(w * k); out.height = Math.round(h * k); const g = out.getContext("2d"); let y = 0;
  g.fillStyle = "#fff"; g.fillRect(0, 0, out.width, out.height);
  pages.forEach((c) => { g.drawImage(c, 0, y, Math.round(c.width * k), Math.round(c.height * k)); y += Math.round(c.height * k); });
  let q = 0.8, src = out.toDataURL("image/jpeg", q); while (src.length > 2800000 && q > 0.35) { q -= 0.1; src = out.toDataURL("image/jpeg", q); }
  return src;
}
function shrink(f) {
  if (f && (f.type === "application/pdf" || /\.pdf$/i.test(f.name || ""))) return pdfToJpeg(f);
  return new Promise((ok, bad) => {
    const url = URL.createObjectURL(f), im = new Image();
    im.onload = () => { const k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement("canvas");
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg", 0.72)); };
    im.onerror = () => { URL.revokeObjectURL(url); bad(new Error(t("err"))); };
    im.src = url;
  });
}
async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.prototype.map.call(new Uint8Array(buf), (x) => ("0" + x.toString(16)).slice(-2)).join("");
}
function upload(pre) {
  pre = pre || {};
  let hint = pre.hint || "receipt", paid = pre.paid || "fuelcard";
  const imgs = [];
  const seg = (id, val, opts) => '<ui5-segmented-button id="' + id + '" accessible-name="' + esc(id) + '" class="tn-seg">' + opts.map((o) =>
    '<ui5-segmented-button-item data-v="' + o[0] + '"' + (o[0] === val ? " selected" : "") + ">" + esc(t(o[1])) + "</ui5-segmented-button-item>").join("") + "</ui5-segmented-button>";
  const body = '<ui5-message-strip design="Information" hide-close-button>' + esc(t("up_intro")) + "</ui5-message-strip>" +
    '<ui5-label class="tn-flabel">' + esc(t("up_what")) + "</ui5-label>" + seg("up-hint", hint, [["receipt", "up_receipt"], ["doc", "up_doc"]]) +
    '<div id="up-paybox"' + (hint === "doc" ? " hidden" : "") + '><ui5-label class="tn-flabel">' + esc(t("up_paid")) + "</ui5-label>" +
    seg("up-paid", paid, [["fuelcard", "paid_fuelcard"], ["company", "paid_company"], ["cash", "paid_cash"], ["card", "paid_card"]]) +
    '<div class="tn-hint">' + esc(t("up_paid_hint")) + "</div></div>" +
    '<div id="up-dochint" class="tn-hint"' + (hint === "doc" ? "" : " hidden") + ">" + esc(t("up_doc_hint")) + "</div>" +
    '<ui5-label class="tn-flabel" for="up-note">' + esc(t("up_note")) + '</ui5-label><ui5-input id="up-note" style="width:100%" value="' + esc(pre.note && !/^[a-z]+-/.test(pre.note) ? pre.note : "") + '"></ui5-input>' +
    '<div class="tn-up-btns"><ui5-button id="up-cam" icon="camera" design="Emphasized">' + esc(t("up_camera")) + '</ui5-button><ui5-button id="up-gal" icon="upload">' + esc(t("up_gallery")) + "</ui5-button></div>" +
    '<input type="file" id="up-cam-in" accept="image/*" capture="environment" hidden><input type="file" id="up-gal-in" accept="image/*,application/pdf" multiple hidden>' +
    '<div class="tn-thumbs" id="up-thumbs"></div><ui5-busy-indicator id="up-busy" size="S" hidden></ui5-busy-indicator>';
  let dlg;
  const draw = () => {
    const box = $("#up-thumbs", dlg); box.innerHTML = imgs.map((s, i) => '<figure class="tn-thumb"><img alt="" src="' + s + '"><ui5-button icon="decline" design="Transparent" data-rm="' + i + '" tooltip="' + esc(t("remove")) + '"></ui5-button></figure>').join("");
    const send = dlg.querySelector('[data-b="send"]'); if (send) { send.disabled = !imgs.length; send.textContent = imgs.length > 1 ? t("send_n", imgs.length) : t("send"); }
  };
  const add = async (input) => {
    const files = Array.from(input.files || []); input.value = ""; if (!files.length) return;
    const busy = $("#up-busy", dlg); busy.hidden = false; busy.active = true;
    try { for (const f of files) { imgs.push(await shrink(f)); draw(); } } catch (e) { toast(e.message); }
    busy.active = false; busy.hidden = true;
  };
  return dialog({ title: t("up_title"), form: true, body, buttons: [{ id: "send", text: t("send"), design: "Emphasized" }, { id: "cancel", text: t("cancel") }],
    onOpen: (d) => {
      dlg = d; draw();
      $("#up-hint", d).addEventListener("selection-change", (e) => { hint = e.detail.selectedItems[0].dataset.v; $("#up-paybox", d).hidden = hint === "doc"; $("#up-dochint", d).hidden = hint !== "doc"; });
      $("#up-paid", d).addEventListener("selection-change", (e) => { paid = e.detail.selectedItems[0].dataset.v; });
      $("#up-cam", d).addEventListener("click", () => $("#up-cam-in", d).click());
      $("#up-gal", d).addEventListener("click", () => $("#up-gal-in", d).click());
      $("#up-cam-in", d).addEventListener("change", (e) => add(e.target));
      $("#up-gal-in", d).addEventListener("change", (e) => add(e.target));
      $("#up-thumbs", d).addEventListener("click", (e) => { const b = e.target.closest("[data-rm]"); if (b) { imgs.splice(+b.dataset.rm, 1); draw(); } });
      if (pre.mode === "cam") setTimeout(() => $("#up-cam-in", d).click(), 300);
    },
    onButton: async (id, d) => {
      if (id !== "send") return true;
      if (!imgs.length) return false;
      const note = ($("#up-note", d).value || "").trim() || (pre.note || "");
      let sent = 0, dups = 0;
      for (const src of imgs.slice()) {
        const sha = await sha256(src);
        const r = await call("team_receipt_add", { p_image: src, p_sha: sha, p_paid: hint === "doc" ? "none" : paid, p_note: note, p_hint: hint });
        S.receipts = r.receipts || S.receipts; if (r.duplicate) dups++; else sent++;
      }
      if (pre.task && sent) try { S.receipts = await call("team_task_answer", { p_task: pre.task, p_answer: "uploaded" }); } catch (e) {}
      toast(dups ? t("up_done_dup", sent, { d: dups }) : imgs.length > 1 ? t("up_done_n", sent) : t("up_done"));
      emit("data"); pollReceipts();
      return true;
    } });
}
// While the reader works (status "new"), look again every few seconds.
let rcTimer = null;
function pollReceipts() {
  clearTimeout(rcTimer);
  rcTimer = setTimeout(async () => {
    const before = {}; ((S.receipts && S.receipts.list) || []).forEach((x) => (before[x.id] = x.status));
    try { await loadReceipts(); } catch (e) { return; }
    ((S.receipts && S.receipts.list) || []).forEach((x) => { if (before[x.id] === "new" && x.status !== "new") { const d = x.data || {}; toast(x.status === "read" ? "✓ " + t("read_done") + ": " + (d.merchant || "") + " · " + fmt.money(d.total) : t("rs_" + x.status)); } });
    emit("data");
    if (((S.receipts && S.receipts.list) || []).some((x) => x.status === "new")) pollReceipts();
  }, 3500);
}

/* ---------------- push (same service worker and subscription as /team/) ---------------- */
function keyBytes(x) { let q = x.replace(/-/g, "+").replace(/_/g, "/"); q += "===".slice((q.length + 3) % 4); return Uint8Array.from(atob(q), (c) => c.charCodeAt(0)); }
function pushOk() { return !DEMO && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window; }
function pushState() { return !pushOk() ? "none" : Notification.permission; }
let swReg = null;
function registerSW() {
  if (!("serviceWorker" in navigator) || !(location.protocol === "https:" || location.hostname === "localhost")) return;
  // /team/sw.js with scope /team/: the same registration as the classic app (offline copy + push).
  swReg = navigator.serviceWorker.register("../sw.js", { scope: "../" }).catch(() => null);
  navigator.serviceWorker.addEventListener("message", (e) => { if (e.data && e.data.nav) { const r = parseHash(e.data.nav); go(toHash(r)); } });
}
async function pushEnable(ask) {
  if (!pushOk() || !S.token) return false;
  try {
    const pm = Notification.permission === "granted" || !ask ? Notification.permission : await Notification.requestPermission();
    if (pm !== "granted") return false;
    const reg = await navigator.serviceWorker.ready;
    const s = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID) }));
    const j = s.toJSON(), sub = { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, at: ymd() };
    const pr = Object.assign({}, (S.data && S.data.prefs) || {}), list = (pr.push || []).filter((x) => x && x.endpoint !== sub.endpoint);
    if ((pr.push || []).some((x) => x && x.endpoint === sub.endpoint)) return true;
    pr.push = [sub].concat(list).slice(0, 3);
    const h = await call("team_prefs", { p_prefs: pr }); if (h) S.data = h;
    return true;
  } catch (e) { return false; }
}

/* ---------------- routes ---------------- */
const TABS = [["home", "home", "nav_home"], ["inbox", "inbox", "nav_inbox"], ["apps", "grid", "nav_apps"], ["assistant", "ai", "nav_assistant"], ["me", "person-placeholder", "nav_me"]];
function parseHash(h) {
  h = String(h == null ? location.hash : h).replace(/^#/, "");
  let m;
  if ((m = /^chat-(lisa|jonas|daniel|tobias)$/.exec(h))) return { tab: "assistant", parts: [m[1]] };
  if (h === "team") return { tab: "apps", parts: ["team"] };
  if (h === "tasks") return { tab: "inbox", parts: [] };
  if (/^task-/.test(h)) return { tab: "inbox", parts: ["k~" + encodeURIComponent(decodeURIComponent(h.slice(5)))] };
  const LEG = { home: ["home"], plan: ["apps", "schedule"], requests: ["inbox", "mine"], receipts: ["apps", "expenses"], bills: ["apps", "payments"], cars: ["apps", "fleet"], profile: ["me"] };
  if (LEG[h]) return { tab: LEG[h][0], parts: LEG[h].slice(1) };
  const p = h.replace(/^\//, "").split("/").filter(Boolean);
  return { tab: TABS.some((x) => x[0] === p[0]) ? p[0] : "home", parts: p.slice(1) };
}
function toHash(r) { return "#/" + r.tab + (r.parts.length ? "/" + r.parts.join("/") : ""); }
let R = parseHash(), depth = 0, lastMain = { tab: "home", parts: [] }, assistOpen = false, assistAgent = "lisa", draftFor = {};
function go(h) { if (location.hash === h) { route(); return; } depth++; location.hash = h; }
function back(parent) { if (depth > 0) { depth--; history.back(); } else { history.replaceState(null, "", parent || "#/home"); route(); } }
window.addEventListener("hashchange", () => route());

/* ---------------- shell ---------------- */
const root = document.getElementById("root");
let mounted = null; // { name, mod, el }
function buildShell() {
  const p = profile(), me = (S.data && S.data.me) || {}, name = p.full_name || me.name || "";
  root.innerHTML =
    '<ui5-shellbar id="tn-bar" show-notifications>' +
      '<ui5-shellbar-branding slot="branding" id="tn-brand" accessible-name="Transfer Team"><img slot="logo" src="../../assets/favicon.svg" alt="">' + esc(t("app_name")) + "</ui5-shellbar-branding>" +
      '<ui5-shellbar-item id="tn-search" icon="search" text="' + esc(t("search")) + '"></ui5-shellbar-item>' +
      '<ui5-button slot="assistant" id="tn-ai" icon="ai" design="Transparent" tooltip="' + esc(t("nav_assistant")) + '" accessible-name="' + esc(t("nav_assistant")) + '"></ui5-button>' +
      '<ui5-avatar slot="profile" id="tn-avatar" initials="' + esc(initials(name)) + '" color-scheme="Accent6" accessible-name="' + esc(t("nav_me")) + '"></ui5-avatar>' +
    "</ui5-shellbar>" +
    '<div class="tn-body"><aside class="tn-side" id="tn-side"></aside><main class="tn-main" id="tn-main" tabindex="-1"></main><aside class="tn-assist" id="tn-assist" hidden></aside></div>' +
    '<nav class="tn-tabs" id="tn-tabs" aria-label="' + esc(t("nav_label")) + '"></nav>';
  const bar = $("#tn-bar");
  bar.addEventListener("notifications-click", (e) => { e.preventDefault(); openBell(e.detail.targetRef); });
  bar.addEventListener("profile-click", (e) => openUserMenu(e.detail.targetRef));
  $("#tn-brand").addEventListener("click", (e) => { e.preventDefault(); go("#/home"); });
  $("#tn-search").addEventListener("click", (e) => { e.preventDefault && e.preventDefault(); openSearch(); });
  $("#tn-ai").addEventListener("click", () => toggleAssistant());
  $("#tn-tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-tab]"); if (!b) return; if (b.dataset.tab === "assistant" && WIDE) { toggleAssistant(true); return; } go("#/" + b.dataset.tab); });
  mounted = null; drawNav(); badges();
}
function drawNav() {
  const tabs = $("#tn-tabs"); if (!tabs) return;
  tabs.innerHTML = TABS.map((x) => '<button type="button" class="tn-tab" data-tab="' + x[0] + '"' + (R.tab === x[0] ? ' aria-current="page"' : "") + ">" +
    '<span class="tn-tab-ic"><ui5-icon name="' + x[1] + '"></ui5-icon><b class="tn-badge" data-badge="' + x[0] + '" hidden></b></span><span class="tn-tab-tx">' + esc(t(x[2])) + "</span></button>").join("");
  const side = $("#tn-side");
  if (WIDE) {
    const own = isOwner(), sel = (k) => (R.tab === k[0] && (!k[1] || R.parts[0] === k[1]) ? " selected" : "");
    side.innerHTML = '<ui5-side-navigation id="tn-nav"' + (window.innerWidth < 1100 ? " collapsed" : "") + ' accessible-name="' + esc(t("nav_label")) + '">' +
      TABS.map((x) => '<ui5-side-navigation-item data-nav="#/' + x[0] + '" icon="' + x[1] + '" text="' + esc(t(x[2])) + '"' + sel([x[0]]) + "></ui5-side-navigation-item>").join("") +
      (own ? '<ui5-side-navigation-group text="' + esc(t("nav_team")) + '" expanded>' + APPS.filter((a) => a.boss).map((a) =>
        '<ui5-side-navigation-item data-nav="' + (a.go || "#/apps/" + a.id) + '" icon="' + a.icon + '" text="' + esc(t(a.t)) + '"' + (R.tab === "apps" && R.parts[0] === a.id ? " selected" : "") + "></ui5-side-navigation-item>").join("") + "</ui5-side-navigation-group>" : "") +
      '<ui5-side-navigation-item slot="fixedItems" data-nav="#/me/settings" icon="settings" text="' + esc(t("settings")) + '"' + (R.tab === "me" && R.parts[0] === "settings" ? " selected" : "") + "></ui5-side-navigation-item>" +
      "</ui5-side-navigation>";
    $("#tn-nav").addEventListener("selection-change", (e) => { const it = e.detail.item; if (!it) return; const h = it.dataset.nav; if (h === "#/assistant") { toggleAssistant(true); return; } go(h); });
  } else side.innerHTML = "";
  document.documentElement.classList.toggle("wide", WIDE);
}
function badges() {
  const work = S.data ? buildWork(ctx) : [];
  const todo = work.filter((x) => x.bucket === "todo").length, chat = chatUnread();
  const set = (k, n) => document.querySelectorAll('[data-badge="' + k + '"]').forEach((b) => { b.hidden = !n; b.textContent = n > 99 ? "99+" : n; });
  set("inbox", todo); set("assistant", chat);
  const bar = $("#tn-bar"); if (bar) { const n = bellItems().filter((x) => x.fresh).length; bar.notificationsCount = n ? String(n) : ""; }
  const ai = $("#tn-ai"); if (ai) ai.classList.toggle("tn-ai-dot", chat > 0);
  if (navigator.setAppBadge) try { (todo + chat ? navigator.setAppBadge(todo + chat) : navigator.clearAppBadge()).catch(() => {}); } catch (e) {}
}

/* ---------------- screens ---------------- */
const SCREEN_OF = { home: "home", inbox: "inbox", apps: "apps", assistant: "assistant", me: "me" };
const modCache = {};
async function screenMod(name) { return modCache[name] || (modCache[name] = await import("./screens/" + name + ".js?v=" + V)); }
// Each screen draws into its own child element of the host, so its click handlers never see another screen.
async function mount(name, host, params) {
  const mod = await screenMod(name);
  let el = host.firstElementChild;
  if (!el || el.dataset.screen !== name || !el.classList.contains("tn-screen")) {
    const prev = host === $("#tn-main") ? mounted : host._mounted;
    if (prev && prev.mod.unmount) try { prev.mod.unmount(prev.el); } catch (e) {}
    host.innerHTML = ""; el = document.createElement("div"); el.className = "tn-screen"; el.dataset.screen = name; host.appendChild(el);
  }
  const m = { name, mod, el, params: params || [], host };
  if (host === $("#tn-main")) mounted = m; else host._mounted = m;
  host.dataset.screen = name;
  await mod.render(ctx, el, params || []);
}
let routing = 0;
async function route() {
  R = parseHash();
  if (!S.token) return showLogin();
  if (!S.data) return;
  const n = ++routing;
  // Assistant: on a big screen it is a panel on the right; the main area keeps the last screen.
  let main = R;
  if (R.tab === "assistant") {
    if (R.parts[0]) assistAgent = R.parts[0];
    if (WIDE) { assistOpen = true; main = lastMain; }
  } else lastMain = R;
  if (R.tab === "apps" && R.parts[0]) {
    const a = APPS.find((x) => x.id === R.parts[0]);
    if (!a || (a.boss && !isOwner())) { history.replaceState(null, "", "#/apps"); return route(); }
    if (a.go) { history.replaceState(null, "", a.go); return route(); }
    if (a.classic) return classic(a.classic);
  }
  drawNavSel();
  const mainEl = $("#tn-main"); mainEl.classList.toggle("tn-fill", main.tab === "assistant");
  try {
    if (main.tab === "apps" && main.parts[0]) await mount(main.parts[0], mainEl, main.parts.slice(1));
    else await mount(SCREEN_OF[main.tab] || "home", mainEl, main.parts);
  } catch (e) { console.error(e); if (n === routing) mainEl.innerHTML = errorHtml(e); }
  if (n !== routing) return;
  await drawAssist();
  if (!WIDE || R.tab !== "assistant") mainEl.scrollTop = mainEl._keepTop || 0;
  mainEl._keepTop = 0;
  badges();
}
function drawNavSel() {
  const cur = WIDE && R.tab === "assistant" ? lastMain : R;
  document.querySelectorAll(".tn-tab").forEach((b) => b.toggleAttribute("aria-current", b.dataset.tab === cur.tab));
  // Side navigation: the longest entry that matches the current place is selected (e.g. #/apps/fleet over #/apps).
  const h = toHash(cur), items = Array.from(document.querySelectorAll("#tn-nav ui5-side-navigation-item"));
  let best = null; items.forEach((it) => { const n = it.dataset.nav; if ((h === n || h.indexOf(n + "/") === 0) && (!best || n.length > best.dataset.nav.length)) best = it; });
  if (!best && cur.tab === "inbox") best = items.find((it) => it.dataset.nav === "#/inbox");
  items.forEach((it) => { it.selected = it === best; });
}
async function drawAssist() {
  const box = $("#tn-assist"); if (!box) return;
  const show = WIDE && assistOpen;
  box.hidden = !show; document.documentElement.classList.toggle("assist-open", show);
  if (show) await mount("assistant", box, [assistAgent, "panel"]);
  else if (box._mounted) { const m = box._mounted; if (m.mod.unmount) try { m.mod.unmount(m.el); } catch (e) {} box.innerHTML = ""; box._mounted = null; delete box.dataset.screen; }
}
function toggleAssistant(open) {
  if (!WIDE) { go("#/assistant/" + assistAgent); return; }
  assistOpen = open == null ? !assistOpen : open;
  if (R.tab === "assistant" && !assistOpen) { history.replaceState(null, "", toHash(lastMain)); R = lastMain; }
  drawAssist(); badges();
}
function ask(agent, draft) {
  assistAgent = agent || "lisa"; if (draft) draftFor[assistAgent] = draft;
  if (WIDE) { assistOpen = true; drawAssist(); } else go("#/assistant/" + assistAgent);
}
function classic(hash) { location.href = "../" + (DEMO ? location.search : "") + (hash || ""); }
function errorHtml(e) {
  return '<div class="tn-page"><ui5-illustrated-message name="UnableToLoad" design="Spot" title-text="' + esc(e && e.network ? t("offline") : t("err")) + '" subtitle-text="' + esc(S.lastError || "") + '">' +
    '<ui5-button design="Emphasized" onclick="location.reload()">' + esc(t("retry")) + "</ui5-button></ui5-illustrated-message></div>";
}

/* ---------------- bell: what is new ---------------- */
function bellItems() {
  const out = [], seenAt = load("tn_bell_seen") || "", D = S.data || {};
  AGENTS.forEach((g) => { const n = threadUnread(g.k); if (!n) return; const last = (S.chat || []).filter((m) => threadOf(m) === g.k && m.sender !== "employee").slice(-1)[0];
    out.push({ id: "chat-" + g.k, title: t("bell_msg", null, { n: g.n }), text: last ? cleanBody(last).slice(0, 160) : "", at: last && last.at, icon: g.icon, go: "#/assistant/" + g.k, fresh: true, unread: true }); });
  if (!S.chat && D.unread) out.push({ id: "chat", title: t("bell_msgs", D.unread), text: "", at: new Date().toISOString(), icon: "discussion-2", go: "#/assistant/lisa", fresh: true, unread: true });
  (D.posts || []).filter((p) => !p.read_at && p.at).slice(0, 5).forEach((p) => out.push({ id: "post-" + p.id, title: (p.i18n && p.i18n[S.lang] && p.i18n[S.lang].title) || p.title, text: t("bell_news"), at: p.at, icon: "feed", go: "#/apps/news", fresh: p.at > seenAt, unread: true }));
  (D.requests || []).filter((r) => (r.status === "done" || r.status === "answered" || r.decision) && r.at && Date.now() - new Date(r.at) < 14 * 864e5).slice(0, 5).forEach((r) => {
    const dec = r.decision || r.status, mark = load("tn_req_" + r.id);
    out.push({ id: "req-" + r.id, title: t("bell_req", null, { k: t("k_" + kindOf(r)) }), text: t("st_" + (dec === "approved" || dec === "rejected" ? dec : r.status)), at: r.at, icon: "request", go: "#/inbox/r" + r.id, fresh: mark !== dec, unread: mark !== dec, mark: ["tn_req_" + r.id, dec] });
  });
  ((profile().inbox) || []).slice(0, 8).forEach((x, i) => out.push({ id: "ib-" + i, title: x.title, text: x.text, at: x.at, icon: "message-information", go: "#/inbox", fresh: x.at > seenAt, unread: x.at > seenAt }));
  const todo = S.data ? buildWork(ctx).filter((x) => x.bucket === "todo").length : 0;
  if (todo) out.unshift({ id: "todo", title: t("bell_todo", todo), text: t("bell_todo_sub"), at: new Date().toISOString(), icon: "task", go: "#/inbox", fresh: false, unread: true });
  return out;
}
let bellPop = null;
function openBell(opener) {
  if (!bellPop) { bellPop = document.createElement("ui5-responsive-popover"); bellPop.className = "tn-bell"; bellPop.placement = "Bottom"; bellPop.horizontalAlign = "End"; document.body.appendChild(bellPop);
    bellPop.addEventListener("click", (e) => { const li = e.target.closest("[data-go]"); if (!li) return; const it = bellItems().find((x) => x.id === li.dataset.id); if (it && it.mark) store(it.mark[0], it.mark[1]); bellPop.open = false; go(li.dataset.go); }); }
  const items = bellItems();
  bellPop.headerText = t("bell_title");
  bellPop.innerHTML = items.length ? '<ui5-notification-list class="tn-bell-list">' + items.map((x) =>
    '<ui5-li-notification data-go="' + esc(x.go) + '" data-id="' + esc(x.id) + '" title-text="' + esc(x.title) + '"' + (x.unread ? "" : " read") + ' wrapping-type="Normal">' +
      '<ui5-avatar slot="avatar" icon="' + x.icon + '" size="XS" color-scheme="Accent6"></ui5-avatar>' + esc(x.text || "") +
      (x.at ? '<span slot="footnotes">' + esc(fmt.ago(x.at)) + "</span>" : "") + "</ui5-li-notification>").join("") + "</ui5-notification-list>"
    : '<ui5-illustrated-message name="NoNotifications" design="Dot" title-text="' + esc(t("bell_none")) + '"></ui5-illustrated-message>';
  bellPop.opener = opener; bellPop.open = true;
  store("tn_bell_seen", new Date().toISOString()); setTimeout(badges, 300);
}

/* ---------------- user menu ---------------- */
let umenu = null;
function openUserMenu(opener) {
  const p = profile(), me = (S.data && S.data.me) || {}, name = p.full_name || me.name || "", mode = themeMode();
  if (umenu) umenu.remove();
  umenu = document.createElement("ui5-user-menu");
  umenu.innerHTML = '<ui5-user-menu-account slot="accounts" title-text="' + esc(name) + '" subtitle-text="' + esc(isOwner() ? t("t_inhaber") : (p.role || "") + (p.type ? " · " + t("t_" + p.type) : "")) + '" avatar-initials="' + esc(initials(name)) + '" avatar-color-scheme="Accent6"></ui5-user-menu-account>' +
    '<ui5-user-menu-item icon="person-placeholder" text="' + esc(t("um_profile")) + '" data-go="#/me"></ui5-user-menu-item>' +
    '<ui5-user-menu-item icon="translate" text="' + esc(t("language")) + '" additional-text="' + S.lang.toUpperCase() + '">' +
      LANGS.map((l) => '<ui5-user-menu-item text="' + esc(t("lang_" + l)) + '" data-lang="' + l + '"' + (l === S.lang ? ' icon="accept"' : "") + "></ui5-user-menu-item>").join("") + "</ui5-user-menu-item>" +
    '<ui5-user-menu-item icon="palette" text="' + esc(t("appearance")) + '">' + ["auto", "light", "dark"].map((m) =>
      '<ui5-user-menu-item text="' + esc(t("th_" + m)) + '" data-theme="' + m + '"' + (m === mode ? ' icon="accept"' : "") + "></ui5-user-menu-item>").join("") + "</ui5-user-menu-item>" +
    '<ui5-user-menu-item icon="bell" text="' + esc(t("notifications")) + '" data-go="#/me/settings"></ui5-user-menu-item>' +
    '<ui5-user-menu-item icon="history" text="' + esc(t("um_classic")) + '" data-classic="1"></ui5-user-menu-item>';
  document.body.appendChild(umenu);
  umenu.addEventListener("item-click", (e) => {
    const it = e.detail.item; if (!it) return;
    if (it.dataset.lang) { setLang(it.dataset.lang, true); return; }
    if (it.dataset.theme) { store("tn_theme", it.dataset.theme); applyTheme(); umenu.open = false; return; }
    if (it.dataset.classic) { classic(""); return; }
    if (it.dataset.go) { umenu.open = false; go(it.dataset.go); }
  });
  umenu.addEventListener("sign-out-click", async (e) => { e.preventDefault(); umenu.open = false; if (await confirmBox(t("q_signout"), t("signout"))) signOut(false); });
  umenu.opener = opener; requestAnimationFrame(() => { umenu.open = true; });
}

/* ---------------- search ---------------- */
function openSearch() {
  let dlg;
  const draw = (q) => {
    q = (q || "").trim().toLowerCase();
    const hits = [];
    const m = (s) => !q || String(s || "").toLowerCase().indexOf(q) >= 0;
    TABS.forEach((x) => { if (m(t(x[2]))) hits.push({ g: t("s_places"), title: t(x[2]), icon: x[1], go: "#/" + x[0] }); });
    APPS.filter((a) => (!a.boss || isOwner()) && (!a.only || profile().status === a.only)).forEach((a) => { if (m(t(a.t)) || m(t(a.s))) hits.push({ g: t("s_apps"), title: t(a.t), sub: t(a.s), icon: a.icon, go: a.go || "#/apps/" + a.id }); });
    if (q) {
      buildWork(ctx).forEach((x) => { if (m(x.title) || m(x.sub)) hits.push({ g: t("nav_inbox"), title: x.title, sub: x.sub, icon: x.icon, go: "#/inbox/" + x.id }); });
      ((S.data && S.data.posts) || []).forEach((p) => { if (m(p.title) || m(p.body)) hits.push({ g: t("app_news"), title: p.title, icon: "feed", go: "#/apps/news" }); });
      (S.people || []).forEach((x) => { if (m(x.name)) hits.push({ g: t("app_team"), title: x.name, icon: "employee", go: "#/apps/team/" + x.id }); });
    }
    const box = $("#tn-s-hits", dlg), groups = [];
    hits.slice(0, 40).forEach((h) => { let g = groups.find((x) => x.name === h.g); if (!g) groups.push((g = { name: h.g, list: [] })); g.list.push(h); });
    box.innerHTML = hits.length ? '<ui5-list separators="Inner">' + groups.map((g) => '<ui5-li-group header-text="' + esc(g.name) + '">' + g.list.map((h) =>
      '<ui5-li icon="' + h.icon + '" data-go="' + esc(h.go) + '" description="' + esc(h.sub || "") + '" type="Navigation">' + esc(h.title) + "</ui5-li>").join("") + "</ui5-li-group>").join("") + "</ui5-list>"
      : '<ui5-illustrated-message name="NoEntries" design="Spot" title-text="' + esc(t("s_none")) + '"></ui5-illustrated-message>';
  };
  dialog({ title: t("search"), stretch: !WIDE, cls: "tn-search", body: '<ui5-input id="tn-s-in" type="Search" show-clear-icon placeholder="' + esc(t("search_ph")) + '" style="width:100%"></ui5-input><div id="tn-s-hits"></div>',
    buttons: [{ id: "close", text: t("close") }],
    onOpen: (d) => {
      dlg = d; draw("");
      const inp = $("#tn-s-in", d); inp.addEventListener("input", () => draw(inp.value));
      d.addEventListener("click", (e) => { const li = e.target.closest("[data-go]"); if (!li) return; d.open = false; go(li.dataset.go); });
      setTimeout(() => inp.focus(), 350);
    } });
}

/* ---------------- sign-in ---------------- */
async function showLogin(msg) {
  stopTimers();
  root.innerHTML = '<main class="tn-login" id="tn-main"></main>';
  mounted = null;
  await mount("login", $("#tn-main"), [msg || ""]);
}
async function signIn(phone, pin, stay) {
  const o = await rpc("team_login", { p_phone: phone, p_pin: pin });
  if (o && o.error) return o;
  store("team_stay", stay ? "1" : "0");
  S.token = o.token; store("team_token", S.token);
  if (!stay) try { sessionStorage.setItem("team_tab", "1"); } catch (e) {}
  if (o.set_pin) { store("team_set_pin", "1"); return { set_pin: true, pin }; }
  start();
  return { ok: true };
}
async function changePin(oldPin, newPin) { await call("team_change_pin", { p_old: oldPin, p_new: newPin }); store("team_set_pin", null); }
function signOut(expired) {
  stopTimers();
  store("team_token", null); store("team_set_pin", null); S.token = null; S.data = null; S.chat = null; S.receipts = null; S.people = null; S.persons = {}; S.bills = null; S.cars = null;
  ["home", "rc"].forEach((k) => store("team_c_" + k, null));
  showLogin(expired ? t("signed_out") : "");
}

/* ---------------- start ---------------- */
let homeTimer = null;
function stopTimers() { clearInterval(homeTimer); homeTimer = null; clearTimeout(rcTimer); }
async function start() {
  stopTimers();
  if (!S.data) { const ch = cacheGet("home"); if (ch) { S.data = ch; S.receipts = cacheGet("rc"); } }
  if (S.data) { buildShell(); route(); }
  try { await refreshAll(); }
  catch (e) {
    if (!S.token) return;
    if (!S.data) { root.innerHTML = errorHtml(e); return; }
  }
  if (!$("#tn-bar")) buildShell();
  route();
  pushEnable(false);
  loadChat().then(() => { badges(); emit("chat"); }).catch(() => {});
  homeTimer = setInterval(() => { if (document.visibilityState === "visible") refreshAll(true).then(() => loadChat().catch(() => {})).then(() => badges()); }, 60000);
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && S.token && S.data) refreshAll(true).then(() => badges()); });
listeners.add((what) => {
  if (!S.data || !$("#tn-bar")) return;
  badges();
  // Redraw the open screen with new data, but never while someone types in it (the keyboard would close).
  if (what === "data" && mounted && mounted.el.isConnected && !typing(mounted.el)) { const host = mounted.host, top = host.scrollTop; Promise.resolve(mounted.mod.render(ctx, mounted.el, mounted.params || [])).then(() => { host.scrollTop = top; }); }
});
function typing(el) { const a = document.activeElement; return !!(a && el && el.contains(a) && /^(INPUT|TEXTAREA|SELECT|UI5-INPUT|UI5-TEXTAREA|UI5-SELECT|UI5-DATE-PICKER|UI5-DATERANGE-PICKER)$/.test(a.tagName)); }

/* ---------------- layout: fold/unfold, keyboard ---------------- */
let baseW = window.innerWidth, baseH = window.innerHeight;
function fit() {
  const vv = window.visualViewport, h = vv ? vv.height : window.innerHeight;
  document.documentElement.style.setProperty("--app-h", Math.round(h) + "px");
  root.style.transform = vv && vv.offsetTop > 0 ? "translateY(" + Math.round(vv.offsetTop) + "px)" : "";
  if (window.innerWidth !== baseW) { baseW = window.innerWidth; baseH = window.innerHeight; } else baseH = Math.max(baseH, window.innerHeight);
  const a = document.activeElement, edit = !!(a && /^(INPUT|TEXTAREA|UI5-INPUT|UI5-TEXTAREA)$/.test(a.tagName));
  document.documentElement.classList.toggle("kb", (baseH - h > 150) || (edit && matchMedia("(pointer: coarse)").matches));
}
if (window.visualViewport) { visualViewport.addEventListener("resize", fit); visualViewport.addEventListener("scroll", fit); }
document.addEventListener("focusin", () => setTimeout(fit, 50)); document.addEventListener("focusout", () => setTimeout(fit, 120));
// Only a real width change (fold/unfold, rotate) switches phone ↔ big screen; the keyboard never does.
let rT = null;
window.addEventListener("resize", () => { fit(); clearTimeout(rT); rT = setTimeout(() => { const w = bigScreen(); if (w !== WIDE) { WIDE = w; if (!WIDE) assistOpen = false; if (S.data) { buildShell(); route(); } } else if (WIDE && $("#tn-nav")) $("#tn-nav").collapsed = window.innerWidth < 1100; }, 250); });
fit();

// Pull down at the top of the main area to reload (the Android app has no reload button).
(function () {
  let y0 = null, pulled = 0, tip = null;
  document.addEventListener("touchstart", (e) => { const m = e.target.closest && e.target.closest("#tn-main"); y0 = m && m.scrollTop <= 0 && !m.classList.contains("tn-fill") && e.touches.length === 1 && S.data ? e.touches[0].clientY : null; pulled = 0; }, { passive: true });
  document.addEventListener("touchmove", (e) => { if (y0 == null) return; pulled = e.touches[0].clientY - y0; if (pulled > 24) { if (!tip) { tip = document.createElement("div"); tip.className = "tn-pull"; tip.innerHTML = '<ui5-icon name="refresh"></ui5-icon>'; document.body.appendChild(tip); } tip.style.opacity = Math.min(1, pulled / 90); tip.classList.toggle("go", pulled > 90); } }, { passive: true });
  document.addEventListener("touchend", () => { const doIt = y0 != null && pulled > 90; y0 = null; if (!tip) return; const x = tip; tip = null; if (!doIt) { x.remove(); return; } x.classList.add("spin"); S.persons = {}; refreshAll(true).then(() => loadChat().catch(() => {})).finally(() => x.remove()); }, { passive: true });
})();

/* ---------------- the context every screen gets ---------------- */
const ctx = {
  V, DEMO, demo: DEMO, AGENTS, APPS,
  get lang() { return S.lang; },
  t: (k, n, v) => t(k, n, v), get fmt() { return fmt; }, esc, initials, ymd, addDays, weekdays, minutes, tx: (o) => tx(o, S.lang),
  rpc: call, rawRpc: rpc, signIn, changePin, signOut, setLang, langs: LANGS, start,
  data: () => S.data, receipts: () => S.receipts, cars: () => S.cars, bills: () => S.bills, onb: () => S.onb, people: () => S.people, person: (id) => S.persons[id],
  setData: (d) => { if (d) S.data = d; emit("data"); }, setReceipts: (r) => { if (r) S.receipts = r; emit("data"); }, setCars: (c) => { if (c) S.cars = c; emit("data"); },
  setPerson: (id, P) => { if (P) S.persons[id] = P; emit("data"); }, reloadPeople: () => loadPeople().then(() => emit("data")).catch(() => {}),
  reloadBills: () => loadBills().then(() => emit("data")).catch(() => {}), reloadCars: () => loadCars().then(() => emit("data")),
  loadPerson, loadReceipts: () => loadReceipts().then(() => emit("data")), refresh: () => refreshAll(true),
  chat: () => S.chat, loadChat, sendChat, threadOf, cleanBody, threadUnread, markSeen: (k) => { markSeen(k); badges(); },
  closeAssistant: () => toggleAssistant(false), setAssistAgent: (k) => { assistAgent = k; },
  draft: (k, v) => { if (v === undefined) { const d = draftFor[k]; delete draftFor[k]; return d; } draftFor[k] = v; },
  owner: isOwner, profile, firstName, docName, leaveLeft, nextShift, isAppt, tagDesign,
  wide: () => WIDE, go, back, route: () => R,
  replace: (h) => { history.replaceState(null, "", h); R = parseHash(); if (R.tab !== "assistant") lastMain = R; if (mounted) mounted.params = R.tab === "apps" ? R.parts.slice(1) : R.parts; drawNavSel(); }, toast, dialog, confirm: confirmBox, noteBox, upload, ask, classic, store, load,
  work: () => buildWork(ctx), run: async (it, a) => {
    const act = (it.actions || []).find((x) => x.id === a) || { id: a };
    let note = null;
    if (act.note) { const r = await noteBox(act.text + " · " + it.title, t("note_for", null, { n: String((it.person && it.person.name) || "").split(" ")[0] || "" }), act.text, act.design === "Negative" ? "Negative" : "Emphasized"); if (!r) return false; note = r.note; }
    else if (act.confirm && !(await confirmBox(t(act.confirm), act.text, act.design === "Negative" ? "Negative" : "Emphasized"))) return false;
    try { const msg = await runWork(ctx, it, a, note); if (msg) toast(msg); return true; } catch (e) { toast(e.message || t("err")); return false; }
  },
  openBills: () => openBills(S.bills), counts, kindOf,
  push: { state: pushState, enable: pushEnable },
  theme: { mode: themeMode, set: (m) => { store("tn_theme", m); applyTheme(); } },
  on: (f) => { listeners.add(f); return () => listeners.delete(f); },
  forms: () => import("./vendor/ui5-forms.js"),
  isStale: () => S.stale, lastError: () => S.lastError,
  ui: {
    workRow: (it, q) => UI.workRow(ctx, it, q), bindWork: (el) => UI.bindWork(ctx, el), quick: (k) => UI.quick(ctx, k), requestDialog: (k) => UI.requestDialog(ctx, k),
  },
};

/* ---------------- boot ---------------- */
(async function boot() {
  applyTheme();
  document.documentElement.lang = S.lang;
  await Promise.all([loadTexts(S.lang), ui5.setLanguage(ui5Lang(S.lang))]);
  fmt = makeFmt(S.lang, t);
  registerSW();
  const bootEl = document.getElementById("boot"); if (bootEl) bootEl.remove();
  // "Stay signed in" switched off: a new start of the app (no tab mark) signs out.
  try { if (S.token && !DEMO && load("team_stay") === "0" && !sessionStorage.getItem("team_tab")) { store("team_token", null); S.token = null; } } catch (e) {}
  if (S.token && load("team_set_pin") && !DEMO) return showLogin("setpin");
  if (S.token) start(); else showLogin();
})();
