import { BackToTop } from "@/components/BackToTop";
import { ScrollIndicator } from "@/components/ScrollIndicator";
import { reveal } from "@/components/reveal";
import { RevealOnScroll } from "@/components/RevealOnScroll";
import { DatasetChecker } from "@/components/DatasetChecker";
import { Faq } from "@/components/Faq";
import { Logo } from "@/components/Logo";
import { Hero, HowItWorks } from "@/components/Hero";
import type { ReactNode } from "react";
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

/** The mark, then "Datassentials" in display caps with the magenta "ss". */
function Wordmark() {
  const w = copy.page.wordmark;
  return (
    <p className="flex items-center gap-2.5 font-display text-2xl font-bold tracking-rule uppercase">
      <Logo />
      <span>
        {w.before}
        <span className="text-accent">{w.mark}</span>
        {w.after}
      </span>
    </p>
  );
}

type ContactKind = (typeof copy.page.contact.links)[number]["kind"];

/** Line icons for the contact links (GitHub is its mark). */
function ContactIcon({ kind }: { kind: ContactKind }) {
  const common = { viewBox: "0 0 24 24", className: "size-5 shrink-0", "aria-hidden": true, focusable: false } as const;
  if (kind === "github")
    return (
      <svg {...common} fill="currentColor">
        <path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.9 1.52 2.34 1.08 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02a9.6 9.6 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.69-4.57 4.93.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2Z" />
      </svg>
    );
  const paths: Record<Exclude<ContactKind, "github">, ReactNode> = {
    email: <path d="M3 6h18v12H3zM3 7l9 6 9-6" />,
    linkedin: <path d="M4 4h16v16H4zM8 10v6M8 7.5v.01M12 16v-6M12 12.5a2.5 2.5 0 0 1 5 0V16" />,
    portfolio: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3.6 9h16.8M3.6 15h16.8M12 3c2.2 2.4 3.3 5.4 3.3 9s-1.1 6.6-3.3 9c-2.2-2.4-3.3-5.4-3.3-9S9.8 5.4 12 3Z" />,
  };
  return (
    <svg {...common} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
      {paths[kind]}
    </svg>
  );
}

export default function Home() {
  return (
    <>
      {/* Decorative glow behind the top of the page; breathes slowly. */}
      <div aria-hidden="true" className="hero-glow pointer-events-none absolute inset-x-0 top-0 -z-10 h-160 animate-breathe" />
      {/* Slim header: the logo and wordmark only. */}
      <header className={`${shell} flex h-header items-center`}>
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
        {/* Extra bottom room below 96rem, so the floating Back to top button never covers a link. */}
        <div {...reveal(0)} className={`${shell} flex flex-col gap-4 pt-8 pb-24 sm:flex-row 2xl:pb-8 sm:items-end sm:justify-between`}>
          <div className="flex flex-col gap-2">
            <Wordmark />
            <p className="flex items-center gap-2 text-sm text-muted">
              <LockIcon />
              {copy.page.privacy}
            </p>
            <p className="text-sm text-muted">{copy.page.copyright}</p>
          </div>
          <nav aria-labelledby="contact-heading" className="flex flex-col gap-1 sm:items-end">
            <h2 id="contact-heading" className="font-semibold">
              {copy.page.contact.heading}
            </h2>
            <ul className="flex flex-wrap gap-x-5 sm:justify-end">
              {copy.page.contact.links.map((link) => (
                <li key={link.kind}>
                  <a
                    href={link.href}
                    className="inline-flex min-h-11 items-center gap-2 font-semibold text-ink transition-colors duration-200 hover:text-spec"
                  >
                    <ContactIcon kind={link.kind} />
                    <span className="grow-underline">{link.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </footer>
      <BackToTop />
      <ScrollIndicator />
      <RevealOnScroll />
    </>
  );
}
