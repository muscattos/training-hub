import { describe, expect, it } from "vitest";
import { addDays } from "@/lib/calendar/dates";
import { BODY_PARTS, REGION_KEYS, defaultTissue, isRegionKey, regionLabel, splitRegion } from "./body";
import { parseCheckinForm, parsePains, parseSleepHours } from "./form";
import {
  computeReadiness,
  goodness,
  painPenalty,
  readinessAlerts,
  readinessLevel,
  readinessSeries,
  restingHrPenalty,
  hrvPenalty,
  bodyBatteryPenalty,
  sleepHoursPenalty,
  weekTrend,
  type Checkin,
  type CheckinValues,
} from "./score";

const neutral: CheckinValues = {
  sleep_quality: 3,
  fatigue: 3,
  soreness: 3,
  stress: 3,
  mood: 3,
  motivation: 3,
  sleep_hours: null,
  resting_hr: null,
  weight_kg: null,
  pains: [],
  note: null,
};
const best: CheckinValues = { ...neutral, sleep_quality: 5, fatigue: 1, soreness: 1, stress: 1, mood: 5, motivation: 5 };
const worst: CheckinValues = { ...neutral, sleep_quality: 1, fatigue: 5, soreness: 5, stress: 5, mood: 1, motivation: 1 };

describe("goodness", () => {
  it("maps 1–5 to 0–1 in the right direction", () => {
    expect(goodness(5, true)).toBe(1);
    expect(goodness(1, true)).toBe(0);
    expect(goodness(1, false)).toBe(1);
    expect(goodness(4, false)).toBe(0.25);
    expect(goodness(9, true)).toBe(1); // clamped
  });
});

describe("computeReadiness", () => {
  it("is 100 for the best answers, 0 for the worst and 50 for neutral", () => {
    expect(computeReadiness(best).score).toBe(100);
    expect(computeReadiness(worst).score).toBe(0);
    expect(computeReadiness(neutral).score).toBe(50);
  });

  it("weights sleep and fatigue more than mood", () => {
    const badSleep = computeReadiness({ ...best, sleep_quality: 1 }).score;
    const badMood = computeReadiness({ ...best, mood: 1 }).score;
    expect(badSleep).toBe(78);
    expect(badMood).toBe(88);
  });

  it("subtracts pain, short sleep and elevated resting HR and explains each part", () => {
    const r = computeReadiness(
      { ...best, sleep_hours: 5.5, resting_hr: 58, pains: [{ region: "achilles_r", tissue: "tendon", intensity: 4 }] },
      50,
    );
    // 100 − 11.2 (tendon 4×2×1.4) − 5 (sleep < 6 h) − 6 (RHR +8)
    expect(r.score).toBe(78);
    expect(r.parts.map((p) => p.label)).toEqual(["Pocity", "Bolest", "Krátký spánek", "Zvýšený klidový tep"]);
    expect(r.parts[1].points).toBe(-11.2);
  });

  it("never goes below 0", () => {
    expect(computeReadiness({ ...worst, sleep_hours: 3, pains: [{ region: "knee_l", tissue: "joint", intensity: 10 }] }).score).toBe(0);
  });
});

describe("penalties", () => {
  it("pain: worst pain counts fully, tissue matters, capped", () => {
    expect(painPenalty([])).toBe(0);
    expect(painPenalty([{ region: "calf_l", tissue: "muscle", intensity: 4 }])).toBe(8);
    expect(painPenalty([{ region: "knee_l", tissue: "joint", intensity: 5 }])).toBe(14);
    expect(painPenalty([{ region: "shin_l", tissue: "bone", intensity: 10 }])).toBe(20);
    // worst 8 + 2 extra pains × 1.5
    expect(
      painPenalty([
        { region: "calf_l", tissue: "muscle", intensity: 4 },
        { region: "calf_r", tissue: "muscle", intensity: 2 },
        { region: "quad_r", tissue: "muscle", intensity: 1 },
      ]),
    ).toBe(11);
  });

  it("sleep hours", () => {
    expect(sleepHoursPenalty(null)).toBe(0);
    expect(sleepHoursPenalty(8)).toBe(0);
    expect(sleepHoursPenalty(6.5)).toBe(2);
    expect(sleepHoursPenalty(5)).toBe(5);
    expect(sleepHoursPenalty(4.9)).toBe(8);
  });

  it("resting HR needs a baseline", () => {
    expect(restingHrPenalty(60, null)).toBe(0);
    expect(restingHrPenalty(53, 50)).toBe(0);
    expect(restingHrPenalty(54, 50)).toBe(3);
    expect(restingHrPenalty(57, 50)).toBe(6);
    expect(restingHrPenalty(60, 50)).toBe(10);
  });
});

describe("readinessLevel", () => {
  it("traffic light thresholds", () => {
    expect(readinessLevel(65)).toBe("green");
    expect(readinessLevel(64)).toBe("amber");
    expect(readinessLevel(45)).toBe("amber");
    expect(readinessLevel(44)).toBe("red");
  });
});

/** n daily check-ins ending at `end`, all with the given values. */
function days(end: string, n: number, values: Partial<CheckinValues> = {}): Checkin[] {
  return Array.from({ length: n }, (_, i) => ({ ...best, sleep_quality: 4, ...values, date: addDays(end, i - n + 1) }));
}

describe("readinessSeries", () => {
  it("baselines use only earlier days and need 5 check-ins", () => {
    const s = readinessSeries(days("2026-12-10", 7, { resting_hr: 50 }));
    expect(s[4].baseline).toBeNull();
    expect(s[5].baseline).toBe(s[0].score);
    expect(s[2].rhrBaseline).toBeNull();
    expect(s[3].rhrBaseline).toBe(50);
  });

  it("an elevated resting HR is compared with the days before", () => {
    const list = [...days("2026-12-09", 6, { resting_hr: 48 }), { ...best, date: "2026-12-10", resting_hr: 58 }];
    const s = readinessSeries(list);
    expect(s[6].rhrBaseline).toBe(48);
    expect(s[6].readiness.parts.some((p) => p.label === "Zvýšený klidový tep")).toBe(true);
  });
});

describe("readinessAlerts", () => {
  it("warns about a drop against the personal average", () => {
    const list = [...days("2026-12-09", 10), { ...neutral, date: "2026-12-10" }];
    const s = readinessSeries(list);
    const alerts = readinessAlerts(s, "2026-12-10");
    expect(alerts.map((a) => a.kind)).toContain("drop");
    expect(alerts[0].text).toMatch(/Zvaž lehčí den/);
  });

  it("no drop alert on a normal day", () => {
    const s = readinessSeries(days("2026-12-10", 10));
    expect(readinessAlerts(s, "2026-12-10")).toEqual([]);
  });

  it("flags low readiness without a baseline", () => {
    const s = readinessSeries([{ ...worst, date: "2026-12-10" }]);
    expect(readinessAlerts(s, "2026-12-10").map((a) => a.kind)).toEqual(["low"]);
  });

  it("three days below average in a row", () => {
    const dip = { sleep_quality: 3, fatigue: 3, soreness: 2 };
    const list = [...days("2026-12-07", 10), ...days("2026-12-10", 3, dip)];
    const s = readinessSeries(list);
    expect(readinessAlerts(s, "2026-12-10").map((a) => a.kind)).toContain("streak");
    expect(readinessAlerts(s, "2026-12-09").map((a) => a.kind)).not.toContain("streak");
  });

  it("tendon pain from 5/10, muscle pain from 7/10", () => {
    const s = readinessSeries([
      {
        ...best,
        date: "2026-12-10",
        pains: [
          { region: "achilles_r", tissue: "tendon", intensity: 5 },
          { region: "calf_l", tissue: "muscle", intensity: 6 },
          { region: "quad_l", tissue: "muscle", intensity: 7 },
        ],
      },
    ]);
    const pain = readinessAlerts(s, "2026-12-10").filter((a) => a.kind === "pain");
    expect(pain.map((a) => a.text.split(":")[0])).toEqual(["Pravá Achillova šlacha", "Levé přední stehno"]);
  });

  it("resting HR and short sleep", () => {
    const list = [...days("2026-12-09", 5, { resting_hr: 50 }), { ...best, date: "2026-12-10", resting_hr: 58, sleep_hours: 5.25 }];
    const kinds = readinessAlerts(readinessSeries(list), "2026-12-10").map((a) => a.kind);
    expect(kinds).toContain("rhr");
    expect(kinds).toContain("sleep");
  });
});

describe("weekTrend", () => {
  it("7 calendar days with gaps, average and baseline from before the week", () => {
    const list = [...days("2026-12-03", 10), { ...neutral, date: "2026-12-08" }, { ...neutral, date: "2026-12-10" }];
    const t = weekTrend(readinessSeries(list), "2026-12-10");
    expect(t.days.map((d) => d.date)).toEqual([
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
    ]);
    expect(t.days.map((d) => d.score)).toEqual([null, null, null, null, 50, null, 50]);
    expect(t.avg7).toBe(50);
    expect(t.baseline).toBe(95); // sleep 4/5 → 100 − 22 × 0.25 = 94.5
  });
});

describe("body regions", () => {
  it("keys and Czech labels", () => {
    expect(REGION_KEYS).toContain("knee_l");
    expect(REGION_KEYS).toContain("head");
    expect(REGION_KEYS).not.toContain("head_l");
    expect(isRegionKey("knee")).toBe(false);
    expect(regionLabel("knee_r")).toBe("Pravé koleno");
    expect(regionLabel("achilles_l")).toBe("Levá Achillova šlacha");
    expect(regionLabel("ankle_l")).toBe("Levý kotník");
    expect(regionLabel("lower_back")).toBe("Bedra");
    expect(splitRegion("abs_l")).toBeNull();
    expect(defaultTissue("achilles_r")).toBe("tendon");
  });

  it("every part is on at least one view", () => {
    expect(BODY_PARTS.every((p) => p.views.length > 0)).toBe(true);
  });
});

describe("form", () => {
  it("sleep hours formats", () => {
    expect(parseSleepHours("")).toBeNull();
    expect(parseSleepHours("7,5")).toBe(7.5);
    expect(parseSleepHours("7:45")).toBe(7.75);
    expect(parseSleepHours("25")).toBe("invalid");
    expect(parseSleepHours("abc")).toBe("invalid");
  });

  it("pains: validates and de-duplicates", () => {
    expect(parsePains("")).toEqual([]);
    expect(
      parsePains(
        JSON.stringify([
          { region: "calf_l", tissue: "muscle", intensity: 3, note: "  po intervalech " },
          { region: "calf_l", tissue: "muscle", intensity: 9 },
        ]),
      ),
    ).toEqual([{ region: "calf_l", tissue: "muscle", intensity: 3, note: "po intervalech" }]);
    expect(parsePains('[{"region":"tail","tissue":"muscle","intensity":3}]')).toBe("Neznámá část těla.");
    expect(parsePains('[{"region":"calf_l","tissue":"skin","intensity":3}]')).toBe("Neznámý typ tkáně.");
    expect(parsePains('[{"region":"calf_l","tissue":"muscle","intensity":11}]')).toMatch(/1–10/);
    expect(parsePains("{")).toMatch(/Neplatná/);
  });

  const fd = (o: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(o)) f.set(k, v);
    return f;
  };
  const base = { date: "2026-12-01", sleep_quality: "4", fatigue: "2", soreness: "2", stress: "3", mood: "4", motivation: "5" };

  it("parses a full form", () => {
    const r = parseCheckinForm(
      fd({ ...base, sleep_hours: "7:30", resting_hr: "48", weight_kg: "78,35", note: " ok ", pains: "[]" }),
    );
    expect(r.errors).toEqual([]);
    expect(r.value).toMatchObject({ date: "2026-12-01", sleep_hours: 7.5, resting_hr: 48, weight_kg: 78.4, note: "ok", pains: [] });
  });

  it("optional fields may be empty, bad values are reported", () => {
    expect(parseCheckinForm(fd(base)).value).toMatchObject({ sleep_hours: null, resting_hr: null, weight_kg: null });
    const r = parseCheckinForm(fd({ ...base, fatigue: "0", resting_hr: "48.5", weight_kg: "x", date: "1.12." }));
    expect(r.value).toBeNull();
    expect(r.errors).toHaveLength(4);
  });
});

describe("checkinTooltip", () => {
  it("score, level and pains", async () => {
    const { checkinTooltip } = await import("./score");
    const [d] = readinessSeries([{ ...best, date: "2026-12-10", pains: [{ region: "calf_r", tissue: "muscle", intensity: 4 }] }]);
    expect(checkinTooltip(d)).toBe("Připravenost 92 · Připravený · Pravé lýtko 4/10");
  });
});

describe("watch signals", () => {
  it("HRV below the weekly average costs points in steps", () => {
    expect(hrvPenalty(55, 58)).toBe(0);
    expect(hrvPenalty(50, 58)).toBe(3); // 0.86
    expect(hrvPenalty(44, 58)).toBe(6); // 0.76
    expect(hrvPenalty(35, 58)).toBe(10); // 0.60
    expect(hrvPenalty(null, 58)).toBe(0);
    expect(hrvPenalty(40, null)).toBe(0);
  });

  it("low Body Battery costs points", () => {
    expect([80, 55, 54, 39, 24, null].map(bodyBatteryPenalty)).toEqual([0, 0, 2, 5, 8, 0]);
  });

  it("enter the score as separate parts", () => {
    const r = computeReadiness(best, null, { hrv_ms: 40, hrv_weekly_ms: 58, body_battery: 30 });
    expect(r.parts.map((p) => p.label)).toEqual(["Pocity", "HRV pod průměrem", "Nízká Body Battery"]);
    expect(r.score).toBe(100 - 10 - 5);
  });

  it("watch resting HR fills gaps in the check-in and in the baseline", () => {
    const watch = new Map<string, { resting_hr: number }>(Array.from({ length: 5 }, (_, i) => [addDays("2026-12-05", i), { resting_hr: 48 }]));
    watch.set("2026-12-10", { resting_hr: 58 });
    const s = readinessSeries([{ ...best, date: "2026-12-10" }], watch);
    expect(s[0].rhrBaseline).toBe(48);
    expect(s[0].readiness.parts.some((p) => p.label === "Zvýšený klidový tep")).toBe(true);
    expect(readinessAlerts(s, "2026-12-10").some((a) => a.kind === "rhr")).toBe(true);
  });

  it("warns when HRV is 20 % under the weekly average", () => {
    const s = readinessSeries([{ ...best, date: "2026-12-10" }], new Map([["2026-12-10", { hrv_ms: 45, hrv_weekly_ms: 60, body_battery: 20 }]]));
    const kinds = readinessAlerts(s, "2026-12-10").map((a) => a.kind);
    expect(kinds).toContain("hrv");
    expect(kinds).toContain("battery");
  });
});
