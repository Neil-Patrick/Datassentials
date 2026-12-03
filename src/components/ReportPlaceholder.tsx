import { copy } from "@/content/copy";
import { sheet, sheetHeading } from "./ui";

const t = copy.report.placeholder;

/**
 * Where the fit report will appear, shown after a load until there is one: a sentence
 * saying what to do, over a dashed outline of a verdict and three check
 * rows. The outline is decorative. Deliberately not a labelled region, so
 * "Fit report" as a region only exists once there is a real report.
 */
export function ReportPlaceholder() {
  return (
    <div className={`${sheet} flex flex-col gap-5`}>
      <h2 className={`${sheetHeading} text-muted`}>{t.heading}</h2>
      <p className="max-w-prose text-muted">{t.body}</p>
      <div aria-hidden="true" className="flex flex-col gap-4">
        <div className="flex items-center gap-4 rounded-card border border-dashed border-line-strong p-5">
          <span className="size-9 shrink-0 rounded-full border-2 border-dashed border-line-strong" />
          <span className="flex flex-1 flex-col gap-2">
            <span className="h-4 w-2/5 rounded-full bg-line" />
            <span className="h-3 w-3/5 rounded-full bg-line" />
          </span>
        </div>
        <ul className="flex flex-col">
          {["w-1/4", "w-1/3", "w-1/5"].map((width) => (
            <li key={width} className="flex items-center gap-4 border-b border-dashed border-line py-3 last:border-b-0">
              <span className={`h-3 ${width} rounded-full bg-line`} />
              <span className="h-3 w-1/6 rounded-full bg-spec/25" />
              <span className="ml-auto h-3 w-12 rounded-full bg-line" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
