// © Transfer. Transfer Team Next – dates, money and small text helpers.
// All times are Stuttgart time (Europe/Berlin), whatever zone the phone is in.
const TZ = "Europe/Berlin";
const LOC = { de: "de-DE", en: "en-GB", el: "el-GR" };

export function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// "2026-11-30" in Stuttgart for a Date (or now).
export function ymd(d) {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d || new Date());
  const g = (t) => p.find((x) => x.type === t).value;
  return g("year") + "-" + g("month") + "-" + g("day");
}
// "14:05" in Stuttgart.
export function hm(d) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d || new Date());
}
// A date-only string as a Date at noon (no zone shifts).
export function day(s) { const p = String(s).slice(0, 10).split("-"); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], 12)); }
export function addDays(s, n) { const d = day(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
export function daysBetween(a, b) { return Math.round((day(b) - day(a)) / 864e5); }
// Monday–Friday between two dates, both included.
export function weekdays(from, to) {
  let n = 0; for (let d = day(from), e = day(to); d <= e; d.setUTCDate(d.getUTCDate() + 1)) { const w = d.getUTCDay(); if (w > 0 && w < 6) n++; }
  return n;
}
export function minutes(a, b, br) {
  const x = String(a).split(":"), y = String(b).split(":");
  let m = (+y[0] * 60 + +y[1]) - (+x[0] * 60 + +x[1]); if (m < 0) m += 1440; return m - (br || 0);
}

export function makeFmt(lang, t) {
  const loc = LOC[lang] || "de-DE";
  const f = (o) => new Intl.DateTimeFormat(loc, Object.assign({ timeZone: "UTC" }, o));
  const fz = (o) => new Intl.DateTimeFormat(loc, Object.assign({ timeZone: TZ }, o));
  const today = () => ymd(new Date());
  const api = {
    loc,
    today,
    // long day: "Montag, 30. November" / Today / Tomorrow
    dayLong(s) {
      if (!s) return "";
      const k = String(s).slice(0, 10);
      if (k === today()) return t("today");
      if (k === addDays(today(), 1)) return t("tomorrow");
      if (k === addDays(today(), -1)) return t("yesterday");
      return f({ weekday: "long", day: "numeric", month: "long" }).format(day(k));
    },
    dayShort(s) { return s ? f({ day: "numeric", month: "short" }).format(day(s)) : ""; },
    dayWeek(s) { return s ? f({ weekday: "short", day: "numeric", month: "short" }).format(day(s)) : ""; },
    date(s) { return s ? f({ day: "2-digit", month: "2-digit", year: "numeric" }).format(day(s)) : ""; },
    month(s) { if (!s) return ""; const p = String(s).split("-"); return f({ month: "long", year: "numeric" }).format(new Date(Date.UTC(+p[0], +p[1] - 1, 15))); },
    weekday(s, style) { return f({ weekday: style || "short" }).format(day(s)); },
    todayLong() { return fz({ weekday: "long", day: "numeric", month: "long" }).format(new Date()); },
    time(iso) { return iso ? hm(new Date(iso)) : ""; },
    when(iso) { // "today 14:05", "28 Nov 09:12"
      if (!iso) return "";
      const d = new Date(iso), k = ymd(d);
      if (k === today()) return t("today") + " " + hm(d);
      if (k === addDays(today(), -1)) return t("yesterday") + " " + hm(d);
      return fz({ day: "numeric", month: "short" }).format(d) + " " + hm(d);
    },
    ago(iso) {
      if (!iso) return "";
      const m = Math.round((Date.now() - new Date(iso)) / 6e4);
      if (m < 1) return t("just_now");
      if (m < 60) return t("min_ago", m);
      const h = Math.round(m / 60); if (h < 24) return t("h_ago", h);
      const d = Math.round(h / 24); return d < 30 ? t("d_ago", d) : api.dayShort(ymd(new Date(iso)));
    },
    money(v) { return v == null || v === "" || isNaN(v) ? "—" : Number(v).toLocaleString(loc, { style: "currency", currency: "EUR" }); },
    num(v, d) { return v == null ? "—" : Number(v).toLocaleString(loc, { maximumFractionDigits: d == null ? 1 : d }); },
    hours(min) { return (Math.round(min / 6) / 10).toLocaleString(loc) + " " + t("h_short"); },
    range(a, b) { return !a ? "" : !b || b === a ? api.dayShort(a) : api.dayShort(a) + " – " + api.dayShort(b); },
    // days until a date (negative = past); "2027-11" = end of that month
    until(s) { if (!s) return null; const k = String(s).length === 7 ? s + "-28" : String(s).slice(0, 10); return daysBetween(today(), k); },
  };
  return api;
}

// One "x|y" text: first form for 1, second otherwise; {n} is the number.
export function plural(s, n) {
  if (s.indexOf("|") > 0 && n != null) s = s.split("|")[Number(n) === 1 ? 0 : 1];
  return n == null ? s : s.replace(/\{n\}/g, n);
}

// Initials for an avatar: "Max Testfahrer" -> "MT".
export function initials(name) {
  const p = String(name || "").trim().split(/\s+/).filter(Boolean);
  return ((p[0] || "?")[0] + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
}
