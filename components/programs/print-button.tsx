"use client";

import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Opens the browser's print dialog; "Uložit jako PDF" there gives the PDF with the print stylesheet. */
export function PrintButton() {
  return (
    <Button variant="outline" onClick={() => window.print()} className="print:hidden">
      <Download /> Stáhnout PDF
    </Button>
  );
}
