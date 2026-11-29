// © Transfer. Transfer Team Next – one model for everything that waits (Inbox, Home "Needs you", bell, tiles).
// Built only from data the app already loads; every action calls the same server function as the classic app.

const NEEDS_OK = ["leave", "shift_swap", "raise", "other"];
const KIND_ICON = { leave: "general-leave-request", sick: "alert", shift_swap: "history", raise: "money-bills", document: "document", payslip: "wallet", other: "request", referral: "present" };
const SPLIT_RX = /^split-r(\d+)-(\d+)$/;

export function kindOf(r) { return r && r.details && r.details.referral ? "referral" : (r && r.kind) || "other"; }
export function tx(o, lang) { return !o ? "" : typeof o === "string" ? o : o[lang] || o.de || o.el || o.en || ""; }

function isProof(d) { return !!(d.invoice_missing || d.proof || /payment|order_conf|confirmation/.test(d.kind || "")); }
export function openBills(list) {
  return (list || []).filter((r) => { const d = r.data || {}; return d.payment_status === "open" && !d.paid_at && r.status !== "rejected" && r.status !== "duplicate" && d.approve !== "pending" && d.approve !== "no"; });
}
export function counts(r) { const d = r.data || {}; return (r.status === "read" || r.status === "approved") && d.total != null && d.approve !== "pending" && d.approve !== "no" && !isProof(d); }

// The dates a request is about, as text.
function reqWhen(c, r) {
  const d = r.details || {};
  if (d.from) return c.fmt.range(d.from, d.to);
  if (d.date) return c.fmt.dayShort(d.date);
  if (d.month) return c.fmt.month(d.month);
  return "";
}
function reqFacts(c, r) {
  const d = r.details || {}, f = [[c.t("f_kind"), c.t("k_" + kindOf(r))]];
  if (d.from) f.push([c.t("f_period"), c.fmt.range(d.from, d.to)]);
  if (d.from && (r.kind === "leave" || r.kind === "sick")) f.push([c.t("f_workdays"), String(c.weekdays(d.from, d.to || d.from))]);
  if (d.date) f.push([c.t("f_date"), c.fmt.dayLong(d.date)]);
  if (d.month) f.push([c.t("f_month"), c.fmt.month(d.month)]);
  if (d.document) f.push([c.t("f_document"), d.document]);
  if (d.referral && d.name) f.push([c.t("f_friend"), d.name]);
  f.push([c.t("f_sent"), c.fmt.when(r.at)]);
  return f;
}
function decisionOf(r) { return r.decision || (r.status === "approved" || r.status === "rejected" ? r.status : null); }
function reqStatus(r) {
  const dec = decisionOf(r);
  if (dec === "approved") return ["Positive", "st_approved"];
  if (dec === "rejected") return ["Negative", "st_rejected"];
  if (r.status === "with_owner") return ["Critical", "st_with_owner"];
  if (r.status === "open") return ["Information", "st_open"];
  if (r.status === "answered") return ["Positive", "st_answered"];
  return ["Positive", "st_done"];
}
// Process steps: sent → agent check → decision → done.
function reqSteps(c, r, ownerView, who) {
  const dec = decisionOf(r), needs = NEEDS_OK.indexOf(r.kind) >= 0, closed = r.status === "done" || r.status === "answered" || !!dec;
  const s = [{ title: ownerView ? c.t("step_sent_by", who) : c.t("step_sent"), sub: c.fmt.when(r.at), state: "Positive", icon: "paper-plane" }];
  s.push(r.answer || closed || r.status === "with_owner"
    ? { title: c.t("step_checked"), sub: r.answer ? r.answer.slice(0, 140) + (r.answer.length > 140 ? " …" : "") : "", state: "Positive", icon: "ai" }
    : { title: c.t("step_checking"), sub: c.t("step_checking_sub"), state: "Information", icon: "ai" });
  if (needs) {
    if (dec === "approved") s.push({ title: c.t("step_approved"), sub: r.note || "", state: "Positive", icon: "accept" });
    else if (dec === "rejected") s.push({ title: c.t("step_rejected"), sub: r.note || "", state: "Negative", icon: "decline" });
    else if (r.status === "with_owner") s.push({ title: ownerView ? c.t("step_your_decision") : c.t("step_waiting_ok"), sub: ownerView ? "" : c.t("step_waiting_ok_sub"), state: "Critical", icon: "pending" });
    else if (closed) s.push({ title: c.t("step_decided"), sub: "", state: "Positive", icon: "accept" });
    else s.push({ title: c.t("step_ok_next"), sub: "", state: "None", icon: "employee-approvals" });
  }
  s.push(closed ? { title: c.t("step_done"), sub: "", state: "Positive", icon: "status-completed" } : { title: c.t("step_done_next"), sub: "", state: "None", icon: "status-in-process" });
  return s;
}

export function buildWork(c) {
  const out = [], lang = c.lang, today = c.fmt.today(), D = c.data() || {}, P = D.profile || {}, R = c.receipts() || {};
  const me = (D.me && D.me.name) || "";

  // 1. My own requests
  (D.requests || []).forEach((r) => {
    const k = kindOf(r), st = reqStatus(r), open = r.status === "open" || r.status === "with_owner";
    out.push({ id: "r" + r.id, type: "req", raw: r, bucket: open ? "mine" : "done", icon: KIND_ICON[k] || "request",
      title: c.t("k_" + k) + (reqWhen(c, r) ? " · " + reqWhen(c, r) : ""), sub: r.text || "", at: r.at, state: st[0], status: c.t(st[1]),
      agent: k === "raise" || k === "payslip" ? "lisa" : "lisa", text: r.text, answer: r.answer, facts: reqFacts(c, r), steps: reqSteps(c, r, false),
      actions: open && r.id > 0 ? [{ id: "withdraw", text: c.t("a_withdraw"), design: "Transparent", confirm: "q_withdraw" }] : [] });
  });

  // 2. Owner: everyone's open requests
  if (c.owner()) (c.people() || []).forEach((x) => {
    const Pp = c.person(x.id); if (!Pp) return;
    (Pp.requests || []).forEach((r) => {
      const open = r.status === "open" || r.status === "with_owner"; if (!open) return;
      const k = kindOf(r), first = String(x.name || "").split(" ")[0], yes = NEEDS_OK.indexOf(r.kind) >= 0;
      out.push({ id: "t" + x.id + "~" + r.id, type: "treq", raw: r, person: x, bucket: "todo", icon: KIND_ICON[k] || "request",
        title: c.t("k_" + k) + " · " + first, sub: [reqWhen(c, r), r.text].filter(Boolean).join(" · "), at: r.at, state: "Critical", status: c.t("st_waits_you"),
        agent: "lisa", text: r.text, answer: r.answer, facts: [[c.t("f_person"), x.name]].concat(reqFacts(c, r)), steps: reqSteps(c, r, true, first),
        actions: (yes ? [{ id: "approved", text: c.t("a_approve"), design: "Emphasized", note: true }, { id: "rejected", text: c.t("a_decline"), design: "Negative", note: true, confirm: "q_decline" }] : [])
          .concat([{ id: "done", text: c.t("a_done"), design: yes ? "Default" : "Emphasized", note: true }]),
        quick: yes ? ["approved", "rejected"] : ["done"] });
    });
  });

  // 3. Tasks (invoice missing, things to do, document dates)
  (R.tasks || []).forEach((k) => {
    const split = SPLIT_RX.test(k.key), open = k.status === "open", mineToDo = open && k.who !== "agent" && k.answer !== "uploaded";
    const late = open && k.due && k.due < today, facts = [];
    if (k.vendor) facts.push([c.t("f_vendor"), k.vendor]);
    if (k.amount != null) facts.push([c.t("f_amount"), c.fmt.money(k.amount)]);
    if (k.date) facts.push([c.t("f_date"), c.fmt.dayLong(k.date)]);
    if (k.due) facts.push([c.t("f_due"), c.fmt.dayLong(k.due)]);
    if (k.created_at) facts.push([c.t("f_since"), c.fmt.dayShort(k.created_at)]);
    let acts = [];
    if (open && split) acts = [{ id: "biz", text: c.t("a_business"), design: "Emphasized" }, { id: "priv", text: c.t("a_private"), design: "Default" }];
    else if (open) {
      if (k.link) acts.push({ id: "link", text: c.t("a_open_link"), design: "Default" });
      if (k.kind === "invoice" && k.answer !== "uploaded") acts.push({ id: "upload", text: c.t("a_upload_invoice"), design: "Emphasized" });
      if (k.kind === "doc") acts.push({ id: "upload_doc", text: c.t("a_upload_doc"), design: "Emphasized" });
      acts.push({ id: "done", text: c.t("a_done"), design: acts.length ? "Default" : "Emphasized" });
      if (k.kind === "invoice") acts.push({ id: "not_business", text: c.t("a_not_business"), design: "Transparent", confirm: "q_not_business" });
    }
    const st = !open ? (k.status === "done" ? ["Positive", "st_done"] : ["None", k.answer === "not_business" ? "st_not_business" : "st_cancelled"])
      : mineToDo ? (late ? ["Negative", "st_late"] : ["Critical", "st_todo"]) : ["Information", "st_agent_works"];
    out.push({ id: "k~" + encodeURIComponent(k.key), type: split ? "split" : "task", raw: k, bucket: !open ? "done" : mineToDo ? "todo" : "mine",
      icon: split ? "receipt" : k.kind === "invoice" ? "receipt" : k.kind === "doc" ? "document" : "task", title: tx(k.title, lang) || k.key,
      sub: [k.vendor, k.amount != null ? c.fmt.money(k.amount) : "", k.due ? c.t("due_by", c.fmt.dayShort(k.due)) : ""].filter(Boolean).join(" · "),
      at: k.created_at, due: k.due, state: st[0], status: c.t(st[1]), agent: k.kind === "doc" ? "lisa" : "jonas", text: tx(k.detail, lang), facts,
      steps: [{ title: c.t("step_task_new"), sub: c.fmt.dayShort(k.created_at), state: "Positive", icon: "task" },
        open ? { title: mineToDo ? c.t("step_task_you") : c.t("step_task_agent"), sub: "", state: mineToDo ? "Critical" : "Information", icon: mineToDo ? "pending" : "ai" }
          : { title: c.t(st[1]), sub: k.done_at ? c.fmt.dayShort(k.done_at) : "", state: st[0] === "Positive" ? "Positive" : "None", icon: "status-completed" }],
      actions: mineToDo ? acts : [], quick: mineToDo ? (split ? ["biz", "priv"] : k.kind === "invoice" && k.answer !== "uploaded" ? ["upload"] : ["done"]) : [] });
  });

  // 4. Receipts: whose money / does an e-mail receipt count
  (R.list || []).forEach((r) => {
    const d = r.data || {}, name = [d.merchant, d.total != null ? c.fmt.money(d.total) : ""].filter(Boolean).join(" · ");
    const facts = [[c.t("f_vendor"), d.merchant || "—"], [c.t("f_amount"), c.fmt.money(d.total)], [c.t("f_date"), d.date ? c.fmt.dayLong(d.date) : "—"]];
    if (d.approve === "pending" && r.status !== "rejected") {
      if (d.email && (d.email.from || d.email.subject)) facts.push([c.t("f_mail"), [d.email.from, d.email.subject].filter(Boolean).join(" · ")]);
      out.push({ id: "a" + r.id, type: "approve", raw: r, bucket: "todo", icon: "email", title: c.t("rc_counts_q"), sub: name, at: r.at, state: "Critical", status: c.t("st_todo"),
        agent: "jonas", facts, text: c.t("rc_counts_hint"), steps: [], actions: [{ id: "yes", text: c.t("a_counts"), design: "Emphasized" }, { id: "no", text: c.t("a_not_counts"), design: "Default" }], quick: ["yes", "no"] });
    } else if (d.confirm === "pending") {
      out.push({ id: "c" + r.id, type: "confirm", raw: r, bucket: "todo", icon: "wallet", title: c.t("rc_whose_q"), sub: name, at: r.at, state: "Critical", status: c.t("st_todo"),
        agent: "jonas", facts, text: c.t("rc_whose_hint"), steps: [],
        actions: [{ id: "company", text: c.t("a_paid_company"), design: "Emphasized" }, { id: "cash", text: c.t("a_paid_cash"), design: "Default" }, { id: "card", text: c.t("a_paid_card"), design: "Default" }], quick: ["company", "cash", "card"] });
    }
  });

  // 5. Duties (e.g. all receipts of last month by the 5th) and documents that run out
  (P.duties || []).filter((u) => !u.done).forEach((u) => {
    const late = u.due && u.due < today;
    out.push({ id: "d~" + encodeURIComponent(u.id), type: "duty", raw: u, bucket: "todo", icon: "checklist-item", title: tx(u.title, lang) || u.id,
      sub: u.due ? c.t("due_by", c.fmt.dayShort(u.due)) : "", due: u.due, at: u.due, state: late ? "Negative" : "Critical", status: c.t(late ? "st_late" : "st_todo"),
      agent: "jonas", facts: u.due ? [[c.t("f_due"), c.fmt.dayLong(u.due)]] : [], text: c.t("duty_hint"), steps: [],
      actions: [{ id: "upload", text: c.t("a_upload"), design: "Emphasized" }], quick: ["upload"] });
  });
  const docs = P.documents || {};
  Object.keys(docs).forEach((k) => {
    const x = docs[k] || {}; if (!x.expires) return;
    const n = c.fmt.until(x.expires); if (n == null || n > 60) return;
    const nm = c.docName(k);
    out.push({ id: "x~" + encodeURIComponent(k), type: "doc", raw: x, bucket: "todo", icon: "badge", title: n < 0 ? c.t("doc_gone", null, { d: nm }) : c.t("doc_soon", n, { d: nm }),
      sub: c.t("valid_until", null, { d: c.fmt.date(x.expires) }), due: x.expires, at: x.expires, state: n <= 14 ? "Negative" : "Critical", status: c.t(n < 0 ? "st_late" : "st_todo"),
      agent: "lisa", facts: [[c.t("f_document"), nm], [c.t("f_valid"), c.fmt.date(x.expires)]], text: c.t("doc_hint"), steps: [],
      actions: [{ id: "upload_doc", text: c.t("a_upload_doc"), design: "Emphasized" }], quick: ["upload_doc"] });
  });

  // 6. Car times: the owner decides wishes; employees see their own
  const C = c.cars();
  if (C) {
    if (c.owner()) (C.all || []).filter((w) => w.status === "wish").forEach((w) => {
      out.push({ id: "w" + w.id, type: "wish", raw: w, bucket: "todo", icon: "car-rental", title: c.t("cs_wish_of", null, { n: w.name || "" }),
        sub: [w.vehicle, c.fmt.when(w.from) + " – " + c.fmt.time(w.to)].filter(Boolean).join(" · "), at: w.from, state: "Critical", status: c.t("st_waits_you"),
        agent: "daniel", text: w.note || "", facts: [[c.t("f_vehicle"), w.vehicle || "—"], [c.t("f_from"), c.fmt.when(w.from)], [c.t("f_to"), c.fmt.when(w.to)]], steps: [],
        actions: [{ id: "ok", text: c.t("a_confirm"), design: "Emphasized" }, { id: "no", text: c.t("a_decline"), design: "Negative", confirm: "q_decline" }], quick: ["ok", "no"] });
    });
    else (C.mine || []).forEach((w) => {
      const open = w.status === "wish", st = w.status === "ok" ? ["Positive", "st_confirmed"] : w.status === "no" ? ["Negative", "st_other_way"] : ["Information", "st_wish"];
      out.push({ id: "w" + w.id, type: "mywish", raw: w, bucket: open ? "mine" : "done", icon: "car-rental", title: c.t("cs_my_wish"),
        sub: [w.vehicle, c.fmt.when(w.from) + " – " + c.fmt.time(w.to)].filter(Boolean).join(" · "), at: w.from, state: st[0], status: c.t(st[1]),
        agent: "daniel", text: c.t("cs_note"), facts: [[c.t("f_vehicle"), w.vehicle || "—"], [c.t("f_from"), c.fmt.when(w.from)], [c.t("f_to"), c.fmt.when(w.to)]], steps: [], actions: [] });
    });
  }

  // 7. Owner: bills due within 7 days or late
  if (c.owner() && c.bills()) {
    const wk = c.addDays(today, 7);
    openBills(c.bills()).filter((r) => r.data.due_date && r.data.due_date <= wk).forEach((r) => {
      const d = r.data, late = d.due_date < today;
      out.push({ id: "b" + r.id, type: "bill", raw: r, bucket: "todo", icon: "monitor-payments", title: c.t(late ? "bill_late" : "bill_due", null, { n: d.merchant || "" }),
        sub: c.fmt.money(d.total) + " · " + c.t("due_by", c.fmt.dayShort(d.due_date)), due: d.due_date, at: r.at, state: late ? "Negative" : "Critical", status: c.t(late ? "st_late" : "st_due"),
        agent: "jonas", facts: [[c.t("f_vendor"), d.merchant || "—"], [c.t("f_amount"), c.fmt.money(d.total)], [c.t("f_due"), c.fmt.dayLong(d.due_date)]].concat((d.flags || []).map((f) => [c.t("f_hint"), f])),
        text: "", steps: [], actions: [{ id: "paid", text: c.t("a_paid"), design: "Emphasized", confirm: "q_paid" }], quick: ["paid"] });
    });
  }

  // 8. Before the first day: the personnel questionnaire
  if (P.status === "planned" && !(c.onb() && c.onb().submitted_at)) {
    out.push({ id: "onb", type: "onb", raw: null, bucket: "todo", icon: "survey", title: c.t("onb_title"), sub: P.start ? c.t("onb_by", null, { d: c.fmt.date(P.start) }) : "",
      due: P.start, at: P.start, state: "Critical", status: c.t("st_todo"), agent: "lisa", text: c.t("onb_sub"), facts: [], steps: [],
      actions: [{ id: "open", text: c.t("a_fill_in"), design: "Emphasized" }], quick: ["open"] });
  }

  const key = (x) => (x.due || "9999") + (x.at || "");
  out.sort((a, b) => a.bucket === "todo" && b.bucket === "todo" ? (key(a) < key(b) ? -1 : 1) : String(b.at || "").localeCompare(String(a.at || "")));
  return out;
}

// Runs one action; resolves with a short text for the toast (or null when a dialog took over).
export async function runWork(c, it, a, note) {
  const r = it.raw;
  switch (it.type) {
    case "req":
      if (a === "withdraw") { c.setData(await c.rpc("team_request_withdraw", { p_request: r.id })); return c.t("t_withdrawn"); }
      break;
    case "treq": {
      const P = await c.rpc("team_owner_request_decide", { p_request: r.id, p_decision: a, p_note: note || null });
      c.setPerson(it.person.id, P); c.reloadPeople();
      return c.t("t_decided", null, { n: String(it.person.name || "").split(" ")[0] });
    }
    case "split":
      c.setReceipts(await c.rpc("team_task_answer", { p_task: r.key, p_answer: a === "biz" ? "done" : "not_business" })); return c.t("t_saved");
    case "task":
      if (a === "link") { window.open(r.link, "_blank", "noopener"); return null; }
      if (a === "upload") { c.upload({ task: r.key, paid: "company", note: r.key + (r.vendor ? " " + r.vendor : "") }); return null; }
      if (a === "upload_doc") { c.upload({ task: r.key, hint: "doc", note: r.key }); return null; }
      c.setReceipts(await c.rpc("team_task_answer", { p_task: r.key, p_answer: a })); return c.t("t_saved");
    case "approve":
      c.setReceipts(await c.rpc("team_receipt_approve", { p_id: r.id, p_ok: a === "yes" })); return c.t(a === "yes" ? "t_counts" : "t_not_counts");
    case "confirm":
      c.setReceipts(await c.rpc("team_receipt_confirm", { p_id: r.id, p_paid: a })); return c.t("t_saved");
    case "duty": c.upload({}); return null;
    case "doc": c.upload({ hint: "doc" }); return null;
    case "wish":
      c.setCars(await c.rpc("team_car_decide", { p_wish: r.id, p_ok: a === "ok", p_note: note || null })); return c.t("t_saved");
    case "bill":
      await c.rpc("team_owner_bill_paid", { p_id: r.id, p_paid: true }); c.reloadBills(); return c.t("t_paid");
    case "onb": c.classic("#home"); return null;
  }
  return null;
}
