// © Transfer. Sign-in: mobile number + 4-digit PIN (same as /team/ and the driver app); a start PIN is replaced by an own one.
export const meta = { id: "login", owner: "lisa" };

const CC = [["🇩🇪", "49"], ["🇬🇷", "30"], ["🇨🇾", "357"], ["🇦🇹", "43"], ["🇨🇭", "41"], ["🇮🇹", "39"], ["🇪🇸", "34"], ["🇫🇷", "33"], ["🇳🇱", "31"], ["🇧🇪", "32"],
  ["🇵🇱", "48"], ["🇷🇴", "40"], ["🇧🇬", "359"], ["🇭🇷", "385"], ["🇷🇸", "381"], ["🇦🇱", "355"], ["🇽🇰", "383"], ["🇧🇦", "387"], ["🇲🇰", "389"], ["🇹🇷", "90"],
  ["🇵🇹", "351"], ["🇨🇿", "420"], ["🇭🇺", "36"], ["🇺🇦", "380"], ["🇬🇧", "44"], ["🇺🇸", "1"], ["🇸🇾", "963"], ["🇦🇫", "93"], ["🇮🇷", "98"], ["🇮🇳", "91"]];
let keyHandler = null;

export function unmount() { if (keyHandler) document.removeEventListener("keydown", keyHandler); keyHandler = null; }

export async function render(c, el, params) {
  const { t, esc } = c;
  unmount();
  if (params[0] === "setpin") return setPin(c, el, null);
  const cc = c.load("team_cc") || "49", stay = c.load("team_stay") !== "0";
  el.innerHTML = '<div class="tn-login-card">' +
    '<div class="tn-login-mark"><img src="../../assets/favicon.svg" alt="">Transfer Team</div>' +
    '<ui5-card><div class="tn-card-body" style="padding-top:1rem">' +
      (params[0] ? '<ui5-message-strip design="Information" hide-close-button style="margin-bottom:.75rem">' + esc(params[0]) + "</ui5-message-strip>" : "") +
      '<ui5-label for="lg-ph" show-colon>' + esc(t("mobile_no")) + '</ui5-label>' +
      '<div class="tn-phone"><ui5-select id="lg-cc" accessible-name="' + esc(t("country")) + '">' + CC.map((x) => '<ui5-option value="' + x[1] + '"' + (x[1] === cc ? " selected" : "") + ">" + x[0] + " +" + x[1] + "</ui5-option>").join("") + "</ui5-select>" +
      '<ui5-input id="lg-ph" type="Tel" placeholder="163 1234567" value="' + esc(c.load("team_phone_n") || "") + '"></ui5-input></div>' +
      '<ui5-checkbox id="lg-stay" text="' + esc(t("stay_in")) + '"' + (stay ? " checked" : "") + ' style="margin-top:.5rem"></ui5-checkbox>' +
      '<ui5-title level="H5" style="text-align:center;margin-top:1rem">' + esc(t("pin")) + "</ui5-title>" +
      '<div class="tn-pins" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div class="tn-login-err" role="alert" id="lg-err"></div>' +
      '<div class="tn-keys">' + ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"].map((k) => k ? '<button type="button" data-k="' + k + '" aria-label="' + (k === "⌫" ? esc(t("delete")) : k) + '">' + k + "</button>" : '<button type="button" class="empty" tabindex="-1" aria-hidden="true"></button>').join("") + "</div>" +
      '<div style="text-align:center;margin-top:1rem"><ui5-link id="lg-forgot">' + esc(t("forgot")) + '</ui5-link><p id="lg-forgot-t" class="tn-hint" hidden>' + esc(t("forgot_txt")) + "</p></div>" +
    "</div></ui5-card>" +
    '<div class="tn-langs"><ui5-segmented-button id="lg-lang" accessible-name="' + esc(t("language")) + '">' + c.langs.map((l) => '<ui5-segmented-button-item data-l="' + l + '"' + (l === c.lang ? " selected" : "") + ">" + l.toUpperCase() + "</ui5-segmented-button-item>").join("") + "</ui5-segmented-button></div>" +
    "</div>";
  let pin = "", busy = false;
  const dots = () => el.querySelectorAll(".tn-pins i").forEach((d, i) => d.classList.toggle("on", i < pin.length));
  const err = (m) => { el.querySelector("#lg-err").textContent = m || ""; };
  const press = (k) => { if (busy) return; if (k === "⌫") pin = pin.slice(0, -1); else if (pin.length < 4) pin += k; dots(); if (pin.length === 4) submit(); };
  async function submit() {
    const raw = (el.querySelector("#lg-ph").value || "").trim(), code = el.querySelector("#lg-cc").selectedOption.value;
    if (!raw.replace(/\D/g, "")) { pin = ""; dots(); err(t("phone_need")); el.querySelector("#lg-ph").focus(); return; }
    let ph;
    if (/^(\+|00)/.test(raw)) ph = "+" + raw.replace(/^00/, "").replace(/\D/g, "");
    else { let dg = raw.replace(/\D/g, "").replace(/^0+/, ""); if (dg.indexOf(code) === 0 && dg.length > 10) dg = dg.slice(code.length); ph = "+" + code + dg; }
    c.store("team_cc", code); c.store("team_phone_n", raw);
    busy = true; err("");
    try {
      const r = await c.signIn(ph, pin, el.querySelector("#lg-stay").checked);
      if (r && r.error) { pin = ""; dots(); err(r.error === "locked" ? t("locked") : r.error === "phone" ? t("phone_bad") : t("wrong", r.left)); }
      else if (r && r.set_pin) { unmount(); setPin(c, el, r.pin); }
    } catch (e) { pin = ""; dots(); err((e.network ? t("offline") : e.message || t("err")) + (c.lastError() ? " · " + c.lastError() : "")); }
    busy = false;
  }
  el.querySelector(".tn-keys").addEventListener("click", (e) => { const b = e.target.closest("[data-k]"); if (b) press(b.dataset.k); });
  keyHandler = (e) => { if (e.target && e.target.id === "lg-ph") return; if (/^[0-9]$/.test(e.key)) press(e.key); else if (e.key === "Backspace") press("⌫"); };
  document.addEventListener("keydown", keyHandler);
  el.querySelector("#lg-forgot").addEventListener("click", () => { const p = el.querySelector("#lg-forgot-t"); p.hidden = !p.hidden; });
  el.querySelector("#lg-lang").addEventListener("selection-change", async (e) => { const l = e.detail.selectedItems[0].dataset.l; await c.setLang(l, true); render(c, el, params); });
}

// First sign-in with a start PIN: the person picks their own before anything else.
function setPin(c, el, oldPin) {
  const { t, esc } = c;
  const f = (id, lab) => '<ui5-label for="' + id + '" show-colon class="tn-flabel">' + esc(t(lab)) + '</ui5-label><ui5-input id="' + id + '" type="Password" maxlength="4" style="width:100%"></ui5-input>';
  el.innerHTML = '<div class="tn-login-card"><div class="tn-login-mark"><img src="../../assets/favicon.svg" alt="">Transfer Team</div>' +
    '<ui5-card><ui5-card-header slot="header" title-text="' + esc(t("sp_title")) + '"></ui5-card-header><div class="tn-card-body">' +
    '<p class="tn-p tn-muted">' + esc(t("sp_sub")) + "</p>" + (oldPin ? "" : f("sp-old", "sp_old")) + f("sp-new", "cp_new") + f("sp-new2", "cp_new2") +
    '<div class="tn-login-err" id="sp-err" role="alert"></div><ui5-button id="sp-save" design="Emphasized" style="width:100%">' + esc(t("cp_save")) + "</ui5-button>" +
    '<div style="text-align:center;margin-top:.75rem"><ui5-link id="sp-out">' + esc(t("signout")) + "</ui5-link></div></div></ui5-card></div>";
  el.querySelectorAll("ui5-input").forEach((i) => { i.setAttribute("inputmode", "numeric"); });
  const err = (m) => { el.querySelector("#sp-err").textContent = m || ""; };
  el.querySelector("#sp-out").addEventListener("click", () => c.signOut(false));
  el.querySelector("#sp-save").addEventListener("click", async (e) => {
    const b = e.currentTarget, o = oldPin || (el.querySelector("#sp-old").value || "").trim(), n = (el.querySelector("#sp-new").value || "").trim(), n2 = (el.querySelector("#sp-new2").value || "").trim();
    if (!/^\d{4}$/.test(n)) return err(t("cp_4"));
    if (n !== n2) return err(t("cp_same"));
    b.loading = true; err("");
    try { await c.changePin(o, n); c.toast(t("cp_ok")); c.start(); }
    catch (x) { b.loading = false; const m = String(x.message || ""); if (/signed in/i.test(m)) return c.signOut(true); err(/wrong/i.test(m) ? t("cp_wrong") : /taken/i.test(m) ? t("cp_taken") : m || t("err")); }
  });
}
