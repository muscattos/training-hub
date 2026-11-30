import { describe, expect, it } from "vitest";
import { parseActivityDetailsForm } from "./details-form";

function form(entries: [string, string][]) {
  const f = new FormData();
  for (const [k, v] of entries) f.append(k, v);
  return f;
}

describe("parseActivityDetailsForm", () => {
  it("parses a ruck with Czech decimal comma and free properties", () => {
    const r = parseActivityDetailsForm(
      form([
        ["activity_type", "rucking"],
        ["load_kg", "12,5"],
        ["body_mass_kg", "78"],
        ["terrain", "dirt_road"],
        ["extra_key", "Batoh"],
        ["extra_value", "GORUCK GR1"],
        ["extra_key", ""],
        ["extra_value", ""],
      ]),
    );
    expect(r.errors).toEqual([]);
    expect(r.value).toEqual({
      activity_type: "rucking",
      load_kg: 12.5,
      body_mass_kg: 78,
      terrain: "dirt_road",
      extra: { Batoh: "GORUCK GR1" },
    });
  });

  it("clears everything with empty values", () => {
    const r = parseActivityDetailsForm(form([["activity_type", ""], ["load_kg", ""]]));
    expect(r.value).toEqual({ activity_type: null, load_kg: null, body_mass_kg: null, terrain: null, extra: {} });
  });

  it("rejects bad input", () => {
    const r = parseActivityDetailsForm(
      form([
        ["activity_type", "parkour"],
        ["load_kg", "500"],
        ["terrain", "moon"],
        ["extra_key", ""],
        ["extra_value", "bez názvu"],
      ]),
    );
    expect(r.errors).toHaveLength(4);
  });
});
