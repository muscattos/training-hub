import { describe, expect, it } from "vitest";
import { parseDateValue, parseDuration, shiftTimeText, shiftsInRange, shiftsOn, unescapeText, zonedToUtc } from "./ics";

const cal = (...events: string[]) =>
  ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Google Inc//Google Calendar 70.9054//EN", ...events, "END:VCALENDAR"].join("\r\n");

const ev = (lines: string[]) => ["BEGIN:VEVENT", ...lines, "END:VEVENT"].join("\r\n");

describe("parseDateValue / zonedToUtc", () => {
  it("reads UTC, zoned and all-day values", () => {
    expect(parseDateValue("20261210T050000Z")).toMatchObject({ kind: "time", tz: "UTC" });
    expect(parseDateValue("20261210T060000", { TZID: "Europe/Prague" })).toMatchObject({ kind: "time", tz: "Europe/Prague" });
    expect(parseDateValue("20261210", { VALUE: "DATE" })).toMatchObject({ kind: "date" });
    expect(parseDateValue("nonsense")).toBeNull();
  });

  it("falls back to Prague for an unknown zone name", () => {
    expect(parseDateValue("20261210T060000", { TZID: "Central Europe Standard Time" })).toMatchObject({ tz: "Europe/Prague" });
  });

  it("converts Prague wall time to UTC in winter and summer", () => {
    expect(new Date(zonedToUtc({ y: 2026, m: 12, d: 10, h: 6, mi: 0, s: 0 }, "Europe/Prague")).toISOString()).toBe("2026-12-10T05:00:00.000Z");
    expect(new Date(zonedToUtc({ y: 2026, m: 7, d: 10, h: 6, mi: 0, s: 0 }, "Europe/Prague")).toISOString()).toBe("2026-07-10T04:00:00.000Z");
  });
});

describe("helpers", () => {
  it("parses durations", () => {
    expect(parseDuration("PT8H30M")).toBe(8.5 * 3600_000);
    expect(parseDuration("P1D")).toBe(86_400_000);
    expect(parseDuration("x")).toBeNull();
  });

  it("unescapes text", () => {
    expect(unescapeText("Ranní\\, sklad\\nbudova B\\;C")).toBe("Ranní, sklad\nbudova B;C");
  });
});

describe("shiftsInRange", () => {
  it("reads a Google-style timed event in UTC as Prague time", () => {
    const ics = cal(ev(["UID:a@google.com", "DTSTART:20261210T050000Z", "DTEND:20261210T130000Z", "SUMMARY:Ranní směna", "LOCATION:Sklad"]));
    const [s] = shiftsInRange(ics, "2026-12-07", "2026-12-14");
    expect(s).toMatchObject({ date: "2026-12-10", endDate: "2026-12-10", startTime: "06:00", endTime: "14:00", title: "Ranní směna", location: "Sklad", allDay: false });
    expect(shiftTimeText(s)).toBe("06:00–14:00");
  });

  it("unfolds long lines", () => {
    const ics = cal(ev(["UID:a", "DTSTART;TZID=Europe/Prague:20261210T060000", "DTEND;TZID=Europe/Prague:20261210T140000", "SUMMARY:Ranní", "  směna"]));
    expect(shiftsInRange(ics, "2026-12-10", "2026-12-11")[0].title).toBe("Ranní směna");
  });

  it("keeps a night shift on its start day and marks the next day", () => {
    const ics = cal(ev(["UID:n", "DTSTART;TZID=Europe/Prague:20261210T220000", "DTEND;TZID=Europe/Prague:20261211T060000", "SUMMARY:Noční"]));
    const [s] = shiftsInRange(ics, "2026-12-07", "2026-12-14");
    expect(s).toMatchObject({ date: "2026-12-10", endDate: "2026-12-11", startTime: "22:00", endTime: "06:00" });
    expect(shiftTimeText(s)).toBe("22:00–06:00 (do dalšího dne)");
    // the night shift that began the evening before still touches the first day of the range
    expect(shiftsInRange(ics, "2026-12-11", "2026-12-12")).toHaveLength(1);
  });

  it("reads all-day and multi-day entries with an exclusive DTEND", () => {
    const ics = cal(
      ev(["UID:v", "DTSTART;VALUE=DATE:20261214", "DTEND;VALUE=DATE:20261217", "SUMMARY:Dovolená"]),
      ev(["UID:o", "DTSTART;VALUE=DATE:20261212", "SUMMARY:Volno"]),
    );
    const shifts = shiftsInRange(ics, "2026-12-07", "2026-12-21");
    expect(shifts.map((s) => [s.title, s.date, s.endDate, s.allDay])).toEqual([
      ["Volno", "2026-12-12", "2026-12-12", true],
      ["Dovolená", "2026-12-14", "2026-12-16", true],
    ]);
    expect(shiftTimeText(shifts[0])).toBe("celý den");
  });

  it("leaves out cancelled events and events outside the range", () => {
    const ics = cal(
      ev(["UID:c", "DTSTART:20261210T050000Z", "DTEND:20261210T130000Z", "STATUS:CANCELLED", "SUMMARY:Zrušeno"]),
      ev(["UID:x", "DTSTART:20270110T050000Z", "DTEND:20270110T130000Z", "SUMMARY:Leden"]),
    );
    expect(shiftsInRange(ics, "2026-12-07", "2026-12-14")).toEqual([]);
  });

  it("skips alarms inside an event", () => {
    const ics = cal(
      ev(["UID:al", "DTSTART:20261210T050000Z", "DTEND:20261210T130000Z", "SUMMARY:Ranní", "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Připomínka", "END:VALARM"]),
    );
    expect(shiftsInRange(ics, "2026-12-10", "2026-12-11")).toHaveLength(1);
  });

  it("expands a weekly repeat with BYDAY, EXDATE and a moved occurrence, across the DST change", () => {
    const ics = cal(
      ev([
        "UID:w",
        "DTSTART;TZID=Europe/Prague:20260323T060000",
        "DTEND;TZID=Europe/Prague:20260323T140000",
        "RRULE:FREQ=WEEKLY;BYDAY=MO,WE;COUNT=6",
        "EXDATE;TZID=Europe/Prague:20260325T060000",
        "SUMMARY:Ranní",
      ]),
      ev([
        "UID:w",
        "RECURRENCE-ID;TZID=Europe/Prague:20260330T060000",
        "DTSTART;TZID=Europe/Prague:20260330T140000",
        "DTEND;TZID=Europe/Prague:20260330T220000",
        "SUMMARY:Odpolední (výměna)",
      ]),
    );
    const shifts = shiftsInRange(ics, "2026-03-23", "2026-04-13");
    expect(shifts.map((s) => `${s.date} ${s.startTime} ${s.title}`)).toEqual([
      "2026-03-23 06:00 Ranní",
      "2026-03-30 14:00 Odpolední (výměna)",
      "2026-04-01 06:00 Ranní",
      "2026-04-06 06:00 Ranní",
      "2026-04-08 06:00 Ranní",
    ]);
  });

  it("stops a daily repeat at UNTIL and honours INTERVAL", () => {
    const ics = cal(
      ev(["UID:d", "DTSTART:20261201T050000Z", "DTEND:20261201T130000Z", "RRULE:FREQ=DAILY;INTERVAL=2;UNTIL=20261207T050000Z", "SUMMARY:Ob den"]),
    );
    expect(shiftsInRange(ics, "2026-12-01", "2026-12-31").map((s) => s.date)).toEqual(["2026-12-01", "2026-12-03", "2026-12-05", "2026-12-07"]);
  });

  it("drops a cancelled single occurrence of a series", () => {
    const ics = cal(
      ev(["UID:s", "DTSTART:20261207T050000Z", "DTEND:20261207T130000Z", "RRULE:FREQ=DAILY;COUNT=3", "SUMMARY:Ranní"]),
      ev(["UID:s", "RECURRENCE-ID:20261208T050000Z", "DTSTART:20261208T050000Z", "DTEND:20261208T130000Z", "STATUS:CANCELLED"]),
    );
    expect(shiftsInRange(ics, "2026-12-07", "2026-12-14").map((s) => s.date)).toEqual(["2026-12-07", "2026-12-09"]);
  });

  it("returns nothing for something that is not a calendar", () => {
    expect(shiftsInRange("<html>Not found</html>", "2026-12-07", "2026-12-14")).toEqual([]);
  });
});

describe("shiftsOn", () => {
  it("includes a night shift on the morning it ends", () => {
    const ics = cal(ev(["UID:n", "DTSTART;TZID=Europe/Prague:20261210T220000", "DTEND;TZID=Europe/Prague:20261211T060000", "SUMMARY:Noční"]));
    const shifts = shiftsInRange(ics, "2026-12-10", "2026-12-12");
    expect(shiftsOn(shifts, "2026-12-11")).toHaveLength(1);
    expect(shiftsOn(shifts, "2026-12-12")).toHaveLength(0);
  });
});
