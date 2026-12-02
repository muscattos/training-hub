import { describe, expect, it } from "vitest";
import { explainKey, explainLoad, explainReps, explainTempo } from "./glossary";

describe("glossary", () => {
  it("explains rep schemes", () => {
    expect(explainReps("8-10", 3).body.join(" ")).toContain("Rozsah opakování 8–10");
    expect(explainReps("max").body[0]).toContain("čistou technikou");
    expect(explainReps("30s").body[0]).toContain("30 sekund");
    expect(explainReps("3/strana").body.join(" ")).toContain("každou stranu");
    expect(explainReps("10RM").body[0]).toContain("právě 10");
    expect(explainReps("10 km ≤1:45").body.join(" ")).toContain("minutách na kilometr");
  });

  it("explains loads by their parts", () => {
    expect(explainLoad("RIR 2").body[0]).toContain("reps in reserve");
    expect(explainLoad("+20 kg").body[0]).toContain("Přídavná");
    expect(explainLoad("BW/lehká").body.join(" ")).toContain("vlastní váha");
    expect(explainLoad("~70 % úsilí").body.join(" ")).toContain("úsilí");
    expect(explainLoad("něco jiného").body[0]).toContain("něco jiného");
  });

  it("explains tempo phases", () => {
    const t = explainTempo("3-1-X-0").body;
    expect(t[1]).toBe("1. spouštění (excentrická fáze): 3 s");
    expect(t[3]).toBe("3. zvedání (koncentrická fáze): výbušně, co nejrychleji");
    expect(t[4]).toBe("4. pauza nahoře: bez pauzy");
  });

  it("decodes data-explain keys", () => {
    expect(explainKey("rest:90")?.title).toBe("Pauza 1 min 30 s");
    expect(explainKey("reps:6-8:4")?.body[0]).toBe("4 série, v každé 6–8.");
    expect(explainKey("load:RIR 1–2")?.title).toBe("Zátěž: RIR 1–2");
    expect(explainKey("evidence:Silné")?.body[0]).toContain("metaanalýz");
    expect(explainKey("nonsense:x")).toBeNull();
  });
});
