import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { lolAccounts, teamMembers } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { addLolAccount, refreshMyRanks, removeLolAccount, setMainLolAccount, updateProfile } from "@/actions/user";
import { COUNTRIES } from "@/lib/profile";
import { refreshStale, riotEnabled } from "@/lib/riot";
import { Flag, RankedBlock } from "@/components/Rank";
import { fmtDateTime } from "@/lib/format";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Avatar, PageHeader, TeamLogo } from "@/components/ui";
import { discordAvatar, POSITION_LABELS, POSITIONS, userName } from "@/lib/format";

export const metadata = { title: "Můj profil" };
const SERVERS = ["EUNE", "EUW", "NA", "KR", "TR", "RU", "BR", "LAN", "LAS", "OCE", "JP"];

export default async function ProfilePage() {
  const user = await requireUser();
  const initial = await db.select({ id: lolAccounts.id }).from(lolAccounts).where(eq(lolAccounts.userId, user.id));
  await refreshStale(initial.map((a) => a.id));
  const [accounts, membership] = await Promise.all([
    db.select().from(lolAccounts).where(eq(lolAccounts.userId, user.id)).orderBy(asc(lolAccounts.createdAt)),
    db.query.teamMembers.findFirst({ where: eq(teamMembers.userId, user.id), with: { team: true } }),
  ]);

  return (
    <>
      <PageHeader title="Můj profil" subtitle="Uprav svůj profil a spravuj League of Legends účty.">
        <Link href={`/hraci/${user.id}`} className="btn-secondary">
          Zobrazit veřejný profil
        </Link>
      </PageHeader>
      <div className="container-page grid gap-6 py-8 lg:grid-cols-[1fr_1.3fr] [&>*]:min-w-0">
        <div className="space-y-6">
          <div className="card card-pad">
            <div className="flex items-center gap-4">
              <Avatar src={discordAvatar(user)} size={64} />
              <div>
                <div className="text-xl font-bold">{userName(user)}</div>
                <div className="text-sm text-muted">Discord: @{user.username}</div>
                {(user.realName || user.nationality) && (
                  <div className="mt-1 flex items-center gap-2 text-sm">
                    <Flag code={user.nationality} />
                    {user.realName}
                  </div>
                )}
                {user.role === "ADMIN" && <span className="badge-accent mt-1">Admin</span>}
              </div>
            </div>
            <div className="mt-5 border-t border-line pt-5">
              <div className="label">Tým</div>
              {membership ? (
                <Link href={`/tymy/${membership.teamId}`} className="flex items-center gap-3 hover:text-accent">
                  <TeamLogo team={membership.team} size={36} />
                  <span className="font-semibold">{membership.team.name}</span>
                </Link>
              ) : (
                <Link href="/muj-tym" className="link text-sm">
                  Nejsi v žádném týmu – založ tým nebo přijmi pozvánku →
                </Link>
              )}
            </div>
          </div>

          <div className="card card-pad">
            <h2 className="section-title mb-4 text-base">Údaje profilu</h2>
            <ActionForm action={updateProfile} className="space-y-4">
              <div>
                <label className="label">Přezdívka na webu</label>
                <input name="displayName" className="input" defaultValue={user.displayName ?? ""} maxLength={40} placeholder={user.username} />
              </div>
              <div>
                <label className="label">Jméno (nepovinné, zobrazí se na profilu)</label>
                <input name="realName" className="input" defaultValue={user.realName ?? ""} maxLength={60} placeholder="Jan Novák" />
              </div>
              <div>
                <label className="label">Národnost (nepovinné)</label>
                <select name="nationality" className="input" defaultValue={user.nationality ?? ""}>
                  <option value="">— neuvádět —</option>
                  {COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label">Twitch</label>
                  <input name="twitch" className="input" defaultValue={user.twitch ?? ""} placeholder="jméno nebo odkaz" />
                </div>
                <div>
                  <label className="label">Kick</label>
                  <input name="kick" className="input" defaultValue={user.kick ?? ""} placeholder="jméno nebo odkaz" />
                </div>
              </div>
              <div>
                <label className="label">Hlavní pozice</label>
                <select name="mainRole" className="input" defaultValue={user.mainRole ?? ""}>
                  <option value="">—</option>
                  {POSITIONS.map((p) => (
                    <option key={p} value={p}>
                      {POSITION_LABELS[p]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">O mně</label>
                <textarea name="bio" className="input min-h-24" defaultValue={user.bio ?? ""} maxLength={500} />
              </div>
              <SubmitButton>Uložit profil</SubmitButton>
            </ActionForm>
          </div>
        </div>

        <div className="card card-pad">
          <h2 className="section-title mb-1 text-base">League of Legends účty</h2>
          <p className="mb-5 text-sm text-muted">
            Přidej všechny účty, na kterých hraješ ligové zápasy. Podle Riot ID se po nahrání replaye automaticky přiřadí tvoje statistiky.
          </p>
          <div className="space-y-2">
            {accounts.length === 0 && <p className="rounded-lg border border-dashed border-line p-4 text-center text-sm text-muted">Zatím nemáš žádný účet.</p>}
            {accounts.map((a) => (
              <div key={a.id} className="space-y-3 rounded-xl border border-line bg-panel-2/50 p-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1">
                  <span className="font-semibold">{a.gameName}</span>
                  <span className="text-muted">#{a.tagLine}</span>
                  <span className="badge-muted ml-2">{a.server}</span>
                  {a.isMain && <span className="badge-accent ml-2">Hlavní</span>}
                </div>
                {!a.isMain && (
                  <ActionForm action={setMainLolAccount} inlineMessage={false}>
                    <input type="hidden" name="id" value={a.id} />
                    <SubmitButton className="btn-ghost btn-sm" pendingText="…">Nastavit jako hlavní</SubmitButton>
                  </ActionForm>
                )}
                <ActionForm action={removeLolAccount} inlineMessage={false} confirm="Opravdu odebrat tento účet?">
                  <input type="hidden" name="id" value={a.id} />
                  <SubmitButton className="btn-danger btn-sm" pendingText="…">Odebrat</SubmitButton>
                </ActionForm>
              </div>
              {riotEnabled() && (a.riotError ? (
                <p className="text-xs text-red-300">{a.riotError}</p>
              ) : a.rankUpdatedAt ? (
                <>
                  <RankedBlock acc={a} />
                  <p className="mono text-[11px] text-muted">Level {a.summonerLevel} · aktualizováno {fmtDateTime(a.rankUpdatedAt)}</p>
                </>
              ) : null)}
              </div>
            ))}
          </div>
          {riotEnabled() && accounts.length > 0 && (
            <ActionForm action={refreshMyRanks} className="mt-3">
              <SubmitButton className="btn-secondary btn-sm" pendingText="Načítám z Riot API…">↻ Aktualizovat rank</SubmitButton>
            </ActionForm>
          )}
          <ActionForm action={addLolAccount} className="mt-5 flex flex-wrap items-end gap-3 border-t border-line pt-5" resetOnSuccess>
            <div className="min-w-48 flex-1">
              <label className="label">Riot ID</label>
              <input name="riotId" className="input" placeholder="Jméno#EUNE" required />
            </div>
            <div>
              <label className="label">Server</label>
              <select name="server" className="input">
                {SERVERS.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            <SubmitButton>Přidat účet</SubmitButton>
          </ActionForm>
        </div>
      </div>
    </>
  );
}
