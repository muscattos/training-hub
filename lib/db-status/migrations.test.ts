import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MIGRATION_CHECKS, probeStatus } from "./migrations";

describe("MIGRATION_CHECKS", () => {
  it("has a probe for every migration file, in order", () => {
    const files = readdirSync(join(process.cwd(), "supabase/migrations")).filter((f) => f.endsWith(".sql")).sort();
    expect(MIGRATION_CHECKS.map((c) => c.file)).toEqual(files);
  });
});

describe("probeStatus", () => {
  it("classifies PostgREST and Postgres errors", () => {
    expect(probeStatus(null)).toBe("ok");
    expect(probeStatus({ code: "PGRST205", message: "Could not find the table 'public.x' in the schema cache" })).toBe("missing");
    expect(probeStatus({ code: "42703", message: "column x.side does not exist" })).toBe("missing");
    expect(probeStatus({ code: "42501", message: "permission denied for table x" })).toBe("no_grant");
    expect(probeStatus({ code: "08006", message: "connection failure" })).toBe("unknown");
  });
});
