import type { NextRequest } from "next/server";
import { TEMPLATE_EXAMPLE, TEMPLATE_HEADER } from "@/lib/plan/import";
import { toCsv } from "@/lib/sheet/csv";
import { writeXlsx } from "@/lib/sheet/xlsx";

/** Template for the plan import: GET /api/plan/template?format=xlsx|csv */
export function GET(request: NextRequest) {
  const rows = [[...TEMPLATE_HEADER], [...TEMPLATE_EXAMPLE]];
  if (request.nextUrl.searchParams.get("format") === "csv") {
    return new Response(toCsv(rows), {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": 'attachment; filename="plan-sablona.csv"',
      },
    });
  }
  const bytes = writeXlsx("Plan", rows, [12, 12, 22, 32, 13, 16, 12, 44, 20]);
  return new Response(Buffer.from(bytes), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": 'attachment; filename="plan-sablona.xlsx"',
    },
  });
}
