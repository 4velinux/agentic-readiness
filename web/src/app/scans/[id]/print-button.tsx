"use client";

// Triggers the browser's print dialog so paid users can Save-as-PDF. The report
// page carries a print stylesheet (globals.css @media print) that hides chrome.
export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="btn btn-ghost text-sm no-print"
    >
      Print / Save as PDF
    </button>
  );
}
