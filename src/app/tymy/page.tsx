import Link from "next/link";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { splitRegistrations, teams } from "@/db/schema";
import { resolveSplit } from "@/lib/queries";
import { Empty, PageHeader, TeamLogo } from "@/components/ui";
import { SplitSelect } from "@/components/SplitSelect";

export const metadata = { title: "Týmy" };

export default async function TeamsPage({ searchParams }: { searchParams: Promise<{ split?: string; vse?: string }> }) {
  const sp = await searchParams;
  const { splits, split } = await resolveSplit(sp.split);
  const showAll = sp.vse === "1" || !split;

  let list: (typeof teams.$inferSelect & { memberCount?: number })[] = [];
  if (showAll) {
    list = await db.query.teams.findMany({ where: eq(teams.disbanded, false), orderBy: [asc(teams.name)] });
  } else {
    const regs = await db.query.splitRegistrations.findMany({
      where: and(eq(splitRegistrations.splitId, split!.id), eq(splitRegistrations.status, "APPROVED")),
      with: { team: true, roster: true },
    });
    list = regs.map((r) => ({ ...r.team, memberCount: r.roster.length })).sort((a, b) => a.name.localeCompare(b.name, "cs"));
  }

  return (
    <>
      <PageHeader title="Týmy" subtitle={showAll ? "Všechny aktivní týmy" : `Týmy ve splitu ${split?.name}`}>
        {!showAll && <SplitSelect splits={splits} value={split?.id} />}
        <Link href={showAll ? "/tymy" : "/tymy?vse=1"} className="btn-secondary">
          {showAll ? "Týmy ve splitu" : "Všechny týmy"}
        </Link>
      </PageHeader>
      <div className="container-page py-8">
        {list.length === 0 ? (
          <Empty>Zatím tu nejsou žádné týmy.</Empty>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {list.map((t) => (
              <Link key={t.id} href={`/tymy/${t.id}`} className="card group flex flex-col items-center p-6 text-center transition hover:-translate-y-0.5 hover:border-accent/50">
                <TeamLogo team={t} size={96} />
                <div className="mt-4 text-lg font-bold group-hover:text-accent">{t.name}</div>
                <div className="badge-accent mt-1">{t.tag}</div>
                {t.memberCount !== undefined && <div className="mt-2 text-xs text-muted">{t.memberCount} hráčů na soupisce</div>}
              </Link>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
