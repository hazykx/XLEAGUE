import Link from "next/link";
import { asc, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { adminAddLolAccount, adminRemoveLolAccount, setUserRole } from "@/actions/admin";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Avatar } from "@/components/ui";
import { discordAvatar, fmtDate, userName } from "@/lib/format";

export default async function AdminUsers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const list = await db.query.users.findMany({
    where: q ? or(ilike(users.username, `%${q}%`), ilike(users.displayName, `%${q}%`), ilike(users.discordId, `%${q}%`)) : undefined,
    orderBy: [asc(users.username)],
    with: { lolAccounts: true, memberships: { with: { team: true } } },
    limit: 100,
  });
  return (
    <>
      <h1 className="h-display text-3xl font-bold uppercase text-gold-2">Hráči</h1>
      <form className="flex gap-2">
        <input name="q" defaultValue={q} className="input max-w-sm" placeholder="Hledat jméno nebo Discord ID…" />
        <button className="btn-secondary">Hledat</button>
      </form>
      <div className="space-y-2">
        {list.map((u) => (
          <details key={u.id} className="card">
            <summary className="flex cursor-pointer flex-wrap items-center gap-3 p-3">
              <Avatar src={discordAvatar(u)} size={32} />
              <span className="font-semibold">{userName(u)}</span>
              <span className="text-xs text-muted">@{u.username} · {u.discordId}</span>
              {u.role === "ADMIN" && <span className="badge-gold">Admin</span>}
              <span className="ml-auto text-xs text-muted">
                {u.memberships[0]?.team.tag ?? "bez týmu"} · {u.lolAccounts.length} účtů · od {fmtDate(u.createdAt)}
              </span>
            </summary>
            <div className="space-y-4 border-t border-line p-4">
              <div className="flex flex-wrap gap-2">
                <Link href={`/hraci/${u.id}`} className="btn-secondary btn-sm">Profil</Link>
                <ActionForm action={setUserRole} confirm={u.role === "ADMIN" ? "Odebrat admin práva?" : "Udělit admin práva?"}>
                  <input type="hidden" name="id" value={u.id} />
                  <input type="hidden" name="role" value={u.role === "ADMIN" ? "USER" : "ADMIN"} />
                  <SubmitButton className="btn-secondary btn-sm">{u.role === "ADMIN" ? "Odebrat admina" : "Udělat adminem"}</SubmitButton>
                </ActionForm>
              </div>
              <div>
                <div className="label">LoL účty</div>
                <div className="space-y-1">
                  {u.lolAccounts.map((a) => (
                    <div key={a.id} className="flex items-center gap-2 text-sm">
                      <span>{a.gameName}<span className="text-muted">#{a.tagLine}</span> ({a.server})</span>
                      <ActionForm action={adminRemoveLolAccount} inlineMessage={false}>
                        <input type="hidden" name="id" value={a.id} />
                        <SubmitButton className="btn-ghost btn-sm" pendingText="…">✕</SubmitButton>
                      </ActionForm>
                    </div>
                  ))}
                </div>
                <ActionForm action={adminAddLolAccount} className="mt-2 flex flex-wrap gap-2" resetOnSuccess>
                  <input type="hidden" name="userId" value={u.id} />
                  <input name="riotId" className="input max-w-xs py-1 text-sm" placeholder="Jméno#TAG" />
                  <input name="server" className="input w-24 py-1 text-sm" defaultValue="EUNE" />
                  <SubmitButton className="btn-secondary btn-sm">Přidat účet</SubmitButton>
                </ActionForm>
              </div>
            </div>
          </details>
        ))}
      </div>
    </>
  );
}
