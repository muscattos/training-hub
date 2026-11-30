import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseCsv, toCsv } from "./csv";
import { excelSerialToDay, readXlsxRows, writeXlsx } from "./xlsx";

describe("csv", () => {
  it("reads semicolon CSV with quotes, BOM and CRLF", () => {
    const text = '﻿Datum;Název;Popis\r\n2026-12-07;Intervaly;"6×800 m; pauza ""klus"""\r\n\r\n';
    expect(parseCsv(text)).toEqual([
      ["Datum", "Název", "Popis"],
      ["2026-12-07", "Intervaly", '6×800 m; pauza "klus"'],
    ]);
  });
  it("detects comma CSV", () => {
    expect(parseCsv("a,b\n1,2")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });
  it("round-trips through toCsv", () => {
    const rows = [["x;y", 'q"'], ["", 3]];
    expect(parseCsv(toCsv(rows))).toEqual([["x;y", 'q"'], ["", "3"]]);
  });
});

describe("xlsx", () => {
  it("round-trips the template writer through the reader", () => {
    const bytes = writeXlsx("Plan", [["Datum", "Název"], [46363, "Kata & kumite <3>"], [null, "jen text"]], [12, 20]);
    expect(readXlsxRows(bytes)).toEqual([
      ["Datum", "Název"],
      [46363, "Kata & kumite <3>"],
      [null, "jen text"],
    ]);
  });
  it("converts Excel serial days", () => {
    expect(excelSerialToDay(46363)).toBe("2026-12-07");
    expect(excelSerialToDay(45658)).toBe("2025-01-01");
  });
});

describe("xlsx files from other writers", () => {
  const fixture = (name: string) => new Uint8Array(readFileSync(join(__dirname, "__fixtures__", name)));
  it("reads the Plan sheet from an openpyxl workbook (shared strings, dates as serials)", () => {
    const rows = readXlsxRows(fixture("openpyxl.xlsx"));
    expect(rows[0][0]).toBe("Datum");
    expect(excelSerialToDay(rows[1][0] as number)).toBe("2026-12-07");
    expect(rows[1].slice(1, 3)).toEqual(["Běh", "Intervaly"]);
    expect(rows[1][7]).toBe("WU 15' Z1-2; 6×(800m Z4 / 2' Z1); CD 10'");
    expect(rows[2][0]).toBe("8.12.2026");
    expect(rows[2][3]).toBeNull();
    expect(rows[2][8]).toBe("dojo");
  });
  it("reads rich text and styled dates from an xlsxwriter workbook", () => {
    const rows = readXlsxRows(fixture("xlsxwriter.xlsx"));
    expect(rows[1]).toEqual([46363, "Běh", "Intervaly"]);
  });
});
