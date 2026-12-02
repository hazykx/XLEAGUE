/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { lolAccounts, matches, splitRegistrations, teams } from "@/db/schema";
import { inArray } from "drizzle-orm";
import { RankPill } from "@/components/Rank";
import { refreshStale } from "@/lib/riot";
import { resolveSplit } from "@/lib/queries";
import { Empty, PageHeader, TeamLogo } from "@/components/ui";
import { SplitSelect } from "@/components/SplitSelect";
import { PositionIcon } from "@/components/PositionIcon";
import { discordAvatar, userName } from "@/lib/format";

export const metadata = { title: "Týmy" };

const SLOTS = [
  ["TOP", "Top"],
  ["JUNGLE", "Jungle"],
  ["MID", "Mid"],
  ["ADC", "ADC"],
  ["SUPPORT", "Support"],
] as const;

type U = { id: string; discordId: string; avatar: string | null; displayName: string | null; username: string };
type Member = { user: U; position: string | null; role: string };
type Row = {
  team: typeof teams.$inferSelect;
  members: Member[];
  record?: { w: number; l: number };
};

/** Vybere hlavní sestavu: na každou pozici jednoho hráče (náhradníci až nakonec) */
function startingFive(members: Member[]) {
  const sorted = [...members].sort((a, b) => Number(a.role === "SUBSTITUTE") - Number(b.role === "SUBSTITUTE"));
  const used = new Set<string>();
  const lineup = SLOTS.map(([pos]) => {
    const m = sorted.find((x) => x.position === pos && !used.has(x.user.id));
    if (m) used.add(m.user.id);
    return m ?? null;
  });
  // volné sloty doplníme hráči bez pozice / FILL
  lineup.forEach((slot, i) => {
    if (slot) return;
    const m = sorted.find((x) => (!x.position || x.position === "FILL") && x.role !== "SUBSTITUTE" && !used.has(x.user.id));
    if (m) {
      used.add(m.user.id);
      lineup[i] = m;
    }
  });
  return lineup;
}

export default async function TeamsPage({ searchParams }: { searchParams: Promise<{ split?: string; vse?: string }> }) {
  const sp = await searchParams;
  const { splits, split } = await resolveSplit(sp.split);
  const showAll = sp.vse === "1" || !split;

  let rows: Row[] = [];
  if (showAll) {
    const list = await db.query.teams.findMany({
      where: eq(teams.disbanded, false),
      orderBy: [asc(teams.name)],
      with: { members: { with: { user: true } } },
    });
    rows = list.map((t) => ({ team: t, members: t.members }));
  } else {
    const regs = await db.query.splitRegistrations.findMany({
      where: and(eq(splitRegistrations.splitId, split!.id), eq(splitRegistrations.status, "APPROVED")),
      with: { team: true, roster: { with: { user: true } } },
    });
    const done = await db.select().from(matches).where(and(eq(matches.splitId, split!.id), eq(matches.status, "COMPLETED")));
    rows = regs.map((r) => {
      const mine = done.filter((m) => m.teamAId === r.teamId || m.teamBId === r.teamId);
      const w = mine.filter((m) => m.winnerId === r.teamId).length;
      return { team: r.team, members: r.roster, record: { w, l: mine.length - w } };
    });
    rows.sort(
      (a, b) => b.record!.w - a.record!.w || a.record!.l - b.record!.l || a.team.name.localeCompare(b.team.name, "cs"),
    );
  }

  const userIds = [...new Set(rows.flatMap((r) => r.members.map((m) => m.user.id)))];
  const accs = userIds.length ? await db.select().from(lolAccounts).where(inArray(lolAccounts.userId, userIds)) : [];
  const mainAcc = new Map<string, (typeof accs)[number]>();
  for (const a of accs) if (a.isMain || !mainAcc.has(a.userId)) mainAcc.set(a.userId, a);
  void refreshStale([...mainAcc.values()].map((a) => a.id)).catch(() => {});

  return (
    <>
      <PageHeader title="Týmy" subtitle={showAll ? `${rows.length} aktivních týmů` : `${split?.name} · ${rows.length} týmů`}>
        {!showAll && <SplitSelect splits={splits} value={split?.id} />}
        <Link href={showAll ? "/tymy" : "/tymy?vse=1"} className="btn-secondary">
          {showAll ? "Týmy ve splitu" : "Všechny týmy"}
        </Link>
      </PageHeader>
      <div className="container-page py-8">
        {rows.length === 0 ? (
          <Empty>Zatím tu nejsou žádné týmy.</Empty>
        ) : (
          <div className="card overflow-x-auto">
            <div className="min-w-[1080px]">
              {/* záhlaví */}
              <div className="mono grid grid-cols-[48px_300px_1fr_110px] items-center border-b border-line px-5 py-3 text-[11px] uppercase tracking-[0.08em] text-muted">
                <span>#</span>
                <span>Tým</span>
                <span>Hlavní sestava</span>
                <span className="text-right">{showAll ? "Sestava" : "Bilance"}</span>
              </div>
              {rows.map((r, i) => {
                const lineup = startingFive(r.members);
                const filled = lineup.filter(Boolean).length;
                return (
                  <div
                    key={r.team.id}
                    className="group grid grid-cols-[48px_300px_1fr_110px] items-center border-b border-line/60 px-5 py-4 transition-colors last:border-0 hover:bg-white/[0.025]"
                  >
                    <span className="mono text-lg text-muted group-hover:text-accent">{i + 1}</span>
                    <Link href={`/tymy/${r.team.id}`} className="flex min-w-0 items-center gap-4">
                      <TeamLogo team={r.team} size={52} />
                      <div className="min-w-0">
                        <div className="truncate text-lg font-semibold group-hover:text-accent">{r.team.name}</div>
                        <div className="mono mt-0.5 flex items-center gap-2 text-xs text-muted">
                          <span className="rounded border border-line px-1.5 py-px text-accent">{r.team.tag}</span>
                          <span>{r.members.length} hráčů</span>
                        </div>
                      </div>
                    </Link>
                    <div className="grid grid-cols-5 gap-3">
                      {lineup.map((m, si) => {
                        const [pos, label] = SLOTS[si];
                        return m ? (
                          <Link key={pos} href={`/hraci/${m.user.id}`} className="flex min-w-0 items-center gap-2.5 rounded-lg p-1 hover:bg-white/[0.04]">
                            <img src={discordAvatar(m.user)} alt="" className="h-10 w-10 shrink-0 rounded-lg bg-panel-2 object-cover" />
                            <div className="min-w-0">
                              <div className="truncate text-sm font-semibold">{userName(m.user)}</div>
                              <div className="mono flex items-center gap-1 text-[11px] text-muted">
                                <PositionIcon pos={pos} className="h-4 w-4" />
                                {label}
                              </div>
                              {mainAcc.get(m.user.id)?.soloTier && (
                                <RankPill tier={mainAcc.get(m.user.id)!.soloTier} div={mainAcc.get(m.user.id)!.soloRank} />
                              )}
                            </div>
                          </Link>
                        ) : (
                          <div key={pos} className="flex min-w-0 items-center gap-2.5 p-1 opacity-50">
                            <div className="h-10 w-10 shrink-0 rounded-lg border border-dashed border-line" />
                            <div>
                              <div className="text-sm text-muted">—</div>
                              <div className="mono flex items-center gap-1 text-[11px] text-muted">
                                <PositionIcon pos={pos} className="h-4 w-4" />
                                {label}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="text-right">
                      {r.record ? (
                        <div className="mono text-lg font-semibold">
                          <span className="text-accent">{r.record.w}</span>
                          <span className="text-muted"> – </span>
                          <span>{r.record.l}</span>
                        </div>
                      ) : (
                        <div className={`mono text-sm ${filled === 5 ? "text-accent" : "text-muted"}`}>{filled} z 5</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
