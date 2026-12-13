/** Экспорт: .ics (RFC 5545 из движка) и Markdown «Study Pact» — скачать или скопировать. */
import { useState } from "react";

import { copyText, downloadText } from "./export/download";

type Props = Readonly<{ ics: () => string; markdown: () => string; fileStem: string }>;

export function ExportBar({ ics, markdown, fileStem }: Props) {
  const [copied, setCopied] = useState<"idle" | "copied" | "failed">("idle");
  const button =
    "rounded-full border border-rule bg-sheet px-3.5 py-1.5 text-sm font-semibold hover:border-night";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        className={button}
        onClick={() => {
          downloadText(`${fileStem}.ics`, ics(), "text/calendar;charset=utf-8");
        }}
      >
        Download calendar (.ics)
      </button>
      <button
        type="button"
        className={button}
        onClick={() => {
          downloadText(`${fileStem}.md`, markdown(), "text/markdown;charset=utf-8");
        }}
      >
        Download Study Pact (.md)
      </button>
      <button
        type="button"
        className={button}
        onClick={() => {
          void copyText(markdown()).then((ok) => {
            setCopied(ok ? "copied" : "failed");
          });
        }}
      >
        {copied === "copied" ? "Study Pact copied" : "Copy Study Pact"}
      </button>
      {copied === "failed" && (
        <span className="text-xs text-crit">Copying is blocked here. Use the download.</span>
      )}
      <span className="text-xs text-muted">Saved in this browser only.</span>
    </div>
  );
}
