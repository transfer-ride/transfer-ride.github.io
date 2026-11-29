// © Transfer. Transfer Team Next – shared screen parts: a work item row, inline work buttons, quick actions and their dialogs.
// Screens reach these through ctx.ui (bound to ctx), so no screen imports another one.

export function workRow(c, it, quick) {
  const { esc } = c;
  const q = quick && it.quick && it.quick.length ? '<div class="tn-wi-q">' + it.quick.map((a) => { const x = it.actions.find((y) => y.id === a); return x ? '<ui5-button data-wa="' + esc(a) + '" data-wid="' + esc(it.id) + '" design="' + esc(x.design === "Negative" ? "Negative" : x.design || "Default") + '">' + esc(x.text) + "</ui5-button>" : ""; }).join("") + "</div>" : "";
  return '<div class="tn-wi"><span class="tn-wi-ic ' + esc(it.state) + '"><ui5-icon name="' + esc(it.icon) + '"></ui5-icon></span><div class="tn-wi-main">' +
    '<div class="tn-wi-t">' + esc(it.title) + "</div>" + (it.sub ? '<div class="tn-wi-s">' + esc(it.sub) + "</div>" : "") +
    '<div class="tn-wi-meta"><ui5-tag design="' + c.tagDesign(it.state) + '" hide-state-icon>' + esc(it.status) + "</ui5-tag>" + (it.at ? '<span class="tn-small tn-muted">' + esc(it.due ? c.fmt.dayShort(it.due) : c.fmt.ago(it.at)) + "</span>" : "") + "</div>" + q + "</div></div>";
}
// Clicks on inline work buttons (approve/decline/done …) anywhere on a screen.
export function bindWork(c, el) {
  el.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-wa]"); if (!b) return;
    e.stopPropagation(); e.preventDefault();
    const it = c.work().find((x) => x.id === b.dataset.wid); if (!it) return;
    b.loading = true; await c.run(it, b.dataset.wa); b.loading = false;
  }, true);
}


// Quick actions from Home (and the Apps page).
export async function quick(c, k) {
  if (k === "leave") return c.go("#/apps/timeoff/new");
  if (k === "receipt") return c.upload({ mode: "cam" });
  if (k === "sick") return c.go("#/apps/timeoff/sick");
  if (k === "swap") return requestDialog(c, "shift_swap");
  if (k === "payslip") return requestDialog(c, "payslip");
  if (k === "ask") return c.ask("lisa");
  if (k === "post") return postDialog(c);
  if (k === "appt") return apptDialog(c);
  if (k === "task") return taskDialog(c);
}

// A short request (swap, payslip, pay, document, other) as a dialog.
export async function requestDialog(c, kind) {
  const { t, esc, fmt } = c, today = fmt.today();
  await c.forms();
  let f = "";
  if (kind === "shift_swap") f = '<ui5-label class="tn-flabel" for="rq-d" required>' + esc(t("f_date")) + '</ui5-label><ui5-date-picker id="rq-d" value="' + today + '" value-format="yyyy-MM-dd" min-date="' + today + '" style="width:100%"></ui5-date-picker>';
  if (kind === "payslip") f = '<ui5-label class="tn-flabel" for="rq-m">' + esc(t("f_month")) + '</ui5-label><ui5-date-picker id="rq-m" value="' + today.slice(0, 7) + '" value-format="yyyy-MM" format-pattern="MMMM yyyy" display-format="MMMM yyyy" style="width:100%"></ui5-date-picker>';
  if (kind === "document") f = '<ui5-label class="tn-flabel" for="rq-doc" required>' + esc(t("which_doc")) + '</ui5-label><ui5-input id="rq-doc" placeholder="' + esc(t("doc_ph")) + '" style="width:100%"></ui5-input>';
  const body = f + '<ui5-label class="tn-flabel" for="rq-t">' + esc(kind === "other" || kind === "raise" ? t("why") : t("msg")) + '</ui5-label><ui5-textarea id="rq-t" rows="3" growing growing-max-rows="8" style="width:100%"></ui5-textarea>';
  return c.dialog({ title: t("k_" + kind), form: true, body, buttons: [{ id: "send", text: t("send"), design: "Emphasized" }, { id: "cancel", text: t("cancel") }],
    onButton: async (id, d) => {
      if (id !== "send") return true;
      const txt = (d.querySelector("#rq-t").value || "").trim(), det = {};
      if (kind === "shift_swap") det.date = d.querySelector("#rq-d").value;
      if (kind === "payslip") det.month = String(d.querySelector("#rq-m").value || "").slice(0, 7);
      if (kind === "document") det.document = (d.querySelector("#rq-doc").value || "").trim();
      if (!txt && !Object.values(det).some(Boolean)) { c.toast(t("fill_in")); return false; }
      c.setData(await c.rpc("team_request", { p_kind: kind, p_text: txt, p_details: det }));
      c.toast(t("sent_ok")); setTimeout(() => c.go("#/inbox/mine"), 50); return true;
    } });
}

async function postDialog(c) {
  const { t, esc } = c;
  return c.dialog({ title: t("qa_post"), form: true, body: '<ui5-label class="tn-flabel" for="np-t" required>' + esc(t("np_title")) + '</ui5-label><ui5-input id="np-t" maxlength="120" style="width:100%"></ui5-input>' +
    '<ui5-label class="tn-flabel" for="np-b">' + esc(t("np_body")) + '</ui5-label><ui5-textarea id="np-b" rows="5" growing growing-max-rows="12" style="width:100%"></ui5-textarea>' +
    '<ui5-checkbox id="np-p" text="' + esc(t("np_pin")) + '" style="margin-top:.5rem"></ui5-checkbox><div class="tn-hint">' + esc(t("np_hint")) + "</div>",
    buttons: [{ id: "send", text: t("np_send"), design: "Emphasized" }, { id: "cancel", text: t("cancel") }],
    onButton: async (id, d) => {
      if (id !== "send") return true;
      const ti = (d.querySelector("#np-t").value || "").trim(), bo = (d.querySelector("#np-b").value || "").trim();
      if (!ti) { c.toast(t("fill_in")); return false; }
      c.setData(await c.rpc("team_owner_post", { p_title: ti, p_body: bo, p_pinned: !!d.querySelector("#np-p").checked }));
      c.toast(t("np_sent")); return true;
    } });
}

async function apptDialog(c) {
  const { t, esc, fmt } = c, tom = c.addDays(fmt.today(), 1);
  await c.forms();
  return c.dialog({ title: t("qa_appt"), form: true, body: '<ui5-label class="tn-flabel" for="ap-w" required>' + esc(t("ap_what")) + '</ui5-label><ui5-input id="ap-w" maxlength="200" placeholder="' + esc(t("ap_ph")) + '" style="width:100%"></ui5-input>' +
    '<ui5-label class="tn-flabel" for="ap-d" required>' + esc(t("f_date")) + '</ui5-label><ui5-date-picker id="ap-d" value="' + tom + '" value-format="yyyy-MM-dd" min-date="' + fmt.today() + '" style="width:100%"></ui5-date-picker>' +
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:.75rem"><div><ui5-label class="tn-flabel" for="ap-s">' + esc(t("ap_start")) + '</ui5-label><ui5-time-picker id="ap-s" value="10:00" format-pattern="HH:mm" value-format="HH:mm" display-format="HH:mm" style="width:100%"></ui5-time-picker></div>' +
    '<div><ui5-label class="tn-flabel" for="ap-e">' + esc(t("ap_end")) + '</ui5-label><ui5-time-picker id="ap-e" value="" format-pattern="HH:mm" value-format="HH:mm" display-format="HH:mm" style="width:100%"></ui5-time-picker></div></div><div class="tn-hint">' + esc(t("ap_hint")) + "</div>",
    buttons: [{ id: "save", text: t("save"), design: "Emphasized" }, { id: "cancel", text: t("cancel") }],
    onButton: async (id, d) => {
      if (id !== "save") return true;
      const w = (d.querySelector("#ap-w").value || "").trim(), day = d.querySelector("#ap-d").value, st = d.querySelector("#ap-s").value || "10:00", en = d.querySelector("#ap-e").value;
      if (!w || !day) { c.toast(t("fill_in")); return false; }
      await c.rpc("team_owner_appt_add", { p_title: w, p_day: day, p_start: st.slice(0, 5), p_end: en ? en.slice(0, 5) : null });
      c.toast(t("saved")); c.refresh(); return true;
    } });
}

async function taskDialog(c) {
  const { t, esc } = c;
  await c.forms();
  return c.dialog({ title: t("qa_task"), form: true, body: '<ui5-label class="tn-flabel" for="tk-w" required>' + esc(t("tk_what")) + '</ui5-label><ui5-input id="tk-w" maxlength="200" style="width:100%"></ui5-input>' +
    '<ui5-label class="tn-flabel" for="tk-d">' + esc(t("f_due")) + '</ui5-label><ui5-date-picker id="tk-d" value-format="yyyy-MM-dd" style="width:100%"></ui5-date-picker>',
    buttons: [{ id: "save", text: t("save"), design: "Emphasized" }, { id: "cancel", text: t("cancel") }],
    onButton: async (id, d) => {
      if (id !== "save") return true;
      const w = (d.querySelector("#tk-w").value || "").trim(); if (!w) { c.toast(t("fill_in")); return false; }
      c.setReceipts(await c.rpc("team_task_add", { p_title: w, p_due: d.querySelector("#tk-d").value || null })); c.toast(t("saved")); return true;
    } });
}
