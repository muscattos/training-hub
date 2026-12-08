import { addDays } from "@/lib/calendar/dates";
import { categoryColor, categoryLabel } from "@/lib/calendar/category";
import { LEVEL_HEX, LEVEL_LABEL } from "@/lib/checkin/score";
import { NIGHT_HEX, SERIES, STATUS_HEX, ZONE_COLORS } from "@/lib/design/palette";
import type { PlanItem, Totals, WeeklySummary } from "./build";

/**
 * The weekly summary as an HTML e-mail in the app's dark sport theme.
 * E-mail clients don't understand CSS variables, oklch or <style> reliably, so the theme tokens
 * from app/globals.css are converted to hex and everything is inline, laid out with tables.
 */

export const EMAIL_THEME = {
  background: NIGHT_HEX.background,
  card: NIGHT_HEX.card,
  border: NIGHT_HEX.border,
  foreground: NIGHT_HEX.foreground,
  muted: NIGHT_HEX.muted,
  mutedForeground: NIGHT_HEX.mutedForeground,
  primary: NIGHT_HEX.primary,
  primaryForeground: NIGHT_HEX.primaryForeground,
  destructive: STATUS_HEX.danger,
  warning: STATUS_HEX.warning,
  // same accents as the overview page
  fitness: SERIES.blue,
  fatigue: SERIES.orange,
  form: SERIES.green,
  low: ZONE_COLORS[1],
  moderate: ZONE_COLORS[3],
  high: ZONE_COLORS[5],
} as const;

const T = EMAIL_THEME;
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

const nf = (digits: number) => new Intl.NumberFormat("cs-CZ", { minimumFractionDigits: digits, maximumFractionDigits: digits });
export const num = (v: number, digits = 0) => nf(digits).format(v);

/** "5 h 20 min", "45 min". */
export function hoursText(seconds: number): string {
  const m = Math.round(seconds / 60);
  const h = Math.floor(m / 60);
  return h > 0 ? `${h} h ${m % 60} min` : `${m} min`;
}

function dayMonth(day: string): { d: number; m: number; y: number } {
  const [y, m, d] = day.split("-").map(Number);
  return { d, m, y };
}

/** "30. 11. – 6. 12. 2026" */
export function weekRangeText(start: string, end: string): string {
  const a = dayMonth(start);
  const b = dayMonth(end);
  return a.y === b.y ? `${a.d}. ${a.m}. – ${b.d}. ${b.m}. ${b.y}` : `${a.d}. ${a.m}. ${a.y} – ${b.d}. ${b.m}. ${b.y}`;
}

const WEEKDAYS = ["ne", "po", "út", "st", "čt", "pá", "so"];
function shortDay(day: string): string {
  const { d, m } = dayMonth(day);
  return `${WEEKDAYS[new Date(`${day}T12:00:00Z`).getUTCDay()]} ${d}. ${m}.`;
}

/** Change against last week: "▲ 12 %", "▼ 3 km", "beze změny"; null when there is nothing to compare. */
export function deltaText(current: number, previous: number, unit: "%" | string = "%", digits = 0): { text: string; up: boolean | null } | null {
  if (unit === "%") {
    if (previous <= 0) return current > 0 ? { text: "nové", up: true } : null;
    const pct = Math.round(((current - previous) / previous) * 100);
    if (pct === 0) return { text: "beze změny", up: null };
    return { text: `${pct > 0 ? "▲" : "▼"} ${Math.abs(pct)} %`, up: pct > 0 };
  }
  const d = current - previous;
  if (Math.abs(d) < 10 ** -digits / 2) return { text: "beze změny", up: null };
  return { text: `${d > 0 ? "▲" : "▼"} ${num(Math.abs(d), digits)}${unit ? ` ${unit}` : ""}`, up: d > 0 };
}

// ---------- building blocks ----------

function card(title: string, body: string, link?: { href: string; label: string }): string {
  const more = link
    ? `<p style="margin:14px 0 0;font-size:13px;"><a href="${escapeHtml(link.href)}" style="color:${T.primary};text-decoration:none;">${escapeHtml(link.label)} →</a></p>`
    : "";
  return `<tr><td style="padding:0 0 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${T.card};border:1px solid ${T.border};border-radius:12px;">
<tr><td style="padding:20px;">
<h2 style="margin:0 0 14px;font-size:16px;line-height:22px;font-weight:600;color:${T.foreground};">${escapeHtml(title)}</h2>
${body}${more}
</td></tr></table></td></tr>`;
}

type Tile = { label: string; value: string; accent: string; delta?: { text: string; up: boolean | null } | null };

function tiles(items: Tile[], perRow = 2): string {
  const rows: string[] = [];
  for (let i = 0; i < items.length; i += perRow) {
    const cells = items.slice(i, i + perRow).map((t) => {
      const delta = t.delta
        ? `<div style="margin-top:4px;font-size:12px;color:${t.delta.up === null ? T.mutedForeground : t.delta.up ? T.primary : T.mutedForeground};">${escapeHtml(t.delta.text)}</div>`
        : "";
      return `<td width="${Math.floor(100 / perRow)}%" valign="top" style="padding:4px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${T.muted};border-radius:10px;border-left:3px solid ${t.accent};">
<tr><td style="padding:10px 12px;">
<div style="font-size:12px;color:${T.mutedForeground};">${escapeHtml(t.label)}</div>
<div style="margin-top:2px;font-size:20px;line-height:26px;font-weight:600;color:${T.foreground};">${escapeHtml(t.value)}</div>${delta}
</td></tr></table></td>`;
    });
    while (cells.length < perRow) cells.push(`<td width="${Math.floor(100 / perRow)}%" style="padding:4px;"></td>`);
    rows.push(`<tr>${cells.join("")}</tr>`);
  }
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows.join("")}</table>`;
}

function muted(text: string): string {
  return `<p style="margin:0;font-size:14px;line-height:20px;color:${T.mutedForeground};">${escapeHtml(text)}</p>`;
}

function list(items: string[]): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${items
    .map((i) => `<tr><td style="padding:6px 0;border-top:1px solid ${T.border};font-size:14px;line-height:20px;color:${T.foreground};">${i}</td></tr>`)
    .join("")}</table>`;
}

function sportDot(sport: string): string {
  return `<span style="display:inline-block;width:8px;height:8px;border-radius:4px;background:${categoryColor(sport)};margin-right:8px;"></span>`;
}

function planLine(p: PlanItem): string {
  return `${sportDot(p.sport)}<span style="color:${T.mutedForeground};">${escapeHtml(shortDay(p.date))}</span>&nbsp; ${escapeHtml(p.title)} <span style="color:${T.mutedForeground};">· ${escapeHtml(categoryLabel(p.sport))}</span>`;
}

function pill(text: string, color: string): string {
  return `<span style="display:inline-block;margin:0 6px 6px 0;padding:4px 10px;border-radius:999px;background:${T.muted};border:1px solid ${T.border};font-size:13px;color:${color};">${escapeHtml(text)}</span>`;
}

function intensityBar(low: number, moderate: number, high: number): string {
  const seg = (share: number, color: string) => (share > 0.005 ? `<td width="${Math.round(share * 100)}%" style="height:10px;background:${color};font-size:0;line-height:0;">&nbsp;</td>` : "");
  const legend = (label: string, share: number, color: string) =>
    `<td style="padding-top:8px;font-size:12px;color:${T.mutedForeground};"><span style="color:${color};">■</span> ${label} <span style="color:${T.foreground};font-weight:600;">${num(share * 100)} %</span></td>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-radius:5px;overflow:hidden;"><tr>${seg(low, T.low)}${seg(moderate, T.moderate)}${seg(high, T.high)}</tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${legend("Nízká", low, T.low)}${legend("Střední", moderate, T.moderate)}${legend("Vysoká", high, T.high)}</tr></table>`;
}

// ---------- sections ----------

function totalsSection(c: Totals, p: Totals): string {
  const items: Tile[] = [
    { label: "Tréninky", value: num(c.workouts), accent: T.primary, delta: deltaText(c.workouts, p.workouts, "") },
    { label: "Čas", value: hoursText(c.seconds), accent: T.primary, delta: deltaText(c.seconds, p.seconds) },
    { label: "Běh", value: `${num(c.runKm, 1)} km`, accent: categoryColor("running"), delta: deltaText(c.runKm, p.runKm, "km", 1) },
    { label: "Převýšení", value: `${num(c.ascentM)} m`, accent: categoryColor("hiking"), delta: deltaText(c.ascentM, p.ascentM, "m") },
  ];
  if (c.ruckKm > 0 || p.ruckKm > 0) {
    items.push({ label: "Rucking", value: `${num(c.ruckKm, 1)} km`, accent: categoryColor("rucking"), delta: deltaText(c.ruckKm, p.ruckKm, "km", 1) });
    items.push({ label: "Zátěž × vzdálenost", value: `${num(c.ruckKgKm)} kg·km`, accent: categoryColor("rucking"), delta: deltaText(c.ruckKgKm, p.ruckKgKm) });
  }
  return tiles(items);
}

function planSection(s: WeeklySummary): string {
  const { counts, total, missed } = s.plan;
  if (total === 0) return muted("Na tento týden nebyl v kalendáři žádný plán.");
  const pills =
    pill(`✔ ${counts.done} splněno`, T.form) +
    (counts.partial ? pill(`◐ ${counts.partial} částečně`, T.warning) : "") +
    (counts.skipped ? pill(`✖ ${counts.skipped} vynecháno`, T.destructive) : "") +
    (counts.planned ? pill(`${counts.planned} bez vyhodnocení`, T.mutedForeground) : "");
  const missedList = missed.length
    ? `<p style="margin:10px 0 4px;font-size:13px;color:${T.mutedForeground};">Vynechané:</p>${list(missed.map(planLine))}`
    : "";
  return `<div>${pills}</div>${missedList}`;
}

function loadSection(s: WeeklySummary, appUrl: string): string {
  const parts: string[] = [];
  if (s.load) {
    const change = s.load.ctlChange;
    parts.push(
      tiles(
        [
          {
            label: "Fitness (CTL)",
            value: num(s.load.ctl),
            accent: T.fitness,
            delta: Math.abs(change) < 0.5 ? { text: "beze změny", up: null } : { text: `${change > 0 ? "▲" : "▼"} ${num(Math.abs(change))} za týden`, up: change > 0 },
          },
          { label: "Únava (ATL)", value: num(s.load.atl), accent: T.fatigue },
          { label: "Forma (TSB)", value: num(s.load.tsb), accent: T.form },
        ],
        3,
      ),
    );
  } else {
    parts.push(muted("Zátěž zatím nejde spočítat: chybí tréninky s tepem."));
  }
  if (s.intensity.total > 0) {
    parts.push(`<p style="margin:16px 0 8px;font-size:13px;color:${T.mutedForeground};">Rozložení intenzity (čas v zónách)</p>`);
    parts.push(intensityBar(s.intensity.low, s.intensity.moderate, s.intensity.high));
  }
  if (s.longestRun) {
    const r = s.longestRun;
    const dec = r.decouplingPct === null ? "" : ` · decoupling ${num(r.decouplingPct, 1)} %`;
    parts.push(
      `<p style="margin:16px 0 0;font-size:14px;line-height:20px;color:${T.foreground};">Nejdelší běh: <a href="${escapeHtml(`${appUrl}/activity/${r.id}`)}" style="color:${T.primary};text-decoration:none;">${escapeHtml(r.name ?? "Běh")}</a> <span style="color:${T.mutedForeground};">${escapeHtml(shortDay(r.date))} · ${num(r.km, 1)} km${dec}</span></p>`,
    );
  }
  return parts.join("\n");
}

function strengthSection(s: WeeklySummary): string {
  const { current: c, previous: p, top } = s.strength;
  if (c.sets === 0 && p.sets === 0) return muted("Tento ani minulý týden nebyla zapsaná žádná silová jednotka.");
  const body = [
    tiles([
      { label: "Tonáž", value: `${num(c.tonnage)} kg`, accent: categoryColor("strength"), delta: deltaText(c.tonnage, p.tonnage) },
      { label: "Série", value: `${num(c.sets)} v ${num(c.workouts)} jedn.`, accent: categoryColor("strength"), delta: deltaText(c.sets, p.sets, "") },
    ]),
  ];
  if (top.length) {
    body.push(`<p style="margin:16px 0 4px;font-size:13px;color:${T.mutedForeground};">Nejsilnější cviky týdne (odhad 1RM)</p>`);
    body.push(
      list(
        top.map((t) => {
          const before =
            t.previousBest === null
              ? `<span style="color:${T.mutedForeground};">nový</span>`
              : (() => {
                  const d = t.e1rm - t.previousBest;
                  const color = d > 0.05 ? T.primary : T.mutedForeground;
                  const txt = Math.abs(d) < 0.05 ? "jako dřív" : `${d > 0 ? "▲" : "▼"} ${num(Math.abs(d), 1)} kg`;
                  return `<span style="color:${color};">${txt}</span>`;
                })();
          return `${escapeHtml(t.name)} <span style="float:right;"><b>${num(t.e1rm, 1)} kg</b> &nbsp;${before}</span>`;
        }),
      ),
    );
  }
  return body.join("\n");
}

function readinessSection(s: WeeklySummary): string {
  const r = s.readiness;
  const items: Tile[] = [];
  if (r.avg !== null && r.level) {
    items.push({
      label: `Připravenost (${r.checkins}× check-in)`,
      value: `${num(r.avg)} · ${LEVEL_LABEL[r.level]}`,
      accent: LEVEL_HEX[r.level],
      delta: r.previousAvg === null ? null : deltaText(r.avg, r.previousAvg, "b."),
    });
  }
  if (r.restingHr !== null) items.push({ label: "Klidový tep (průměr)", value: `${num(r.restingHr)} tep/min`, accent: T.fatigue });
  if (r.hrv !== null) items.push({ label: "HRV (průměr)", value: `${num(r.hrv)} ms`, accent: T.fitness });
  const mob = s.mobility;
  items.push({ label: "Strečink a mobilita", value: `${mob.done}/${mob.target} dní`, accent: mob.done >= mob.target ? T.form : T.warning });
  const parts = [tiles(items)];
  if (r.avg === null) parts.push(`<p style="margin:10px 0 0;font-size:13px;color:${T.mutedForeground};">Tento týden bez ranního check-inu.</p>`);
  if (r.alerts.length) {
    parts.push(
      `<p style="margin:14px 0 4px;font-size:13px;color:${T.mutedForeground};">Upozornění</p>` +
        list(r.alerts.map((a) => `<span style="color:${T.warning};">⚠</span>&nbsp; ${escapeHtml(a)}`)),
    );
  }
  return parts.join("\n");
}

function commentsSection(s: WeeklySummary, appUrl: string): string {
  if (!s.comments.length) return muted("Trenér tento týden nic nenapsal.");
  return list(
    s.comments.map((c) => {
      const body = c.body.length > 280 ? `${c.body.slice(0, 277)}…` : c.body;
      return `<a href="${escapeHtml(`${appUrl}/activity/${c.activity_id}`)}" style="color:${T.primary};text-decoration:none;font-size:13px;">${escapeHtml(c.activity_name ?? "Trénink")}</a><br><span style="white-space:pre-line;">${escapeHtml(body)}</span>`;
    }),
  );
}

function nextWeekSection(s: WeeklySummary): string {
  if (!s.nextWeek.length) return muted("V kalendáři zatím nic není.");
  return list(s.nextWeek.map(planLine));
}

// ---------- the whole e-mail ----------

export type RenderedEmail = { subject: string; html: string };

export function renderWeeklyEmail(s: WeeklySummary, opts: { appUrl: string; name?: string | null }): RenderedEmail {
  const appUrl = opts.appUrl.replace(/\/$/, "");
  const range = weekRangeText(s.weekStart, s.weekEnd);
  const subject = `Týdenní souhrn ${range}`;
  const greeting = opts.name ? `Ahoj ${opts.name},` : "Ahoj,";
  const calendarHref = `${appUrl}/calendar?date=${s.weekStart}`;

  const sections = [
    card("Týden v číslech", totalsSection(s.totals.current, s.totals.previous), { href: `${appUrl}/performance`, label: "Přehled" }),
    card("Plán vs. realita", planSection(s), { href: calendarHref, label: "Kalendář" }),
    card("Zátěž", loadSection(s, appUrl)),
    card("Síla", strengthSection(s), { href: `${appUrl}/performance/strength`, label: "Výkon → Síla" }),
    card("Připravenost a mobilita", readinessSection(s), { href: `${appUrl}/performance/health`, label: "Výkon → Zdraví" }),
    card("Komentáře trenéra", commentsSection(s, appUrl)),
    card(`Příští týden (${weekRangeText(addDays(s.weekStart, 7), addDays(s.weekEnd, 7))})`, nextWeekSection(s), { href: `${appUrl}/calendar`, label: "Otevřít kalendář" }),
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="cs">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background:${T.background};color:${T.foreground};font-family:${FONT};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(`${s.totals.current.workouts} tréninků · ${hoursText(s.totals.current.seconds)} · ${num(s.totals.current.runKm, 1)} km běhu`)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${T.background};">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;">
<tr><td style="padding:0 4px 20px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td style="font-size:15px;font-weight:700;letter-spacing:0.02em;color:${T.foreground};"><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${T.primary};margin-right:8px;"></span>TALON</td>
<td align="right" style="font-size:13px;color:${T.mutedForeground};">${escapeHtml(range)}</td>
</tr></table>
<h1 style="margin:20px 0 4px;font-size:24px;line-height:30px;font-weight:600;color:${T.foreground};">Týdenní souhrn</h1>
<p style="margin:0;font-size:14px;line-height:20px;color:${T.mutedForeground};">${escapeHtml(greeting)} tady je, jak vypadal tvůj týden.</p>
</td></tr>
${sections}
<tr><td align="center" style="padding:8px 0 24px;">
<a href="${escapeHtml(appUrl)}" style="display:inline-block;padding:12px 22px;border-radius:10px;background:${T.primary};color:${T.primaryForeground};font-size:14px;font-weight:600;text-decoration:none;">Otevřít Talon</a>
<p style="margin:16px 0 0;font-size:12px;color:${T.mutedForeground};">Posílá Talon každé pondělí ráno.</p>
</td></tr>
</table>
</td></tr></table>
</body>
</html>`;
  return { subject, html };
}
