import { describe, expect, it } from "vitest";
import { garminIdFromFilename } from "./garmin-id";

describe("garminIdFromFilename", () => {
  it("reads the id from Garmin export names", () => {
    expect(garminIdFromFilename("10570347867_ACTIVITY.fit")).toBe(10570347867);
    expect(garminIdFromFilename("8031351718_activity.FIT")).toBe(8031351718);
  });
  it("returns null for other names", () => {
    expect(garminIdFromFilename("run.fit")).toBeNull();
    expect(garminIdFromFilename("123_ACTIVITY.fit")).toBeNull();
  });
});
