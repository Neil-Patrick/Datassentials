"use client";

import { useId } from "react";
import { copy } from "@/content/copy";
import { exportFileName, toJson, toMarkdown } from "@/lib/export";
import type { DatasetProfile, FitReport } from "@/lib/types";
import { buttonSecondary, hint, sheet, sheetHeading } from "./ui";

const t = copy.export;

/**
 * Markdown and JSON downloads, built entirely in the browser: the text is
 * put in a Blob and saved through a temporary blob: link, so nothing is
 * sent over the network.
 */
export function ExportButtons({ profile, report }: { profile: DatasetProfile; report: FitReport | null }) {
  const id = useId();

  function download(kind: "md" | "json") {
    const exportedAt = new Date().toISOString();
    const text = kind === "md" ? toMarkdown(profile, report, exportedAt) : toJson(profile, report, exportedAt);
    const type = kind === "md" ? "text/markdown;charset=utf-8" : "application/json;charset=utf-8";
    const url = URL.createObjectURL(new Blob([text], { type }));
    const link = document.createElement("a");
    link.href = url;
    link.download = exportFileName(profile.source.fileName, kind);
    document.body.append(link);
    link.click();
    link.remove();
    // Release the blob once the browser has started the download.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  return (
    <section aria-labelledby={`${id}-heading`} className={sheet}>
      <h2 id={`${id}-heading`} className={sheetHeading}>
        {t.heading}
      </h2>
      <p className={`mt-1 ${hint}`}>{report ? t.withReport : t.withoutReport}</p>
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="button" onClick={() => download("md")} className={buttonSecondary}>
          <DownloadIcon />
          {t.markdown}
        </button>
        <button type="button" onClick={() => download("json")} className={buttonSecondary}>
          <DownloadIcon />
          {t.json}
        </button>
      </div>
    </section>
  );
}

function DownloadIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 20h14" />
    </svg>
  );
}
