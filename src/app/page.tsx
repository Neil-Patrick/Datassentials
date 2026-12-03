import { DatasetChecker } from "@/components/DatasetChecker";
import { Faq } from "@/components/Faq";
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

/** "Datassentials" in display caps with the magenta "ss". */
function Wordmark() {
  const w = copy.page.wordmark;
  return (
    <p className="font-display text-2xl font-bold tracking-rule uppercase">
      {w.before}
      <span className="text-accent">{w.mark}</span>
      {w.after}
    </p>
  );
}

function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5 shrink-0" fill="currentColor" aria-hidden="true" focusable="false">
      <path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.9 1.52 2.34 1.08 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02a9.6 9.6 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.69-4.57 4.93.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2Z" />
    </svg>
  );
}

export default function Home() {
  return (
    <>
      {/* Decorative glow behind the top of the page; breathes slowly. */}
      <div aria-hidden="true" className="hero-glow pointer-events-none absolute inset-x-0 top-0 -z-10 h-160 animate-breathe" />
      {/* Slim header: the wordmark only. */}
      <header className={`${shell} py-4`}>
        <Wordmark />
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
        <Faq />
      </main>
      <footer className="border-t border-line bg-surface">
        <div className={`${shell} flex flex-col gap-4 py-8 sm:flex-row sm:items-center sm:justify-between`}>
          <div className="flex flex-col gap-2">
            <Wordmark />
            <p className="flex items-center gap-2 text-sm text-muted">
              <LockIcon />
              {copy.page.privacy}
            </p>
          </div>
          <a
            href={copy.page.source.href}
            className="inline-flex min-h-11 items-center gap-2 self-start font-semibold text-ink underline decoration-line-strong underline-offset-4 transition-colors duration-200 hover:text-spec hover:decoration-spec sm:self-auto"
          >
            <GitHubIcon />
            {copy.page.source.label}
          </a>
        </div>
      </footer>
    </>
  );
}
