import Link from "next/link";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { splits } from "@/db/schema";
import { createSplit } from "@/actions/admin";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { SplitFields } from "@/components/SplitFields";
import { fmtDate, SPLIT_STATUS_LABELS } from "@/lib/format";

export default async function AdminSplits() {
  const list = await db.query.splits.findMany({ orderBy: [desc(splits.year), desc(splits.number)] });
  return (
    <>
      <h1 className="h-display text-3xl font-bold uppercase text-gold-2">Splity</h1>
      <div className="card overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>Název</th>
              <th>Rok / split</th>
              <th>Stav</th>
              <th>Termín</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {list.map((s) => (
              <tr key={s.id}>
                <td className="font-semibold">{s.name}</td>
                <td>
                  {s.year} / {s.number}
                </td>
                <td>
                  <span className={s.status === "ONGOING" ? "badge-teal" : s.status === "REGISTRATION" ? "badge-gold" : "badge-muted"}>{SPLIT_STATUS_LABELS[s.status]}</span>
                </td>
                <td className="text-muted">
                  {fmtDate(s.startDate)} – {fmtDate(s.endDate)}
                </td>
                <td className="text-right">
                  <Link href={`/admin/splity/${s.id}`} className="btn-secondary btn-sm">
                    Spravovat
                  </Link>
                </td>
              </tr>
            ))}
            {list.length === 0 && (
              <tr>
                <td colSpan={5} className="text-center text-muted">
                  Zatím žádný split.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="card card-pad">
        <h2 className="section-title mb-1 text-base">Nový split</h2>
        <p className="mb-4 text-sm text-muted">
          Stav <b>Koncept</b> = neviditelný. <b>Registrace</b> = na úvodní stránce se zobrazí přihlašování týmů. <b>Probíhá</b> = úvodní stránka ukazuje tabulky a zápasy. <b>Ukončen</b> = split se archivuje, data zůstávají.
        </p>
        <ActionForm action={createSplit} className="space-y-4">
          <SplitFields />
          <SubmitButton>Vytvořit split</SubmitButton>
        </ActionForm>
      </div>
    </>
  );
}
