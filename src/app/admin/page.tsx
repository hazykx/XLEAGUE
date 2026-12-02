import Link from "next/link";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { splitRegistrations } from "@/db/schema";
import { getCurrentSplit } from "@/lib/queries";
import { TeamLogo } from "@/components/ui";
import { fmtDateTime, SPLIT_STATUS_LABELS } from "@/lib/format";

export default async function AdminHome() {
  const counts = (
    await db.execute(sql`select
      (select count(*) from users)::int as users,
      (select count(*) from teams where not disbanded)::int as teams,
      (select count(*) from matches)::int as matches,
      (select count(*) from games)::int as games`)
  ).rows[0] as { users: number; teams: number; matches: number; games: number };
  const split = await getCurrentSplit();
  const pending = await db.query.splitRegistrations.findMany({
    where: eq(splitRegistrations.status, "PENDING"),
    with: { team: true, split: true, roster: true },
  });
  const unplayed = split
    ? await db.execute(sql`select m.id, m.scheduled_at as "scheduledAt", ta.name as a, tb.name as b
        from matches m left join teams ta on ta.id = m.team_a_id left join teams tb on tb.id = m.team_b_id
        where m.split_id = ${split.id} and m.status in ('SCHEDULED','LIVE') and m.scheduled_at < now()
        order by m.scheduled_at limit 10`)
    : { rows: [] };

  return (
    <>
      <h1 className="h-display text-3xl font-bold uppercase text-gold-2">Přehled</h1>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {[
          ["Hráčů", counts.users],
          ["Aktivních týmů", counts.teams],
          ["Zápasů", counts.matches],
          ["Nahraných her", counts.games],
        ].map(([l, v]) => (
          <div key={l} className="card card-pad">
            <div className="h-display text-3xl font-bold text-gold">{v}</div>
            <div className="text-xs uppercase text-muted">{l}</div>
          </div>
        ))}
      </div>
      <div className="card card-pad">
        <div className="flex items-center justify-between">
          <h2 className="section-title text-base">Aktuální split</h2>
          <Link href="/admin/splity" className="link text-sm">Spravovat splity →</Link>
        </div>
        {split ? (
          <p className="mt-2">
            <Link href={`/admin/splity/${split.id}`} className="link font-semibold">{split.name}</Link>{" "}
            <span className="badge-teal ml-2">{SPLIT_STATUS_LABELS[split.status]}</span>
          </p>
        ) : (
          <p className="mt-2 text-sm text-muted">Žádný veřejný split. Vytvoř nový v sekci Splity a nastav mu stav „Registrace“.</p>
        )}
      </div>
      <div className="card card-pad">
        <h2 className="section-title mb-3 text-base">Přihlášky čekající na schválení ({pending.length})</h2>
        {pending.length === 0 ? (
          <p className="text-sm text-muted">Nic nečeká.</p>
        ) : (
          <div className="space-y-2">
            {pending.map((r) => (
              <Link key={r.id} href={`/admin/splity/${r.splitId}#registrace`} className="flex items-center gap-3 rounded-lg border border-line p-2 hover:border-gold/40">
                <TeamLogo team={r.team} size={28} />
                <span className="flex-1 font-semibold">{r.team.name}</span>
                <span className="text-xs text-muted">{r.split.name} · {r.roster.length} hráčů</span>
              </Link>
            ))}
          </div>
        )}
      </div>
      {unplayed.rows.length > 0 && (
        <div className="card card-pad">
          <h2 className="section-title mb-3 text-base">Zápasy po termínu bez výsledku</h2>
          <div className="space-y-1 text-sm">
            {(unplayed.rows as { id: string; scheduledAt: Date; a: string; b: string }[]).map((m) => (
              <Link key={m.id} href={`/admin/zapasy/${m.id}`} className="flex justify-between rounded px-2 py-1 hover:bg-panel-2">
                <span>{m.a ?? "TBD"} vs {m.b ?? "TBD"}</span>
                <span className="text-muted">{fmtDateTime(m.scheduledAt)}</span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
