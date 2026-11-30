"use client";

import { useId } from "react";
import { copy } from "@/content/copy";
import { exportFileName, toJson, toMarkdown } from "@/lib/export";
import type { DatasetProfile, FitReport } from "@/lib/types";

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

  const buttonClass =
    "min-h-11 rounded-md border border-foreground px-4 py-2 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";

  return (
    <section aria-labelledby={`${id}-heading`}>
      <h2 id={`${id}-heading`} className="text-lg font-semibold">
        {t.heading}
      </h2>
      <p className="mt-1">{report ? t.withReport : t.withoutReport}</p>
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="button" onClick={() => download("md")} className={buttonClass}>
          {t.markdown}
        </button>
        <button type="button" onClick={() => download("json")} className={buttonClass}>
          {t.json}
        </button>
      </div>
    </section>
  );
}
