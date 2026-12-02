import Link from "next/link";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { teams } from "@/db/schema";
import { adminCreateTeam } from "@/actions/admin";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { TeamLogo } from "@/components/ui";

export default async function AdminTeams() {
  const list = await db.query.teams.findMany({ orderBy: [asc(teams.disbanded), asc(teams.name)], with: { members: true } });
  return (
    <>
      <h1 className="h-display text-3xl font-bold uppercase text-gold-2">Týmy</h1>
      <div className="card overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>Tým</th>
              <th>Zkratka</th>
              <th>Členů</th>
              <th>Stav</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {list.map((t) => (
              <tr key={t.id}>
                <td>
                  <div className="flex items-center gap-2">
                    <TeamLogo team={t} size={28} />
                    <span className="font-semibold">{t.name}</span>
                  </div>
                </td>
                <td>{t.tag}</td>
                <td>{t.members.length}</td>
                <td>{t.disbanded ? <span className="badge-red">Rozpuštěn</span> : <span className="badge-green">Aktivní</span>}</td>
                <td className="text-right">
                  <Link href={`/admin/tymy/${t.id}`} className="btn-secondary btn-sm">Upravit</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card card-pad">
        <h2 className="section-title mb-4 text-base">Vytvořit tým (bez kapitána)</h2>
        <ActionForm action={adminCreateTeam} className="grid gap-3 sm:grid-cols-4" resetOnSuccess>
          <input name="name" className="input sm:col-span-2" placeholder="Název" required />
          <input name="tag" className="input uppercase" placeholder="TAG" maxLength={3} required />
          <input name="logo" type="file" accept="image/*" className="input" />
          <div className="sm:col-span-4">
            <SubmitButton>Vytvořit</SubmitButton>
          </div>
        </ActionForm>
      </div>
    </>
  );
}
