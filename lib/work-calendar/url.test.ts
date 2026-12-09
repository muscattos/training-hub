import { describe, expect, it } from "vitest";
import { calendarHint, isSecretAddress, normalizeCalendarUrl } from "./url";

const SECRET = "https://calendar.google.com/calendar/ical/jakub%40firma.cz/private-0123456789abcdef0123456789abcdef/basic.ics";

describe("normalizeCalendarUrl", () => {
  it("accepts Google's secret iCal address, also with spaces around it", () => {
    expect(normalizeCalendarUrl(`  ${SECRET}\n`)).toBe(SECRET);
  });

  it("turns webcal:// into https://", () => {
    expect(normalizeCalendarUrl(SECRET.replace("https://", "webcal://"))).toBe(SECRET);
  });

  it("refuses other hosts, plain http and non-calendar pages", () => {
    expect(normalizeCalendarUrl(SECRET.replace("calendar.google.com", "evil.example"))).toBeNull();
    expect(normalizeCalendarUrl(SECRET.replace("https://", "http://"))).toBeNull();
    expect(normalizeCalendarUrl("https://calendar.google.com/calendar/u/0/r")).toBeNull();
    expect(normalizeCalendarUrl("https://calendar.google.com:444/calendar/ical/a/b/basic.ics")).toBeNull();
    expect(normalizeCalendarUrl("")).toBeNull();
    expect(normalizeCalendarUrl("not a url at all, really not")).toBeNull();
  });
});

describe("calendarHint / isSecretAddress", () => {
  it("shows the calendar id without the secret key", () => {
    expect(calendarHint(SECRET)).toBe("jakub@firma.cz");
    expect(calendarHint(SECRET)).not.toContain("private");
  });

  it("tells the secret address from the public one", () => {
    expect(isSecretAddress(SECRET)).toBe(true);
    expect(isSecretAddress("https://calendar.google.com/calendar/ical/jakub%40firma.cz/public/basic.ics")).toBe(false);
  });
});
