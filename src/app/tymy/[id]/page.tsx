import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { lolAccounts, splitRegistrations, teamMembers, teams } from "@/db/schema";
import { inArray } from "drizzle-orm";
import { RankPill } from "@/components/Rank";
import { refreshStale } from "@/lib/riot";
import { getChampionStats, getTeamMatches, getTeamStats, getPlayerStats } from "@/lib/queries";
import { getStaticData } from "@/lib/ddragon";
import { Avatar, ChampIcon, Empty, PageHeader, TeamLogo } from "@/components/ui";
import { MatchCard } from "@/components/MatchCard";
import { PositionIcon } from "@/components/PositionIcon";
import { discordAvatar, fmtDuration, kda, pct, POSITION_LABELS, REG_STATUS_LABELS, TEAM_ROLE_LABELS, userName } from "@/lib/format";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await db.query.teams.findFirst({ where: eq(teams.id, id) });
  return { title: t?.name ?? "Tým" };
}

export default async function TeamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const team = await db.query.teams.findFirst({ where: eq(teams.id, id) });
  if (!team) notFound();
  const [members, regs, matchList, teamStats, champs, dd] = await Promise.all([
    db.query.teamMembers.findMany({ where: eq(teamMembers.teamId, id), with: { user: true } }),
    db.query.splitRegistrations.findMany({
      where: eq(splitRegistrations.teamId, id),
      with: { split: true, roster: { with: { user: true } } },
      orderBy: [desc(splitRegistrations.createdAt)],
    }),
    getTeamMatches(id),
    getTeamStats(null),
    getChampionStats(null, { teamId: id }),
    getStaticData(),
  ]);
  const stats = teamStats.find((s) => s.teamId === id);
  const accs = members.length ? await db.select().from(lolAccounts).where(inArray(lolAccounts.userId, members.map((m) => m.userId))) : [];
  const mainAcc = new Map<string, (typeof accs)[number]>();
  for (const a of accs) if (a.isMain || !mainAcc.has(a.userId)) mainAcc.set(a.userId, a);
  void refreshStale([...mainAcc.values()].map((a) => a.id)).catch(() => {});
  const allPlayers = await getPlayerStats(null);
  members.sort((a, b) => (a.role === "CAPTAIN" ? -1 : b.role === "CAPTAIN" ? 1 : 0));
  const upcoming = matchList.filter((m) => m.status === "SCHEDULED" || m.status === "LIVE").reverse();
  const played = matchList.filter((m) => m.status === "COMPLETED");
  const seriesW = played.filter((m) => m.winnerId === id).length;

  return (
    <>
      <div className="border-b border-line bg-gradient-to-b from-panel/70 to-transparent">
        <div className="container-page flex flex-col items-center gap-6 py-10 sm:flex-row">
          <TeamLogo team={team} size={120} />
          <div className="text-center sm:text-left">
            <div className="badge-accent">{team.tag}</div>
            <h1 className="h-display mt-2 text-4xl font-bold text-fg">{team.name}</h1>
            {team.disbanded && <span className="badge-red mt-2">Rozpuštěný tým</span>}
            {team.description && <p className="mt-2 max-w-2xl text-muted">{team.description}</p>}
          </div>
          <div className="grid grid-cols-3 gap-6 text-center sm:ml-auto">
            <div>
              <div className="h-display text-3xl font-bold text-accent">
                {seriesW}–{played.length - seriesW}
              </div>
              <div className="text-xs uppercase text-muted">Série</div>
            </div>
            <div>
              <div className="h-display text-3xl font-bold text-accent">{stats ? pct(stats.wins, stats.games) : "–"}</div>
              <div className="text-xs uppercase text-muted">Winrate her</div>
            </div>
            <div>
              <div className="h-display text-3xl font-bold text-accent">{stats ? fmtDuration(Math.round(stats.avgDuration)) : "–"}</div>
              <div className="text-xs uppercase text-muted">Prům. délka</div>
            </div>
          </div>
        </div>
      </div>

      <div className="container-page grid gap-8 py-8 lg:grid-cols-[1fr_1.3fr] [&>*]:min-w-0">
        <div className="space-y-6">
          <div className="card card-pad">
            <h2 className="section-title mb-4 text-base">Aktuální soupiska</h2>
            {members.length === 0 && <p className="text-sm text-muted">Tým nemá žádné členy.</p>}
            <div className="space-y-2">
              {members.map((m) => {
                const ps = allPlayers.find((p) => p.userId === m.userId);
                return (
                  <Link key={m.id} href={`/hraci/${m.userId}`} className="flex items-center gap-3 rounded-lg border border-line bg-panel-2/40 p-3 hover:border-accent/40">
                    <Avatar src={discordAvatar(m.user)} size={36} />
                    <div className="flex-1">
                      <div className="font-semibold">{userName(m.user)}</div>
                      <div className="flex items-center gap-1.5 text-xs text-muted">
                        {m.position && <PositionIcon pos={m.position} className="h-4 w-4" />}
                        {m.position ? POSITION_LABELS[m.position] : "—"} · {TEAM_ROLE_LABELS[m.role]}
                      </div>
                      {mainAcc.get(m.userId)?.soloTier && (
                        <RankPill tier={mainAcc.get(m.userId)!.soloTier} div={mainAcc.get(m.userId)!.soloRank} lp={mainAcc.get(m.userId)!.soloLp} />
                      )}
                    </div>
                    {ps && (
                      <div className="text-right text-xs text-muted">
                        <div className="font-semibold text-fg">{kda(ps.kills, ps.deaths, ps.assists)} KDA</div>
                        {ps.games} her
                      </div>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>

          {champs.length > 0 && (
            <div className="card card-pad">
              <h2 className="section-title mb-4 text-base">Nejhranější championi</h2>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {champs.slice(0, 9).map((c) => (
                  <div key={c.champion} className="flex items-center gap-2 rounded-lg border border-line p-2">
                    <ChampIcon v={dd.version} champ={c.champion} size={32} name={dd.champions[c.champion]} />
                    <div className="text-xs">
                      <div className="font-semibold">{dd.champions[c.champion] ?? c.champion}</div>
                      <div className="text-muted">
                        {c.picks}× · {pct(c.wins, c.picks)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {regs.length > 0 && (
            <div className="card card-pad">
              <h2 className="section-title mb-4 text-base">Splity</h2>
              <div className="space-y-4">
                {regs.map((r) => (
                  <div key={r.id}>
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{r.split.name}</span>
                      <span className="text-xs text-muted">{REG_STATUS_LABELS[r.status]}</span>
                    </div>
                    <div className="mt-1 text-sm text-muted">{r.roster.map((e) => userName(e.user)).join(", ")}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-6">
          {stats && (
            <div className="card card-pad grid grid-cols-3 gap-4 text-center sm:grid-cols-6">
              {[
                ["Hry", stats.games],
                ["Kills/hra", (stats.kills / stats.games).toFixed(1)],
                ["Deaths/hra", (stats.deaths / stats.games).toFixed(1)],
                ["Draci/hra", (stats.dragons / stats.games).toFixed(1)],
                ["Baroni/hra", (stats.barons / stats.games).toFixed(1)],
                ["Věže/hra", (stats.towers / stats.games).toFixed(1)],
              ].map(([l, v]) => (
                <div key={l as string}>
                  <div className="text-xl font-bold text-fg">{v}</div>
                  <div className="text-[11px] uppercase text-muted">{l}</div>
                </div>
              ))}
            </div>
          )}
          <div>
            <h2 className="section-title mb-4 text-base">Nadcházející zápasy</h2>
            <div className="space-y-3">{upcoming.length ? upcoming.map((m) => <MatchCard key={m.id} m={m} compact />) : <Empty>Žádné naplánované zápasy.</Empty>}</div>
          </div>
          <div>
            <h2 className="section-title mb-4 text-base">Odehrané zápasy</h2>
            <div className="space-y-3">{played.length ? played.map((m) => <MatchCard key={m.id} m={m} compact />) : <Empty>Zatím žádné odehrané zápasy.</Empty>}</div>
          </div>
        </div>
      </div>
    </>
  );
}
