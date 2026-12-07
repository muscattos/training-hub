import { describe, expect, it } from "vitest";
import { mobilityWeek } from "@/lib/today/mobility";
import { buildWeeklySummary, type WeeklySummary } from "./build";
import { deltaText, escapeHtml, hoursText, renderWeeklyEmail, weekRangeText } from "./email";

function emptySummary(): WeeklySummary {
  return buildWeeklySummary({
    weekStart: "2026-11-30",
    activities: [],
    plans: [],
    sets: [],
    exerciseNames: new Map(),
    readiness: null,
    health: [],
    mobility: mobilityWeek("2026-12-06", [], []),
    comments: [],
  });
}

describe("formatting", () => {
  it("escapes HTML", () => {
    expect(escapeHtml(`<b>"Tom" & 'Jerry'</b>`)).toBe("&lt;b&gt;&quot;Tom&quot; &amp; &#39;Jerry&#39;&lt;/b&gt;");
  });

  it("formats hours and week ranges in Czech", () => {
    expect(hoursText(45 * 60)).toBe("45 min");
    expect(hoursText(5 * 3600 + 20 * 60)).toBe("5 h 20 min");
    expect(weekRangeText("2026-11-30", "2026-12-06")).toBe("30. 11. – 6. 12. 2026");
    expect(weekRangeText("2026-12-28", "2027-01-03")).toBe("28. 12. 2026 – 3. 1. 2027");
  });

  it("describes changes against last week", () => {
    expect(deltaText(110, 100)).toEqual({ text: "▲ 10 %", up: true });
    expect(deltaText(90, 100)).toEqual({ text: "▼ 10 %", up: false });
    expect(deltaText(100, 100)).toEqual({ text: "beze změny", up: null });
    expect(deltaText(5, 0)).toEqual({ text: "nové", up: true });
    expect(deltaText(0, 0)).toBeNull();
    expect(deltaText(12.5, 10, "km", 1)).toEqual({ text: "▲ 2,5 km", up: true });
    expect(deltaText(3, 4, "")).toEqual({ text: "▼ 1", up: false });
  });
});

describe("renderWeeklyEmail", () => {
  it("renders every section for an empty week without crashing", () => {
    const { subject, html } = renderWeeklyEmail(emptySummary(), { appUrl: "https://hub.example/" });
    expect(subject).toBe("Týdenní souhrn 30. 11. – 6. 12. 2026");
    for (const title of ["Týden v číslech", "Plán vs. realita", "Zátěž", "Síla", "Připravenost a mobilita", "Komentáře trenéra", "Příští týden"]) {
      expect(html).toContain(title);
    }
    expect(html).toContain('href="https://hub.example/calendar?date=2026-11-30"');
    expect(html).not.toContain("hub.example//");
    expect(html).toContain("Trenér tento týden nic nenapsal.");
  });

  it("escapes user text from comments, plans and exercise names", () => {
    const s = emptySummary();
    s.comments = [{ id: "c", activity_id: "a1", activity_name: "<script>x</script>", body: "Dobrá práce & <b>tak dál</b>", created_at: "2026-12-02T10:00:00Z" }];
    s.nextWeek = [{ id: "p", date: "2026-12-08", title: 'Intervaly "6×800"', sport: "running" }];
    s.strength.top = [{ name: "Dřep <těžký>", e1rm: 120, previousBest: 115 }];
    s.strength.current = { ...s.strength.current, sets: 3, workouts: 1, tonnage: 1500 };
    const { html } = renderWeeklyEmail(s, { appUrl: "https://hub.example", name: "Jakub" });
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;x&lt;/script&gt;");
    expect(html).toContain("Dobrá práce &amp; &lt;b&gt;tak dál&lt;/b&gt;");
    expect(html).toContain("Intervaly &quot;6×800&quot;");
    expect(html).toContain("Dřep &lt;těžký&gt;");
    expect(html).toContain("▲ 5,0 kg");
    expect(html).toContain("Ahoj Jakub,");
  });

  it("uses only hex colours (no CSS variables or oklch, which e-mail clients drop)", () => {
    const { html } = renderWeeklyEmail(emptySummary(), { appUrl: "https://hub.example" });
    expect(html).not.toMatch(/var\(--|oklch/);
  });
});
