import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { teamMembers, teams, users } from "@/db/schema";
import { adminAddMember, adminDeleteTeam, adminRemoveMember, adminUpdateMember, adminUpdateTeam } from "@/actions/admin";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Avatar, TeamLogo } from "@/components/ui";
import { discordAvatar, TEAM_ROLE_LABELS, userName } from "@/lib/format";

export default async function AdminTeam({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const team = await db.query.teams.findFirst({ where: eq(teams.id, id) });
  if (!team) notFound();
  const members = await db.query.teamMembers.findMany({ where: eq(teamMembers.teamId, id), with: { user: true } });
  const taken = new Set((await db.select({ u: teamMembers.userId }).from(teamMembers)).map((r) => r.u));
  const free = (await db.select().from(users).orderBy(asc(users.username))).filter((u) => !taken.has(u.id));

  return (
    <>
      <div>
        <Link href="/admin/tymy" className="link text-sm">← Týmy</Link>
        <div className="mt-2 flex items-center gap-3">
          <TeamLogo team={team} size={56} />
          <h1 className="h-display text-3xl font-bold uppercase text-gold-2">{team.name}</h1>
          <Link href={`/tymy/${team.id}`} className="btn-secondary btn-sm">Na webu</Link>
        </div>
      </div>
      <div className="card card-pad">
        <h2 className="section-title mb-4 text-base">Údaje týmu</h2>
        <ActionForm action={adminUpdateTeam} className="grid gap-3 sm:grid-cols-2">
          <input type="hidden" name="id" value={team.id} />
          <div>
            <label className="label">Název</label>
            <input name="name" className="input" defaultValue={team.name} required />
          </div>
          <div>
            <label className="label">Zkratka</label>
            <input name="tag" className="input uppercase" defaultValue={team.tag} maxLength={3} required />
          </div>
          <div>
            <label className="label">Nové logo</label>
            <input name="logo" type="file" accept="image/*" className="input" />
          </div>
          <div className="flex flex-col justify-end gap-2 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" name="removeLogo" value="1" /> Odstranit logo</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="disbanded" value="1" defaultChecked={team.disbanded} /> Rozpuštěný tým</label>
          </div>
          <div className="sm:col-span-2">
            <label className="label">Popis</label>
            <textarea name="description" className="input" defaultValue={team.description ?? ""} />
          </div>
          <div>
            <SubmitButton>Uložit</SubmitButton>
          </div>
        </ActionForm>
      </div>
      <div className="card card-pad">
        <h2 className="section-title mb-4 text-base">Členové</h2>
        <div className="space-y-2">
          {members.map((m) => (
            <div key={m.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-line p-2">
              <Avatar src={discordAvatar(m.user)} size={28} />
              <span className="flex-1 font-semibold">{userName(m.user)} <span className="text-xs text-muted">@{m.user.username}</span></span>
              <ActionForm action={adminUpdateMember} className="flex gap-2" inlineMessage={false}>
                <input type="hidden" name="memberId" value={m.id} />
                <select name="role" defaultValue={m.role} className="input py-1 text-xs">
                  {Object.entries(TEAM_ROLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <SubmitButton className="btn-secondary btn-sm" pendingText="…">Uložit</SubmitButton>
              </ActionForm>
              <ActionForm action={adminRemoveMember} inlineMessage={false} confirm="Odebrat hráče z týmu?">
                <input type="hidden" name="memberId" value={m.id} />
                <SubmitButton className="btn-danger btn-sm" pendingText="…">Odebrat</SubmitButton>
              </ActionForm>
            </div>
          ))}
        </div>
        <ActionForm action={adminAddMember} className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
          <input type="hidden" name="teamId" value={team.id} />
          <select name="userId" className="input max-w-xs">
            <option value="">— hráč bez týmu —</option>
            {free.map((u) => <option key={u.id} value={u.id}>{userName(u)} (@{u.username})</option>)}
          </select>
          <select name="role" className="input w-auto">
            {Object.entries(TEAM_ROLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <SubmitButton className="btn-secondary">Přidat do týmu</SubmitButton>
        </ActionForm>
      </div>
      <details className="card card-pad border-red-500/30">
        <summary className="cursor-pointer font-semibold text-red-300">Smazat tým natrvalo</summary>
        <p className="mt-2 text-sm text-muted">Smaže tým i jeho registrace. Zápasy zůstanou, ale ztratí odkaz na tým. Doporučujeme raději označit tým jako rozpuštěný.</p>
        <ActionForm action={adminDeleteTeam} className="mt-3 flex gap-2">
          <input type="hidden" name="id" value={team.id} />
          <input name="confirm" className="input max-w-48" placeholder="Napiš SMAZAT" />
          <SubmitButton className="btn-danger">Smazat</SubmitButton>
        </ActionForm>
      </details>
    </>
  );
}
