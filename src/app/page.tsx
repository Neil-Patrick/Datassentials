import { DatasetChecker } from "@/components/DatasetChecker";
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

export default function Home() {
  return (
    <>
      {/* The field book's cover band: product name and the privacy promise. */}
      <header className="border-b-4 border-band-rule bg-band text-band-ink">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-baseline gap-x-5 gap-y-1 px-4 py-4">
          <h1 className="text-2xl font-bold">{copy.page.title}</h1>
          <p className="flex items-center gap-2">
            <LockIcon />
            {copy.page.privacy}
          </p>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl px-4 py-8">
        <p>{copy.page.intro}</p>
        <DatasetChecker />
      </main>
    </>
  );
}
