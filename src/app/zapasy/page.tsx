import Link from "next/link";
import { getMatches, resolveSplit } from "@/lib/queries";
import { MatchCard } from "@/components/MatchCard";
import { Empty, PageHeader } from "@/components/ui";
import { SplitSelect } from "@/components/SplitSelect";

export const metadata = { title: "Zápasy" };

export default async function MatchesPage({ searchParams }: { searchParams: Promise<{ split?: string; filtr?: string }> }) {
  const sp = await searchParams;
  const { splits, split } = await resolveSplit(sp.split);
  const all = split ? await getMatches(split.id) : [];
  const filter = sp.filtr ?? "vse";
  const list = all.filter((m) =>
    filter === "nadchazejici" ? m.status === "SCHEDULED" || m.status === "LIVE" : filter === "vysledky" ? m.status === "COMPLETED" : true,
  );

  // seskupení podle fáze a kola
  const sections = new Map<string, typeof list>();
  for (const m of list) {
    const key = `${m.stage}${m.round ? ` · Kolo ${m.round}` : ""}`;
    if (!sections.has(key)) sections.set(key, []);
    sections.get(key)!.push(m);
  }
  const tab = (f: string, label: string) => (
    <Link
      href={`/zapasy?${new URLSearchParams({ ...(split ? { split: split.id } : {}), filtr: f })}`}
      className={`rounded-md px-3 py-1.5 text-sm font-semibold ${filter === f ? "bg-accent text-bg" : "text-muted hover:text-fg"}`}
    >
      {label}
    </Link>
  );

  return (
    <>
      <PageHeader title="Zápasy" subtitle={split?.name}>
        <div className="flex rounded-lg border border-line bg-panel p-1">
          {tab("vse", "Vše")}
          {tab("nadchazejici", "Nadcházející")}
          {tab("vysledky", "Výsledky")}
        </div>
        <SplitSelect splits={splits} value={split?.id} />
      </PageHeader>
      <div className="container-page space-y-8 py-8">
        {sections.size === 0 && <Empty>Žádné zápasy.</Empty>}
        {[...sections.entries()].map(([title, ms]) => (
          <section key={title}>
            <h2 className="section-title mb-3 text-base">{title}</h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {ms.map((m) => (
                <MatchCard key={m.id} m={m} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
