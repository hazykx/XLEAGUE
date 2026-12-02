import { getStandings, resolveSplit } from "@/lib/queries";
import { StandingsTable } from "@/components/StandingsTable";
import { Empty, PageHeader } from "@/components/ui";
import { SplitSelect } from "@/components/SplitSelect";

export const metadata = { title: "Tabulka" };

export default async function TablePage({ searchParams }: { searchParams: Promise<{ split?: string }> }) {
  const sp = await searchParams;
  const { splits, split } = await resolveSplit(sp.split);
  const standings = split ? await getStandings(split.id) : [];
  return (
    <>
      <PageHeader title="Tabulka" subtitle={split ? `${split.name} · výhra ${split.pointsWin} b., prohra ${split.pointsLoss} b.` : undefined}>
        <SplitSelect splits={splits} value={split?.id} />
      </PageHeader>
      <div className="container-page py-8">
        {standings.length === 0 ? (
          <Empty>Pro tento split zatím nejsou vytvořené skupiny.</Empty>
        ) : (
          <div className="grid gap-6 xl:grid-cols-2">
            {standings.map((g) => (
              <StandingsTable key={g.group.id} name={g.group.name} rows={g.rows} />
            ))}
          </div>
        )}
        <p className="mt-4 text-xs text-muted">Z = zápasy, V = výhry, P = prohry, Hry = skóre jednotlivých her. Pořadí: body → rozdíl her → vyhrané hry.</p>
      </div>
    </>
  );
}
