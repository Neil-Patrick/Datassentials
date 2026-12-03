import { copy } from "@/content/copy";
import { Chevron } from "./Chevron";
import { reveal } from "./reveal";

const t = copy.faq;

/** Questions and answers under the tool. Native <details>: keyboard-ready, no script. */
export function Faq() {
  return (
    <section aria-labelledby="faq" className="mx-auto mt-section w-full max-w-3xl">
      <h2 {...reveal(0)} id="faq" className="mb-6 text-center font-display text-display font-bold tracking-display uppercase">
        {t.heading}
      </h2>
      <div {...reveal(1)} className="rounded-card border border-line bg-surface shadow-panel">
        {t.items.map((item, i) => (
          <details key={item.question} {...reveal(i + 2, "8px")} className="group border-b border-line last:border-b-0">
            <summary className="group/q flex min-h-16 cursor-pointer list-none items-start gap-3 px-4 py-5 text-lg leading-snug font-semibold transition-colors duration-200 hover:bg-surface-a hover:text-spec sm:px-6 [:first-child>&]:rounded-t-card [:last-child:not([open])>&]:rounded-b-card [&::-webkit-details-marker]:hidden">
              <Chevron className="mt-0.5 motion-safe:group-hover/q:translate-x-0.5" />
              {item.question}
            </summary>
            <p className="max-w-prose px-4 pb-6 pl-12 leading-relaxed text-muted sm:px-6 sm:pl-14">{item.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
