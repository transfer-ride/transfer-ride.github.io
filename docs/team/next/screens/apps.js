// © Transfer. Apps – the launchpad: one tile per app, a number on the tile when it matters.
export const meta = { id: "apps", owner: "next" };

export async function render(c, el) {
  const { t, esc, fmt } = c, D = c.data() || {}, P = D.profile || {}, R = c.receipts() || {}, own = c.owner();
  const work = c.work(), lv = c.leaveLeft(), ns = c.nextShift();
  const n = {
    timeoff: lv ? [fmt.num(lv.left), t("days_left")] : null,
    schedule: ns ? [fmt.dayShort(ns.day), c.isAppt(ns) ? ns.start : ns.start + "–" + ns.end] : null,
    pay: (D.payslips || []).length ? [String((D.payslips || []).length), t("payslips_n", (D.payslips || []).length)] : null,
    expenses: R.owed > 0 ? [fmt.money(R.owed), t("owed_short"), "pos"] : null,
    documents: (() => { const d = P.documents || {}, soon = Object.keys(d).filter((k) => d[k] && d[k].expires && fmt.until(d[k].expires) <= 60).length; return soon ? [String(soon), t("docs_soon_n", soon), "crit"] : null; })(),
    requests: (() => { const m = work.filter((x) => x.bucket === "mine").length; return m ? [String(m), t("open_n", m)] : null; })(),
    news: (() => { const u = (D.posts || []).filter((p) => !p.read_at).length; return u ? [String(u), t("new_n", u)] : null; })(),
    carslots: (() => { const C = c.cars(); const s = C && (C.slots || []).length; return s ? [String(s), t("free_n", s)] : null; })(),
    approvals: (() => { const x = work.filter((w) => w.bucket === "todo").length; return x ? [String(x), t("waiting_n", x), "crit"] : null; })(),
    team: (() => { const p = c.people(); return p ? [String(p.length), t("people_n", p.length)] : null; })(),
    payments: (() => { const ob = c.openBills(), today = fmt.today(), late = ob.filter((r) => r.data.due_date && r.data.due_date < today).length; return ob.length ? [String(ob.length), late ? t("late_n", late) : t("open_n", ob.length), late ? "neg" : ""] : null; })(),
    fleet: (() => { const v = P.vehicles || []; return v.length ? [String(v.length), t("cars_n", v.length)] : null; })(),
  };
  const tile = (a) => {
    const k = n[a.id];
    return '<button type="button" class="tn-tile" data-app="' + esc(a.id) + '"><span class="tn-tile-t">' + esc(t(a.t)) + '</span><span class="tn-tile-s">' + esc(t(a.s)) + "</span>" +
      '<ui5-icon class="tn-tile-ic" name="' + esc(a.icon) + '"></ui5-icon><span class="tn-tile-f">' + (k ? '<span class="tn-tile-n ' + (k[2] || "") + '">' + esc(k[0]) + '</span><span class="tn-tile-u">' + esc(k[1]) + "</span>" : "<span></span>") + "</span></button>";
  };
  const mine = c.APPS.filter((a) => !a.boss && (!a.only || P.status === a.only)), boss = own ? c.APPS.filter((a) => a.boss) : [];
  let h = '<div class="tn-page"><div class="tn-head"><ui5-title level="H3">' + esc(t("nav_apps")) + "</ui5-title></div>";
  if (boss.length) h += '<section class="tn-sec"><div class="tn-sec-h"><ui5-title level="H5">' + esc(t("apps_team")) + '</ui5-title></div><div class="tn-tiles">' + boss.map(tile).join("") + "</div></section>";
  h += '<section class="tn-sec"><div class="tn-sec-h"><ui5-title level="H5">' + esc(t("apps_mine")) + '</ui5-title></div><div class="tn-tiles">' + mine.map(tile).join("") + "</div></section>";
  h += '<section class="tn-sec"><div class="tn-sec-h"><ui5-title level="H5">' + esc(t("quick")) + '</ui5-title></div><div class="tn-quick">' +
    [["leave", "general-leave-request", "qa_leave"], ["receipt", "camera", "qa_receipt"], ["sick", "alert", "qa_sick"], ["swap", "history", "qa_swap"], ["payslip", "wallet", "qa_payslip"], ["ask", "ai", "qa_ask"]]
      .map((x) => '<button type="button" class="tn-qa" data-qa="' + x[0] + '"><span class="ic"><ui5-icon name="' + x[1] + '"></ui5-icon></span>' + esc(t(x[2])) + "</button>").join("") + "</div></section>";
  h += '<p class="tn-hint" style="margin-top:2rem;text-align:center"><ui5-link data-classic="1">' + esc(t("um_classic")) + "</ui5-link></p></div>";
  el.innerHTML = h;
  if (!el._bound) {
    el._bound = true;
    el.addEventListener("click", (e) => {
      const a = e.target.closest("[data-app]"); if (a) { const x = c.APPS.find((y) => y.id === a.dataset.app); return c.go(x.go || "#/apps/" + x.id); }
      const q = e.target.closest("[data-qa]"); if (q) return c.ui.quick(q.dataset.qa);
      if (e.target.closest("[data-classic]")) c.classic("");
    });
  }
}
