import Link from "next/link";
import { and, eq, ilike, isNull, ne, notInArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { splitRegistrations, teamInvites, teamMembers, users } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { getPublicSplits } from "@/lib/queries";
import {
  cancelInvite,
  createTeam,
  disbandTeam,
  invitePlayer,
  kickMember,
  leaveTeam,
  registerForSplit,
  respondInvite,
  updateMember,
  updateTeam,
  withdrawRegistration,
} from "@/actions/team";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Avatar, Empty, PageHeader, TeamLogo } from "@/components/ui";
import {
  discordAvatar,
  fmtDateTime,
  POSITION_LABELS,
  POSITIONS,
  REG_STATUS_LABELS,
  TEAM_ROLE_LABELS,
  userName,
} from "@/lib/format";

export const metadata = { title: "Můj tým" };

export default async function MyTeamPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireUser();
  const { q } = await searchParams;
  const membership = await db.query.teamMembers.findFirst({
    where: eq(teamMembers.userId, user.id),
    with: { team: true },
  });

  const myInvites = await db.query.teamInvites.findMany({
    where: and(eq(teamInvites.userId, user.id), eq(teamInvites.status, "PENDING")),
    with: { team: true },
  });

  if (!membership) {
    return (
      <>
        <PageHeader title="Můj tým" subtitle="Zatím nejsi v žádném týmu." />
        <div className="container-page grid gap-6 py-8 lg:grid-cols-2">
          <div className="card card-pad">
            <h2 className="section-title mb-4 text-base">Pozvánky do týmů</h2>
            {myInvites.length === 0 ? (
              <p className="text-sm text-muted">Nemáš žádné pozvánky. Kapitán tě může pozvat podle tvého Discord jména <b>@{user.username}</b>.</p>
            ) : (
              <div className="space-y-3">
                {myInvites.map((inv) => (
                  <div key={inv.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-panel-2/50 p-3">
                    <TeamLogo team={inv.team} size={40} />
                    <div className="flex-1">
                      <div className="font-semibold">{inv.team.name}</div>
                      <div className="text-xs text-muted">[{inv.team.tag}]</div>
                    </div>
                    <ActionForm action={respondInvite} inlineMessage={false}>
                      <input type="hidden" name="id" value={inv.id} />
                      <input type="hidden" name="accept" value="1" />
                      <SubmitButton className="btn-primary btn-sm">Přijmout</SubmitButton>
                    </ActionForm>
                    <ActionForm action={respondInvite} inlineMessage={false}>
                      <input type="hidden" name="id" value={inv.id} />
                      <input type="hidden" name="accept" value="0" />
                      <SubmitButton className="btn-ghost btn-sm">Odmítnout</SubmitButton>
                    </ActionForm>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="card card-pad">
            <h2 className="section-title mb-4 text-base">Založit nový tým</h2>
            <ActionForm action={createTeam} className="space-y-4">
              <div>
                <label className="label">Název týmu</label>
                <input name="name" className="input" required minLength={3} maxLength={32} placeholder="Prague Penguins" />
              </div>
              <div>
                <label className="label">Zkratka (3 znaky)</label>
                <input name="tag" className="input uppercase" required minLength={3} maxLength={3} pattern="[A-Za-z0-9]{3}" placeholder="PPG" />
              </div>
              <div>
                <label className="label">Logo (PNG/JPG/WEBP/SVG, max 2 MB, ideálně čtvercové)</label>
                <input name="logo" type="file" accept="image/*" className="input" />
              </div>
              <div>
                <label className="label">Popis (nepovinné)</label>
                <textarea name="description" className="input min-h-20" maxLength={500} />
              </div>
              <SubmitButton>Založit tým</SubmitButton>
            </ActionForm>
          </div>
        </div>
      </>
    );
  }

  const team = membership.team;
  const isCaptain = membership.role === "CAPTAIN";
  const members = await db.query.teamMembers.findMany({
    where: eq(teamMembers.teamId, team.id),
    with: { user: true },
  });
  members.sort((a, b) => (a.role === "CAPTAIN" ? -1 : b.role === "CAPTAIN" ? 1 : 0));
  const sentInvites = await db.query.teamInvites.findMany({
    where: and(eq(teamInvites.teamId, team.id), eq(teamInvites.status, "PENDING")),
    with: { user: true },
  });
  const openSplits = (await getPublicSplits()).filter((s) => s.status === "REGISTRATION");
  const regs = await db.query.splitRegistrations.findMany({
    where: eq(splitRegistrations.teamId, team.id),
    with: { split: true, roster: true },
  });

  let searchResults: (typeof users.$inferSelect)[] = [];
  if (isCaptain && q && q.trim().length >= 2) {
    const memberIds = (await db.select({ id: teamMembers.userId }).from(teamMembers)).map((m) => m.id);
    const term = `%${q.trim()}%`;
    searchResults = await db
      .select()
      .from(users)
      .where(
        and(
          or(ilike(users.username, term), ilike(users.displayName, term)),
          memberIds.length ? notInArray(users.id, memberIds) : sql`true`,
        ),
      )
      .limit(10);
  }

  return (
    <>
      <PageHeader title={team.name} subtitle={`[${team.tag}] · ${members.length} členů · Ty jsi ${TEAM_ROLE_LABELS[membership.role].toLowerCase()}`}>
        <Link href={`/tymy/${team.id}`} className="btn-secondary">
          Veřejná stránka týmu
        </Link>
      </PageHeader>
      <div className="container-page grid gap-6 py-8 lg:grid-cols-[1.4fr_1fr] [&>*]:min-w-0">
        <div className="space-y-6">
          {/* Registrace do splitu */}
          {openSplits.map((split) => {
            const reg = regs.find((r) => r.splitId === split.id);
            const rosterIds = new Set(reg?.roster.map((r) => r.userId) ?? members.map((m) => m.userId));
            return (
              <div key={split.id} id="registrace" className="card card-pad border-accent/40">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="section-title text-base">Registrace: {split.name}</h2>
                  {reg && <span className={reg.status === "APPROVED" ? "badge-green" : reg.status === "REJECTED" ? "badge-red" : "badge-accent"}>{REG_STATUS_LABELS[reg.status]}</span>}
                </div>
                {split.registrationDeadline && <p className="mt-1 text-sm text-muted">Uzávěrka: {fmtDateTime(split.registrationDeadline)}</p>}
                {!isCaptain ? (
                  <p className="mt-3 text-sm text-muted">{reg ? "Tým je přihlášen." : "Tým může přihlásit jen kapitán."}</p>
                ) : reg?.status === "APPROVED" ? (
                  <p className="mt-3 text-sm text-muted">Registrace je schválena. Změny soupisky řeš s adminem.</p>
                ) : (
                  <ActionForm action={registerForSplit} className="mt-4 space-y-3">
                    <input type="hidden" name="splitId" value={split.id} />
                    <p className="text-sm text-muted">
                      Vyber soupisku ({split.minRoster}–{split.maxRoster} hráčů):
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {members.map((m) => (
                        <label key={m.id} className="flex cursor-pointer items-center gap-3 rounded-lg border border-line bg-panel-2/50 p-2 hover:border-accent/40">
                          <input type="checkbox" name="players" value={m.userId} defaultChecked={rosterIds.has(m.userId)} className="accent-[#c9ec4a]" />
                          <Avatar src={discordAvatar(m.user)} size={24} />
                          <span className="text-sm font-semibold">{userName(m.user)}</span>
                          {m.position && <span className="ml-auto text-xs text-muted">{POSITION_LABELS[m.position]}</span>}
                        </label>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <SubmitButton>{reg ? "Aktualizovat přihlášku" : "Přihlásit tým"}</SubmitButton>
                    </div>
                  </ActionForm>
                )}
                {isCaptain && reg && reg.status !== "APPROVED" && (
                  <ActionForm action={withdrawRegistration} className="mt-2" confirm="Opravdu odhlásit tým ze splitu?">
                    <input type="hidden" name="id" value={reg.id} />
                    <SubmitButton className="btn-ghost btn-sm">Odhlásit tým</SubmitButton>
                  </ActionForm>
                )}
              </div>
            );
          })}

          {/* Členové */}
          <div className="card card-pad">
            <h2 className="section-title mb-4 text-base">Soupiska týmu</h2>
            <div className="space-y-2">
              {members.map((m) => (
                <div key={m.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-panel-2/50 p-3">
                  <Avatar src={discordAvatar(m.user)} size={36} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/hraci/${m.userId}`} className="font-semibold hover:text-accent">
                      {userName(m.user)}
                    </Link>
                    <div className="text-xs text-muted">
                      {TEAM_ROLE_LABELS[m.role]}
                      {m.position ? ` · ${POSITION_LABELS[m.position]}` : ""}
                    </div>
                  </div>
                  {isCaptain && (
                    <>
                      <ActionForm action={updateMember} className="flex items-center gap-2" inlineMessage={false}>
                        <input type="hidden" name="memberId" value={m.id} />
                        <select name="position" defaultValue={m.position ?? ""} className="input w-auto py-1 text-xs">
                          <option value="">Pozice</option>
                          {POSITIONS.map((p) => (
                            <option key={p} value={p}>
                              {POSITION_LABELS[p]}
                            </option>
                          ))}
                        </select>
                        <select name="role" defaultValue={m.role} className="input w-auto py-1 text-xs" disabled={m.userId === user.id}>
                          <option value="PLAYER">Hráč</option>
                          <option value="SUBSTITUTE">Náhradník</option>
                          <option value="CAPTAIN">Kapitán</option>
                        </select>
                        <SubmitButton className="btn-secondary btn-sm" pendingText="…">Uložit</SubmitButton>
                      </ActionForm>
                      {m.userId !== user.id && (
                        <ActionForm action={kickMember} inlineMessage={false} confirm={`Odebrat ${userName(m.user)} z týmu?`}>
                          <input type="hidden" name="memberId" value={m.id} />
                          <SubmitButton className="btn-danger btn-sm" pendingText="…">Vyhodit</SubmitButton>
                        </ActionForm>
                      )}
                    </>
                  )}
                </div>
              ))}
            </div>
            {isCaptain && <p className="mt-3 text-xs text-muted">Nastavením role „Kapitán“ u jiného hráče mu předáš kapitánství.</p>}
          </div>

          {/* Pozvánky */}
          {isCaptain && (
            <div className="card card-pad">
              <h2 className="section-title mb-4 text-base">Pozvat hráče</h2>
              <form className="flex gap-2" method="get">
                <input name="q" defaultValue={q ?? ""} className="input" placeholder="Hledat podle Discord jména nebo přezdívky…" minLength={2} />
                <button className="btn-secondary">Hledat</button>
              </form>
              <p className="mt-2 text-xs text-muted">Hráč musí být alespoň jednou přihlášený na webu.</p>
              {q && (
                <div className="mt-4 space-y-2">
                  {searchResults.length === 0 && <p className="text-sm text-muted">Nikdo volný nenalezen.</p>}
                  {searchResults.map((u) => (
                    <div key={u.id} className="flex items-center gap-3 rounded-lg border border-line p-2">
                      <Avatar src={discordAvatar(u)} size={28} />
                      <div className="flex-1 text-sm">
                        <b>{userName(u)}</b> <span className="text-muted">@{u.username}</span>
                      </div>
                      <ActionForm action={invitePlayer}>
                        <input type="hidden" name="userId" value={u.id} />
                        <SubmitButton className="btn-primary btn-sm" pendingText="…">Pozvat</SubmitButton>
                      </ActionForm>
                    </div>
                  ))}
                </div>
              )}
              {sentInvites.length > 0 && (
                <div className="mt-5 border-t border-line pt-4">
                  <div className="label">Odeslané pozvánky</div>
                  <div className="space-y-2">
                    {sentInvites.map((inv) => (
                      <div key={inv.id} className="flex items-center gap-3 text-sm">
                        <Avatar src={discordAvatar(inv.user)} size={24} />
                        <span className="flex-1">{userName(inv.user)}</span>
                        <ActionForm action={cancelInvite} inlineMessage={false}>
                          <input type="hidden" name="id" value={inv.id} />
                          <SubmitButton className="btn-ghost btn-sm" pendingText="…">Zrušit</SubmitButton>
                        </ActionForm>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="card card-pad">
            <div className="mb-4 flex items-center gap-4">
              <TeamLogo team={team} size={72} />
              <div>
                <div className="text-xl font-bold">{team.name}</div>
                <div className="badge-accent mt-1">{team.tag}</div>
              </div>
            </div>
            {isCaptain ? (
              <ActionForm action={updateTeam} className="space-y-3">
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
                <div>
                  <label className="label">Popis</label>
                  <textarea name="description" className="input min-h-20" defaultValue={team.description ?? ""} />
                </div>
                <SubmitButton>Uložit tým</SubmitButton>
              </ActionForm>
            ) : (
              team.description && <p className="text-sm text-muted">{team.description}</p>
            )}
          </div>

          {regs.length > 0 && (
            <div className="card card-pad">
              <h2 className="section-title mb-3 text-base">Historie splitů</h2>
              <ul className="space-y-2 text-sm">
                {regs.map((r) => (
                  <li key={r.id} className="flex justify-between">
                    <span>{r.split.name}</span>
                    <span className="text-muted">{REG_STATUS_LABELS[r.status]}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="card card-pad space-y-3">
            <h2 className="section-title text-base">Nebezpečná zóna</h2>
            <ActionForm action={leaveTeam} confirm="Opravdu chceš opustit tým?">
              <SubmitButton className="btn-danger w-full">Opustit tým</SubmitButton>
            </ActionForm>
            {isCaptain && (
              <ActionForm action={disbandTeam} confirm="Opravdu rozpustit tým? Všichni členové budou odebráni. Statistiky z odehraných zápasů zůstanou zachovány.">
                <SubmitButton className="btn-danger w-full">Rozpustit tým</SubmitButton>
              </ActionForm>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
