import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { isZip, unzip } from "./unzip";

/** Build a tiny zip in memory (enough for tests; CRC is not checked by the reader). */
function makeZip(files: { name: string; data: Uint8Array; deflate: boolean }[]): Uint8Array {
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const f of files) {
    const name = new TextEncoder().encode(f.name);
    const body = f.deflate ? new Uint8Array(deflateRawSync(f.data)) : f.data;
    const local = new Uint8Array(30 + name.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(8, f.deflate ? 8 : 0, true);
    lv.setUint32(18, body.length, true);
    lv.setUint32(22, f.data.length, true);
    lv.setUint16(26, name.length, true);
    local.set(name, 30);
    const cen = new Uint8Array(46 + name.length);
    const cv = new DataView(cen.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(10, f.deflate ? 8 : 0, true);
    cv.setUint32(20, body.length, true);
    cv.setUint32(24, f.data.length, true);
    cv.setUint16(28, name.length, true);
    cv.setUint32(42, offset, true);
    cen.set(name, 46);
    chunks.push(local, body);
    central.push(cen);
    offset += local.length + body.length;
  }
  const cenSize = central.reduce((a, c) => a + c.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, cenSize, true);
  ev.setUint32(16, offset, true);
  const all = [...chunks, ...central, eocd];
  const out = new Uint8Array(all.reduce((a, c) => a + c.length, 0));
  let p = 0;
  for (const c of all) {
    out.set(c, p);
    p += c.length;
  }
  return out;
}

describe("unzip", () => {
  it("reads stored and deflated entries", () => {
    const fit = new Uint8Array(5000).map((_, i) => i % 7);
    const zip = makeZip([
      { name: "123_ACTIVITY.fit", data: fit, deflate: true },
      { name: "readme.txt", data: new TextEncoder().encode("hi"), deflate: false },
    ]);
    expect(isZip(zip)).toBe(true);
    const entries = unzip(zip);
    expect(entries.map((e) => e.name)).toEqual(["123_ACTIVITY.fit", "readme.txt"]);
    expect(entries[0].data).toEqual(fit);
    expect(new TextDecoder().decode(entries[1].data)).toBe("hi");
  });
  it("rejects non-zip data", () => {
    expect(isZip(new Uint8Array([1, 2, 3, 4]))).toBe(false);
    expect(() => unzip(new Uint8Array(30))).toThrow();
  });
});
