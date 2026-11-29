// © Transfer. Inbox – everything that waits, in one list (To do / My requests / Done), and the object page of one item
// with its process steps and the actions at the bottom. Big screen: list left, item right (split on the hinge).
export const meta = { id: "inbox", owner: "next" };

const BUCKETS = [["todo", "ib_todo"], ["mine", "ib_mine"], ["done", "ib_done"]];
const FILTERS = [["all", "f_all"], ["req", "fl_requests"], ["rc", "fl_receipts"], ["task", "fl_tasks"], ["car", "fl_cars"], ["bill", "fl_bills"]];
const FOF = { req: "req", treq: "req", mywish: "car", wish: "car", task: "task", split: "rc", approve: "rc", confirm: "rc", duty: "task", doc: "task", bill: "bill", onb: "task" };
let filter = "all";

export async function render(c, el, params) {
  const { t, esc } = c, all = c.work();
  const p0 = params[0] || "todo";
  const item = BUCKETS.some((b) => b[0] === p0) ? null : all.find((x) => x.id === p0);
  const bucket = item ? item.bucket : BUCKETS.some((b) => b[0] === p0) ? p0 : "todo";
  if (!item && p0 !== bucket && params[0]) { // an item that is gone (done meanwhile)
    el.innerHTML = '<div class="tn-page">' + head(c, true) + '<ui5-illustrated-message name="SuccessCheckMark" design="Spot" title-text="' + esc(t("ib_gone")) + '" subtitle-text="' + esc(t("ib_gone_sub")) + '"><ui5-button design="Emphasized" data-go="#/inbox">' + esc(t("nav_inbox")) + "</ui5-button></ui5-illustrated-message></div>";
    bind(c, el); return;
  }
  const list = listHtml(c, all, bucket, item && item.id);
  if (c.wide()) {
    el.innerHTML = '<div class="tn-split"><div class="tn-col tn-list-col' + (item ? " tn-has-detail" : "") + '"><div class="tn-page">' + list + '</div></div><div class="tn-col"><div class="tn-page tn-op-wrap">' +
      (item ? objectPage(c, item, false) : '<ui5-illustrated-message name="NoTasks" design="Scene" title-text="' + esc(t("ib_pick")) + '" subtitle-text="' + esc(t("ib_pick_sub")) + '"></ui5-illustrated-message>') + "</div></div></div>";
  } else el.innerHTML = '<div class="tn-page' + (item ? " tn-op-wrap" : "") + '">' + (item ? objectPage(c, item, true) : list) + "</div>";
  bind(c, el);
}

function head(c, back) {
  const { t, esc } = c;
  return '<div class="tn-head">' + (back ? '<ui5-button icon="nav-back" design="Transparent" data-back="#/inbox" accessible-name="' + esc(t("back")) + '"></ui5-button>' : "") +
    '<ui5-title level="H3">' + esc(t("nav_inbox")) + "</ui5-title></div>";
}

function listHtml(c, all, bucket, selId) {
  const { t, esc } = c;
  const inB = all.filter((x) => x.bucket === bucket), has = new Set(inB.map((x) => FOF[x.type]));
  if (filter !== "all" && !has.has(filter)) filter = "all";
  const shown = inB.filter((x) => filter === "all" || FOF[x.type] === filter);
  let h = head(c, false);
  h += '<ui5-tabcontainer id="ib-tabs" class="tn-ib-tabs" collapsed>' + BUCKETS.map((b) => {
    const n = all.filter((x) => x.bucket === b[0]).length;
    return '<ui5-tab data-b="' + b[0] + '" text="' + esc(t(b[1])) + '"' + (b[0] !== "done" && n ? ' additional-text="' + n + '"' : "") + (b[0] === bucket ? " selected" : "") + "></ui5-tab>";
  }).join("") + "</ui5-tabcontainer>";
  if (has.size > 1) h += '<div class="tn-chips">' + FILTERS.filter((f) => f[0] === "all" || has.has(f[0])).map((f) =>
    '<ui5-tag interactive data-f="' + f[0] + '" design="' + (filter === f[0] ? "Information" : "Neutral") + '" hide-state-icon size="L">' + esc(t(f[1])) + "</ui5-tag>").join("") + "</div>";
  if (!shown.length) return h + '<ui5-illustrated-message name="' + (bucket === "todo" ? "NoTasks" : "NoEntries") + '" design="Spot" title-text="' + esc(t(bucket === "todo" ? "ib_empty_todo" : bucket === "mine" ? "ib_empty_mine" : "ib_empty_done")) + '" subtitle-text="' + esc(t(bucket === "todo" ? "ib_empty_todo_sub" : "ib_empty_sub")) + '"></ui5-illustrated-message>';
  return h + '<ui5-card class="tn-card" style="margin-top:.5rem"><ui5-list separators="Inner" accessible-name="' + esc(t("nav_inbox")) + '">' + shown.slice(0, bucket === "done" ? 50 : 200).map((it) =>
    '<ui5-li-custom class="tn-li" type="Active" data-open="' + esc(it.id) + '"' + (it.id === selId ? " selected" : "") + ">" + c.ui.workRow(it, bucket === "todo") + "</ui5-li-custom>").join("") + "</ui5-list></ui5-card>";
}

export function objectPage(c, it, phone) {
  const { t, esc } = c;
  const ag = c.AGENTS.find((a) => a.k === it.agent) || c.AGENTS[0];
  let h = '<div class="tn-op"><div class="tn-op-head"><div class="tn-op-top">' + (phone ? '<ui5-button icon="nav-back" design="Transparent" data-back="#/inbox' + (it.bucket === "todo" ? "" : "/" + it.bucket) + '" accessible-name="' + esc(t("back")) + '"></ui5-button>' : "") +
    '<span class="tn-wi-ic ' + esc(it.state) + '"><ui5-icon name="' + esc(it.icon) + '"></ui5-icon></span><ui5-title level="H3" wrapping-type="Normal">' + esc(it.title) + "</ui5-title></div>" +
    '<div class="tn-op-meta"><ui5-tag design="' + c.tagDesign(it.state) + '">' + esc(it.status) + "</ui5-tag>" + (it.person ? "<span>" + esc(it.person.name) + "</span>" : "") + (it.at ? '<span class="tn-small">' + esc(c.fmt.when(it.at)) + "</span>" : "") + "</div>";
  if ((it.facts || []).length) h += '<div class="tn-facts">' + it.facts.map((f) => '<div><div class="tn-fact-l">' + esc(f[0]) + '</div><div class="tn-fact-v">' + esc(f[1]) + "</div></div>").join("") + "</div>";
  h += "</div>";
  if (it.text) h += '<section class="tn-sec"><div class="tn-sec-h"><ui5-title level="H5">' + esc(t(it.type === "req" || it.type === "treq" ? "op_text" : "op_details")) + '</ui5-title></div><ui5-card class="tn-card"><div class="tn-card-body" style="padding-top:1rem"><p class="tn-pre">' + esc(it.text) + "</p></div></ui5-card></section>";
  if (it.answer) h += '<section class="tn-sec"><div class="tn-sec-h"><ui5-title level="H5">' + esc(t("op_answer", null, { n: ag.n })) + '</ui5-title><ui5-tag design="Set2" color-scheme="6">' + esc(t("ai_label")) + '</ui5-tag></div><ui5-card class="tn-card"><div class="tn-card-body" style="padding-top:1rem"><p class="tn-pre tn-answer">' + esc(it.answer) + "</p></div></ui5-card></section>";
  if ((it.steps || []).length) h += '<section class="tn-sec"><div class="tn-sec-h"><ui5-title level="H5">' + esc(t("op_process")) + '</ui5-title></div><ui5-card class="tn-card"><div class="tn-card-body" style="padding-top:.5rem"><ui5-timeline accessible-name="' + esc(t("op_process")) + '">' +
    it.steps.map((s) => '<ui5-timeline-item icon="' + esc(s.icon) + '" title-text="' + esc(s.title) + '" subtitle-text="' + esc(s.sub || "") + '" state="' + esc(s.state || "None") + '"></ui5-timeline-item>').join("") + "</ui5-timeline></div></ui5-card></section>";
  const acts = (it.actions || []).slice();
  h += '<div class="tn-op-foot"><ui5-bar design="FloatingFooter">' +
    '<ui5-button slot="startContent" design="Transparent" icon="discussion-2" data-ask="' + esc(it.id) + '">' + esc(t("a_ask")) + "</ui5-button>" +
    acts.map((a) => '<ui5-button slot="endContent" data-wa="' + esc(a.id) + '" data-wid="' + esc(it.id) + '" design="' + esc(a.design || "Default") + '">' + esc(a.text) + "</ui5-button>").join("") +
    "</ui5-bar></div></div>";
  return h;
}

function bind(c, el) {
  if (el._bound) return; el._bound = true;
  c.ui.bindWork(el);
  el.addEventListener("tab-select", (e) => { const b = e.detail.tab && e.detail.tab.dataset.b; if (b) c.go(b === "todo" ? "#/inbox" : "#/inbox/" + b); });
  el.addEventListener("click", (e) => {
    const f = e.target.closest("[data-f]"); if (f) { filter = f.dataset.f; return render(c, el, c.route().parts); }
    const bk = e.target.closest("[data-back]"); if (bk) return c.back(bk.dataset.back);
    const o = e.target.closest("[data-open]");
    if (o) {
      const id = o.dataset.open, it = c.work().find((x) => x.id === id), det = el.querySelector(".tn-split > .tn-col + .tn-col .tn-page");
      if (!c.wide() || !it || !det) return c.go("#/inbox/" + id);
      // big screen: keep the list as it is, only the right side changes
      c.replace("#/inbox/" + id);
      el.querySelectorAll("[data-open]").forEach((x) => { x.selected = x.dataset.open === id; });
      det.innerHTML = objectPage(c, it, false); det.parentNode.scrollTop = 0;
      return;
    }
    const a = e.target.closest("[data-ask]");
    if (a) { const it = c.work().find((x) => x.id === a.dataset.ask); if (it) c.ask(it.agent || "lisa", c.t("ask_about", null, { n: it.title }) + " "); return; }
    const g = e.target.closest("[data-go]"); if (g) c.go(g.dataset.go);
  });
}
