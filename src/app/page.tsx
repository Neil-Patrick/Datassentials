import { DatasetChecker } from "@/components/DatasetChecker";
import { copy } from "@/content/copy";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-semibold">{copy.page.title}</h1>
      <p className="mt-2">{copy.page.intro}</p>
      <p className="mt-1">{copy.page.privacy}</p>
      <DatasetChecker />
    </main>
  );
}
