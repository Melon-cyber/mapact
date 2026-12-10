/** Экспорт: .ics (RFC 5545 из движка) и Markdown «Study Pact» — скачать или скопировать. */
import { useState } from "react";

import { copyText, downloadText } from "./export/download";

type Props = Readonly<{ ics: () => string; markdown: () => string; fileStem: string }>;

export function ExportBar({ ics, markdown, fileStem }: Props) {
  const [copied, setCopied] = useState<"idle" | "copied" | "failed">("idle");
  const button =
    "rounded-xl border border-rule bg-sheet px-4 py-2.5 text-left font-semibold hover:border-night";
  return (
    <div className="grid gap-2">
      <button
        type="button"
        className={button}
        onClick={() => {
          downloadText(`${fileStem}.ics`, ics(), "text/calendar;charset=utf-8");
        }}
      >
        Download calendar (.ics)
        <span className="block text-xs font-normal text-muted">
          Opens in Google Calendar, Apple Calendar or Outlook
        </span>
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
        {copied === "failed" && (
          <span className="block text-xs font-normal text-crit">
            Copying is blocked here. Use the download instead.
          </span>
        )}
      </button>
      <p className="text-xs text-muted">Your plan is saved in this browser only.</p>
    </div>
  );
}
