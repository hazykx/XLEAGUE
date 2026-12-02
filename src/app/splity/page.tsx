import Link from "next/link";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { getPublicSplits } from "@/lib/queries";
import { Empty, PageHeader } from "@/components/ui";
import { fmtDate, SPLIT_STATUS_LABELS } from "@/lib/format";

export const metadata = { title: "Archiv splitů" };

export default async function SplitsPage() {
  const splits = await getPublicSplits();
  const counts = await db.execute(sql`
    select s.id,
      (select count(*) from split_registrations r where r.split_id = s.id and r.status = 'APPROVED')::int as teams,
      (select count(*) from matches m where m.split_id = s.id and m.status = 'COMPLETED')::int as matches
    from splits s`);
  const cmap = new Map((counts.rows as { id: string; teams: number; matches: number }[]).map((r) => [r.id, r]));
  return (
    <>
      <PageHeader title="Archiv splitů" subtitle="Všechny splity ligy včetně odehraných – data zůstávají uložená." />
      <div className="container-page py-8">
        {splits.length === 0 ? (
          <Empty>Zatím žádné splity.</Empty>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {splits.map((s) => (
              <div key={s.id} className="card card-pad">
                <div className="flex items-center justify-between">
                  <span className="badge-muted">{s.year} · Split {s.number}</span>
                  <span className={s.status === "ONGOING" ? "badge-teal" : s.status === "REGISTRATION" ? "badge-gold" : "badge-muted"}>{SPLIT_STATUS_LABELS[s.status]}</span>
                </div>
                <h2 className="h-display mt-3 text-xl font-bold uppercase text-gold-2">{s.name}</h2>
                <p className="mt-1 text-sm text-muted">
                  {fmtDate(s.startDate)} – {fmtDate(s.endDate)} · {cmap.get(s.id)?.teams ?? 0} týmů · {cmap.get(s.id)?.matches ?? 0} odehraných zápasů
                </p>
                <div className="mt-4 flex flex-wrap gap-2 text-sm">
                  <Link className="btn-secondary btn-sm" href={`/tabulka?split=${s.id}`}>Tabulka</Link>
                  <Link className="btn-secondary btn-sm" href={`/zapasy?split=${s.id}`}>Zápasy</Link>
                  <Link className="btn-secondary btn-sm" href={`/statistiky?split=${s.id}`}>Statistiky</Link>
                  <Link className="btn-secondary btn-sm" href={`/tymy?split=${s.id}`}>Týmy</Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
