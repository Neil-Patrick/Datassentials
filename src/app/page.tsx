import { DatasetChecker } from "@/components/DatasetChecker";
import { Hero, HowItWorks } from "@/components/Hero";
import { copy } from "@/content/copy";

function LockIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-4 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      aria-hidden="true"
      focusable="false"
    >
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

const shell = "mx-auto w-full max-w-6xl px-4 sm:px-6";

export default function Home() {
  const w = copy.page.wordmark;
  return (
    <>
      {/* Decorative glow behind the top of the page; breathes slowly. */}
      <div aria-hidden="true" className="hero-glow pointer-events-none absolute inset-x-0 top-0 -z-10 h-160 animate-breathe" />
      {/* Slim header: wordmark and the privacy promise as a live badge. */}
      <header className={`${shell} flex flex-wrap items-center gap-x-4 gap-y-2 py-4`}>
        <p className="font-display text-2xl font-bold tracking-rule uppercase">
          {w.before}
          <span className="text-accent">{w.mark}</span>
          {w.after}
        </p>
        <p className="inline-flex items-center gap-2 rounded-full border border-line-strong px-3 py-1 text-sm text-muted sm:ml-auto">
          <span aria-hidden="true" className="size-2 rounded-full bg-pass shadow-live" />
          {copy.page.badge}
        </p>
      </header>
      <main className={`${shell} pb-16`}>
        <DatasetChecker
          intro={
            <>
              <Hero />
              <HowItWorks />
            </>
          }
        />
      </main>
      <footer className="border-t border-line">
        <p className={`${shell} flex items-center gap-2 py-6 text-sm text-muted`}>
          <LockIcon />
          {copy.page.privacy}
        </p>
      </footer>
    </>
  );
}
