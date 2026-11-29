// © Transfer. Assistant – one panel for the four AI agents (Lisa HR, Jonas bookkeeping, Daniel vehicles, Tobias rides).
// Same chat as /team/: one server thread, "[@agent]" on what we send, "Name (role):" on the answers.
// EU AI Act Art. 50: the header and the first line of every thread say that this is an AI that can make mistakes.
export const meta = { id: "assistant", owner: "lisa" };

export function unmount(el) {
  if (!el) return;
  clearInterval(el._timer); el._timer = null;
  if (el._off) { el._off(); el._off = null; }
}

export async function render(c, el, params) {
  const agent = c.AGENTS.some((a) => a.k === params[0]) ? params[0] : "lisa", panel = params[1] === "panel";
  if (el._agent === agent && el._panel === panel && el.querySelector(".tn-chat")) { tabs(c, el, agent); drawMsgs(c, el, agent, false); return; }
  build(c, el, agent, panel);
}

function build(c, el, agent, panel) {
  const { t, esc } = c, a = c.AGENTS.find((x) => x.k === agent);
  const old = el.querySelector("#as-box"), keep = old && el._agent === agent ? old.value : "";
  el._agent = agent; el._panel = panel;
  el.innerHTML = '<div class="tn-chat">' +
    '<div class="tn-chat-head"><div class="tn-chat-top"><ui5-avatar icon="' + a.icon + '" color-scheme="' + a.c + '" size="S"></ui5-avatar><div class="tn-grow"><div class="tn-chat-name">' + esc(a.n + " · " + t(a.r)) + '</div><div class="tn-small tn-muted">' + esc(t("ai_sub")) + "</div></div>" +
      (panel ? '<ui5-button icon="decline" design="Transparent" id="as-close" accessible-name="' + esc(t("close")) + '" tooltip="' + esc(t("close")) + '"></ui5-button>' : "") + "</div>" +
      '<div class="tn-ag-tabs" role="tablist" aria-label="' + esc(t("ag_label")) + '" id="as-tabs"></div></div>' +
    '<div class="tn-msgs" id="as-msgs" aria-live="polite"></div>' +
    '<div class="tn-suggest" id="as-sug">' + a.q.map((q) => '<ui5-button design="Default" data-q="' + esc(q) + '">' + esc(t(q)) + "</ui5-button>").join("") + "</div>" +
    '<form class="tn-composer" id="as-form"><ui5-textarea id="as-box" rows="1" growing growing-max-rows="5" placeholder="' + esc(t("ph_write", null, { n: a.n })) + '" accessible-name="' + esc(t("msg")) + '"></ui5-textarea>' +
      '<ui5-button id="as-send" icon="paper-plane" design="Emphasized" accessible-name="' + esc(t("send")) + '" tooltip="' + esc(t("send")) + '"></ui5-button></form></div>';
  const box = el.querySelector("#as-box"), send = el.querySelector("#as-send"), msgs = el.querySelector("#as-msgs");
  const draft = c.draft(agent); box.value = draft || keep || "";
  tabs(c, el, agent);
  drawMsgs(c, el, agent, true);
  msgs._stick = true; msgs.addEventListener("scroll", () => { msgs._stick = msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < 60; });
  const doSend = () => { const v = String(box.value || "").trim(); if (!v) return; box.value = ""; c.sendChat(agent, v); };
  // the send button must not take the focus: the keyboard stays open between messages
  send.addEventListener("pointerdown", (e) => e.preventDefault());
  send.addEventListener("mousedown", (e) => e.preventDefault());
  send.addEventListener("click", doSend);
  el.querySelector("#as-form").addEventListener("submit", (e) => { e.preventDefault(); doSend(); });
  box.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && matchMedia("(pointer: fine)").matches) { e.preventDefault(); doSend(); } });
  box.addEventListener("focus", () => setTimeout(() => { msgs.scrollTop = msgs.scrollHeight; }, 250));
  el.querySelector("#as-sug").addEventListener("click", (e) => { const b = e.target.closest("[data-q]"); if (b) c.sendChat(agent, t(b.dataset.q)); });
  el.querySelector("#as-tabs").addEventListener("click", (e) => {
    const b = e.target.closest("[data-ag]"); if (!b || b.dataset.ag === el._agent) return;
    const to = b.dataset.ag, draftNow = String(box.value || "");
    if (draftNow.trim()) c.draft(el._agent, draftNow);
    c.setAssistAgent(to);
    if (c.route().tab === "assistant") c.replace("#/assistant/" + to);
    build(c, el, to, panel);
  });
  msgs.addEventListener("click", (e) => { const p = e.target.closest(".tn-pin"); if (p) { p.textContent = p.dataset.pin; setTimeout(() => { p.textContent = "••••"; }, 10000); } });
  const cl = el.querySelector("#as-close"); if (cl) cl.addEventListener("click", () => c.closeAssistant());
  if (draft) setTimeout(() => { box.focus(); }, 300);
  // fresh messages every 4 s while the chat is open
  unmount(el);
  el._off = c.on((what) => { if (what === "chat" && el.isConnected) { tabs(c, el, el._agent); drawMsgs(c, el, el._agent, false); } });
  const pull = () => { if (document.visibilityState === "visible" && el.isConnected) c.loadChat().then((ch) => { if (ch) { tabs(c, el, el._agent); drawMsgs(c, el, el._agent, false); } }).catch(() => {}); };
  pull(); el._timer = setInterval(pull, 4000);
}

function tabs(c, el, agent) {
  const { esc, t } = c, box = el.querySelector("#as-tabs"); if (!box) return;
  box.innerHTML = c.AGENTS.map((a) => { const n = a.k === agent ? 0 : c.threadUnread(a.k);
    return '<button type="button" class="tn-ag" role="tab" data-ag="' + a.k + '" aria-selected="' + (a.k === agent) + '"><ui5-avatar icon="' + a.icon + '" color-scheme="' + a.c + '" size="XS"></ui5-avatar>' + esc(a.n) + '<span class="tn-small tn-muted">' + esc(t(a.r)) + "</span>" + (n ? "<em>" + n + "</em>" : "") + "</button>"; }).join("");
}

// A start PIN in a message is shown as •••• (no PINs readable in the history); a tap shows it for 10 s.
function pinSafe(html) {
  if (!/PIN/i.test(html)) return html;
  return html.replace(/(^|[^0-9.,:\/])(\d{4})(?![0-9.,:\/]\d| \d)/g, (all, pre, d) => (/^(19|20)\d\d$/.test(d) ? all : pre + '<button type="button" class="tn-pin" data-pin="' + d + '">••••</button>'));
}

function drawMsgs(c, el, agent, scroll) {
  const { t, esc, fmt } = c, box = el.querySelector("#as-msgs"); if (!box) return;
  const a = c.AGENTS.find((x) => x.k === agent), chat = c.chat();
  const list = (chat || []).filter((m) => c.threadOf(m) === agent);
  const note = '<ui5-message-strip class="tn-ai-note" design="Information" hide-close-button>' + esc(t("ai_note", null, { n: a.n })) + "</ui5-message-strip>";
  let html = note;
  if (chat == null) html += '<ui5-busy-indicator active size="M" style="align-self:center;margin:2rem"></ui5-busy-indicator>';
  else if (!list.length) html += '<ui5-illustrated-message name="NoMail" design="Spot" title-text="' + esc(a.n + " · " + t(a.r)) + '" subtitle-text="' + esc(t(a.i)) + '"></ui5-illustrated-message>';
  else {
    let lastDay = "";
    list.forEach((m) => {
      const me = m.sender === "employee", dk = fmt.dayLong(c.ymd(new Date(m.at)));
      if (dk !== lastDay) { lastDay = dk; html += '<div class="tn-day">' + esc(dk) + "</div>"; }
      const who = m.sender === "owner" ? t("from_company") : a.n + " (" + t("ai_short") + ")";
      html += '<div class="tn-msg ' + (me ? "me" : "them" + (m.sender === "owner" ? " owner" : "")) + (m.id < 0 ? " pending" : "") + '">' + (me ? "" : '<span class="who">' + esc(who) + "</span>") +
        pinSafe(esc(c.cleanBody(m))) + '<span class="at">' + esc(fmt.time(m.at)) + "</span></div>";
    });
    if (list[list.length - 1].sender === "employee") html += '<div class="tn-typing"><span>' + esc(t("typing", null, { n: a.n })) + "</span><i></i><i></i><i></i></div>";
  }
  const stick = box._stick !== false;
  box.innerHTML = html;
  if (scroll || stick) box.scrollTop = box.scrollHeight;
  c.markSeen(agent);
}
