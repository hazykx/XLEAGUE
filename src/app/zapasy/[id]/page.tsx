import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { games, matches } from "@/db/schema";
import { getStaticData } from "@/lib/ddragon";
import { getCurrentUser } from "@/lib/auth";
import { Scoreboard } from "@/components/Scoreboard";
import { Empty, TeamLogo } from "@/components/ui";
import { fmtDateTime, MATCH_STATUS_LABELS } from "@/lib/format";

export const metadata = { title: "Zápas" };

export default async function MatchPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ hra?: string }> }) {
  const { id } = await params;
  const { hra } = await searchParams;
  const m = await db.query.matches.findFirst({
    where: eq(matches.id, id),
    with: {
      teamA: true,
      teamB: true,
      group: true,
      split: true,
      games: {
        orderBy: [asc(games.gameNumber)],
        with: { blueTeam: true, redTeam: true, players: { with: { user: true } } },
      },
    },
  });
  if (!m) notFound();
  const [dd, user] = await Promise.all([getStaticData(), getCurrentUser()]);
  const selected = m.games.find((g) => String(g.gameNumber) === hra) ?? m.games[0];
  const done = m.status === "COMPLETED";

  return (
    <>
      <div className="border-b border-line bg-gradient-to-b from-panel/70 to-transparent">
        <div className="container-page py-10">
          <div className="mb-6 flex flex-wrap items-center justify-center gap-2 text-sm text-muted">
            <Link href={`/zapasy?split=${m.splitId}`} className="link">
              {m.split.name}
            </Link>
            <span>·</span>
            <span>{m.stage}</span>
            {m.group && <span>· Skupina {m.group.name}</span>}
            {m.round && <span>· Kolo {m.round}</span>}
            <span className="badge-muted">BO{m.bestOf}</span>
            <span className={m.status === "LIVE" ? "badge-red" : "badge-muted"}>{MATCH_STATUS_LABELS[m.status]}</span>
            {user?.role === "ADMIN" && (
              <Link href={`/admin/zapasy/${m.id}`} className="badge-accent">
                Upravit
              </Link>
            )}
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4 sm:gap-10">
            <TeamSide team={m.teamA} dim={done && m.winnerId !== m.teamAId} />
            <div className="text-center">
              {done || m.status === "LIVE" ? (
                <div className="h-display text-5xl font-bold text-fg sm:text-7xl">
                  {m.scoreA}
                  <span className="mx-2 text-muted">:</span>
                  {m.scoreB}
                </div>
              ) : (
                <div className="h-display text-3xl font-bold text-muted">VS</div>
              )}
              <div className="mt-2 text-sm text-accent">{fmtDateTime(m.scheduledAt)}</div>
              {m.forfeit && <div className="badge-muted mt-2">Kontumace</div>}
            </div>
            <TeamSide team={m.teamB} dim={done && m.winnerId !== m.teamBId} right />
          </div>
          {(m.vodUrl || m.note) && (
            <div className="mt-6 text-center text-sm">
              {m.vodUrl && (
                <a href={m.vodUrl} target="_blank" rel="noreferrer" className="btn-secondary btn-sm">
                  ▶ Záznam / VOD
                </a>
              )}
              {m.note && <p className="mt-3 text-muted">{m.note}</p>}
            </div>
          )}
        </div>
      </div>

      <div className="container-page py-8">
        {m.games.length === 0 ? (
          <Empty>{done ? "K tomuto zápasu nejsou nahrané statistiky." : "Zápas ještě nebyl odehrán."}</Empty>
        ) : (
          <>
            {m.games.length > 1 && (
              <div className="mb-4 flex flex-wrap gap-2">
                {m.games.map((g) => (
                  <Link
                    key={g.id}
                    href={`/zapasy/${m.id}?hra=${g.gameNumber}`}
                    className={g.id === selected?.id ? "btn-primary btn-sm" : "btn-secondary btn-sm"}
                  >
                    Hra {g.gameNumber}
                    {g.winnerTeamId && (
                      <span className="opacity-70">
                        · {g.winnerTeamId === m.teamAId ? m.teamA?.tag : m.teamB?.tag}
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            )}
            {selected && <Scoreboard game={selected} dd={dd} />}
          </>
        )}
      </div>
    </>
  );
}

function TeamSide({ team, dim, right }: { team: { id: string; name: string; tag: string; logoUrl: string | null } | null; dim?: boolean; right?: boolean }) {
  return (
    <div className={`flex flex-col items-center gap-3 sm:flex-row ${right ? "sm:flex-row-reverse sm:text-right" : ""} ${dim ? "opacity-50" : ""}`}>
      <TeamLogo team={team} size={88} />
      <div className="text-center sm:text-inherit">
        {team ? (
          <Link href={`/tymy/${team.id}`} className="text-xl font-bold hover:text-accent sm:text-2xl">
            {team.name}
          </Link>
        ) : (
          <span className="text-xl font-bold text-muted">TBD</span>
        )}
        <div className="text-sm text-muted">{team?.tag}</div>
      </div>
    </div>
  );
}
