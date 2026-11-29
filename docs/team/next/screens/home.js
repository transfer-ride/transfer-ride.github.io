// © Transfer. Home – "For you today": greeting, what needs you, quick actions, your day, your numbers, news.
export const meta = { id: "home", owner: "next" };

export async function render(c, el) {
  const { t, esc, fmt } = c, D = c.data() || {}, P = D.profile || {}, owner = c.owner();
  const work = c.work(), todo = work.filter((x) => x.bucket === "todo"), mine = work.filter((x) => x.bucket === "mine");
  const ns = c.nextShift(), lv = c.leaveLeft(), R = c.receipts() || {};
  const hour = +new Date().toLocaleTimeString("en-GB", { timeZone: "Europe/Berlin", hour: "2-digit", hourCycle: "h23" });
  const hello = t(hour < 11 ? "hello_morning" : hour < 18 ? "hello_day" : "hello_evening", null, { n: c.firstName() });
  let h = '<div class="tn-page">';
  if (c.isStale()) h += '<ui5-message-strip class="tn-stale" design="Critical" hide-close-button>' + esc(t("stale")) + "</ui5-message-strip>";

  // 1. greeting
  h += '<ui5-hero-banner class="tn-hero" overline-text="' + esc(fmt.todayLong()) + '" header-text="' + esc(hello) + '">' +
    '<div class="tn-hero-line">' + esc(todo.length ? t("hero_todo", todo.length) : t("hero_clear")) + "</div>" +
    (c.demo ? '<ui5-tag slot="actions" design="Set2" color-scheme="7">' + esc(t("demo")) + "</ui5-tag>" : "") + "</ui5-hero-banner>";

  // push nudge (once a day at most)
  if (c.push.state() === "default" && c.load("team_push_no") !== fmt.today()) h += '<ui5-message-strip design="Information" id="hm-push" style="margin-top:1rem">' + esc(t("push_nudge")) +
    ' <ui5-link id="hm-push-on">' + esc(t("push_on")) + "</ui5-link></ui5-message-strip>";

  // 2. needs you
  h += '<section class="tn-sec" style="margin-top:1.25rem"><div class="tn-sec-h"><ui5-title level="H4">' + esc(t("needs_you")) + (todo.length ? " (" + todo.length + ")" : "") + "</ui5-title>" +
    (todo.length ? '<ui5-link href="#/inbox">' + esc(t("show_all")) + "</ui5-link>" : "") + "</div>";
  h += todo.length ? '<ui5-card class="tn-card"><ui5-list separators="Inner" id="hm-todo">' + todo.slice(0, 3).map((it) =>
    '<ui5-li-custom class="tn-li" type="Active" data-open="' + esc(it.id) + '">' + c.ui.workRow(it, true) + "</ui5-li-custom>").join("") + "</ui5-list></ui5-card>"
    : '<ui5-card class="tn-card"><div class="tn-card-body" style="padding-top:1rem"><div class="tn-row"><ui5-icon name="status-completed" style="color:var(--sapPositiveElementColor)"></ui5-icon><span class="tn-grow">' + esc(t("all_done")) + "</span></div></div></ui5-card>";
  h += "</section>";

  // 3. quick actions
  const qa = [["leave", "general-leave-request", "qa_leave"], ["receipt", "camera", "qa_receipt"], ["sick", "alert", "qa_sick"], ["swap", "history", "qa_swap"], ["payslip", "wallet", "qa_payslip"], ["ask", "ai", "qa_ask"]];
  if (owner) qa.push(["post", "feed", "qa_post"], ["appt", "appointment-2", "qa_appt"], ["task", "task", "qa_task"]);
  h += '<section class="tn-sec"><div class="tn-sec-h"><ui5-title level="H4">' + esc(t("quick")) + '</ui5-title></div><div class="tn-quick">' + qa.map((x) =>
    '<button type="button" class="tn-qa" data-qa="' + x[0] + '"><span class="ic"><ui5-icon name="' + x[1] + '"></ui5-icon></span>' + esc(t(x[2])) + "</button>").join("") + "</div></section>";

  // 4. my day + numbers
  const cards = [];
  const appt = c.isAppt(ns);
  cards.push('<ui5-card class="tn-card"><ui5-card-header slot="header" interactive data-go="#/apps/schedule" title-text="' + esc(t(appt ? "next_appt" : "next_shift")) + '" subtitle-text="' + esc(ns ? fmt.dayLong(ns.day) : t("no_shift")) + '"><ui5-icon slot="avatar" name="appointment-2"></ui5-icon></ui5-card-header>' +
    '<div class="tn-card-body">' + (ns ? '<div class="tn-kpi">' + esc(appt ? ns.start : ns.start + " – " + ns.end) + "</div>" + (ns.note ? '<div class="tn-muted" style="margin-top:.25rem">' + esc(String(ns.note).replace(/^📅\s*/, "")) + "</div>" : "") : '<div class="tn-muted">' + esc(t("no_shift_sub")) + "</div>") + "</div></ui5-card>");
  if (!owner && lv) cards.push('<ui5-card class="tn-card"><ui5-card-header slot="header" interactive data-go="#/apps/timeoff" title-text="' + esc(t("leave_left")) + '" subtitle-text="' + esc(t("leave_of", null, { n: lv.per, y: fmt.today().slice(0, 4) })) + '"><ui5-icon slot="avatar" name="general-leave-request"></ui5-icon></ui5-card-header>' +
    '<div class="tn-card-body"><div class="tn-kpi">' + esc(fmt.num(lv.left)) + " <small>" + esc(t("days")) + '</small></div><ui5-progress-indicator value="' + Math.max(0, Math.min(100, Math.round(lv.used / Math.max(1, lv.per) * 100))) + '" display-value="' + esc(t("leave_used", null, { n: fmt.num(lv.used) })) + '" style="margin-top:.5rem"></ui5-progress-indicator></div></ui5-card>');
  if (R.owed != null && R.owed > 0) cards.push('<ui5-card class="tn-card"><ui5-card-header slot="header" interactive data-go="#/apps/expenses" title-text="' + esc(t("owed")) + '" subtitle-text="' + esc(t("owed_sub")) + '"><ui5-icon slot="avatar" name="wallet"></ui5-icon></ui5-card-header><div class="tn-card-body"><div class="tn-kpi pos">' + esc(fmt.money(R.owed)) + "</div></div></ui5-card>");
  if (mine.length) cards.push('<ui5-card class="tn-card"><ui5-card-header slot="header" interactive data-go="#/inbox/mine" title-text="' + esc(t("my_open")) + '" subtitle-text="' + esc(t("my_open_sub")) + '"><ui5-icon slot="avatar" name="request"></ui5-icon></ui5-card-header>' +
    '<div class="tn-card-body tn-flush"><ui5-list separators="Inner">' + mine.slice(0, 3).map((it) => '<ui5-li data-open="' + esc(it.id) + '" type="Navigation" description="' + esc(it.status) + '" icon="' + esc(it.icon) + '">' + esc(it.title) + "</ui5-li>").join("") + "</ui5-list></div></ui5-card>");

  // owner: today in the team, fleet, bills
  if (owner) cards.push(ownerToday(c));
  h += '<section class="tn-sec"><div class="tn-sec-h"><ui5-title level="H4">' + esc(t("your_day")) + '</ui5-title></div><div class="tn-grid">' + cards.filter(Boolean).join("") + "</div></section>";

  // 5. news
  const posts = (D.posts || []).filter((p) => (p.category || "news") === "news").slice(0, 3);
  h += '<section class="tn-sec"><div class="tn-sec-h"><ui5-title level="H4">' + esc(t("app_news")) + '</ui5-title><ui5-link href="#/apps/news">' + esc(t("show_all")) + "</ui5-link></div>" +
    (posts.length ? '<ui5-card class="tn-card"><ui5-list separators="Inner">' + posts.map((p) => {
      const tr = p.i18n && p.i18n[c.lang]; const ti = (tr && tr.title) || p.title, bo = (tr && tr.body) || p.body || "";
      return '<ui5-li data-go="#/apps/news" type="Navigation" icon="' + (p.pinned ? "flag" : "feed") + '" description="' + esc(bo.slice(0, 120)) + '" additional-text="' + esc(p.read_at ? "" : t("new")) + '" additional-text-state="Information" wrapping-type="Normal">' + esc(ti) + "</ui5-li>";
    }).join("") + "</ui5-list></ui5-card>" : '<ui5-card class="tn-card"><div class="tn-card-body" style="padding-top:1rem" class="tn-muted">' + esc(t("no_news")) + "</div></ui5-card>") + "</section>";
  h += "</div>";
  el.innerHTML = h;

  if (!el._bound) {
    el._bound = true;
    c.ui.bindWork(el);
    el.addEventListener("click", (e) => {
      const q = e.target.closest("[data-qa]"); if (q) return c.ui.quick(q.dataset.qa);
      const o = e.target.closest("[data-open]"); if (o) return c.go("#/inbox/" + o.dataset.open);
      const g = e.target.closest("[data-go]"); if (g) return c.go(g.dataset.go);
      if (e.target.closest("#hm-push-on")) return c.push.enable(true).then((ok) => { c.toast(ok ? t("push_ok") : t("push_blocked")); render(c, el); });
    });
    el.addEventListener("close", (e) => { if (e.target.id === "hm-push") c.store("team_push_no", c.fmt.today()); });
  }
}

function ownerToday(c) {
  const { t, esc, fmt } = c, today = fmt.today(), rows = [];
  const people = c.people() || [];
  const working = [], away = [];
  people.forEach((x) => {
    const P = c.person(x.id); if (!P) return; const first = String(x.name || "").split(" ")[0];
    const sh = (P.shifts || []).filter((s) => s.day === today && !(s.start === s.end));
    const lv = (P.leave || []).find((l) => l.status !== "rejected" && l.from <= today && l.to >= today);
    if (lv) away.push(first); else if (sh.length) working.push(first + " " + sh[0].start + "–" + sh[0].end);
  });
  if (working.length) rows.push(["employee", t("ow_working"), working.join(", "), "#/apps/team"]);
  if (away.length) rows.push(["general-leave-request", t("ow_away"), away.join(", "), "#/apps/team"]);
  const veh = (c.profile().vehicles || []), in30 = c.addDays(today, 30);
  const crit = veh.reduce((a, v) => a + (v.tasks || []).filter((x) => x.status !== "done" && (x.priority === "critical" || (x.deadline && x.deadline < today))).length, 0);
  const dates = veh.reduce((a, v) => { const ds = [v.hu_due, v.ins_ends, v.ins_cancel_by, v.first_aid]; if (v.service_last && v.service_months) ds.push(c.addDays(v.service_last, Math.round(v.service_months * 30.4)));
    return a + ds.filter((d) => d && (String(d).length === 7 ? d + "-28" : String(d)) <= in30).length; }, 0);
  if (crit) rows.push(["warning", t("ow_cars", crit), "", "#/apps/fleet"]);
  if (dates) rows.push(["calendar", t("ow_cardates", dates), "", "#/apps/fleet"]);
  const ob = c.openBills(), late = ob.filter((r) => r.data.due_date && r.data.due_date < today), wk = ob.filter((r) => r.data.due_date && r.data.due_date >= today && r.data.due_date <= c.addDays(today, 7));
  const sum = (l) => fmt.money(l.reduce((a, r) => a + (Number(r.data.total) || 0), 0));
  if (late.length) rows.push(["monitor-payments", t("ow_bills_late", late.length), sum(late), "#/apps/payments"]);
  if (wk.length) rows.push(["monitor-payments", t("ow_bills_due", wk.length), sum(wk), "#/apps/payments"]);
  if (!c.people()) rows.push(["pending", t("loading"), "", "#/apps/team"]);
  return '<ui5-card class="tn-card"><ui5-card-header slot="header" interactive data-go="#/apps/team" title-text="' + esc(t("ow_today")) + '" subtitle-text="' + esc(t("ow_today_sub", people.length)) + '"><ui5-icon slot="avatar" name="group"></ui5-icon></ui5-card-header>' +
    '<div class="tn-card-body tn-flush">' + (rows.length ? '<ui5-list separators="Inner">' + rows.map((r) => '<ui5-li type="Navigation" icon="' + r[0] + '" data-go="' + r[3] + '" description="' + esc(r[2]) + '" wrapping-type="Normal">' + esc(r[1]) + "</ui5-li>").join("") + "</ui5-list>"
      : '<div class="tn-card-body tn-muted" style="padding-top:.25rem">' + esc(t("ow_quiet")) + "</div>") + "</div></ui5-card>";
}
