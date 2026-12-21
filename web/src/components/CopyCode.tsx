"use client";

import { useState } from "react";

// A read-only code box with a Copy button.
export function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-3">
      <textarea readOnly value={code} rows={5} aria-label="Widget code" onFocus={(e) => e.currentTarget.select()}
        className="block w-full rounded-xl border border-border bg-surface p-3 font-mono text-sm text-text" />
      <button type="button" className="mt-2 min-h-11 rounded-full bg-accent px-5 font-medium text-accent-text hover:opacity-90"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
          } catch {
            /* the box is selectable by hand */
          }
        }}>
        {copied ? "Copied" : "Copy code"}
      </button>
    </div>
  );
}
