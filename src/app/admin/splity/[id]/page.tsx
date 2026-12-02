import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { groups, splitRegistrations, splits, teams } from "@/db/schema";
import { getMatches } from "@/lib/queries";
import {
  addTeamToGroup,
  adminRegisterTeam,
  createGroup,
  createMatch,
  deleteGroup,
  deleteSplit,
  generateRoundRobin,
  removeTeamFromGroup,
  setRegistrationStatus,
  syncRoster,
  updateSplit,
} from "@/actions/admin";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { SplitFields } from "@/components/SplitFields";
import { TeamLogo } from "@/components/ui";
import { fmtDateTime, MATCH_STATUS_LABELS, REG_STATUS_LABELS, userName } from "@/lib/format";

export default async function AdminSplitPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const split = await db.query.splits.findFirst({ where: eq(splits.id, id) });
  if (!split) notFound();
  const [regs, groupList, matchList, allTeams] = await Promise.all([
    db.query.splitRegistrations.findMany({
      where: eq(splitRegistrations.splitId, id),
      with: { team: true, roster: { with: { user: true } } },
      orderBy: [asc(splitRegistrations.createdAt)],
    }),
    db.query.groups.findMany({
      where: eq(groups.splitId, id),
      with: { teams: { with: { team: true } } },
      orderBy: [asc(groups.order), asc(groups.name)],
    }),
    getMatches(id),
    db.query.teams.findMany({ where: eq(teams.disbanded, false), orderBy: [asc(teams.name)] }),
  ]);
  const approved = regs.filter((r) => r.status === "APPROVED").map((r) => r.team);
  const inGroup = new Set(groupList.flatMap((g) => g.teams.map((t) => t.teamId)));
  const registeredIds = new Set(regs.map((r) => r.teamId));
  const teamOptions = approved.length ? approved : allTeams;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/admin/splity" className="link text-sm">← Splity</Link>
          <h1 className="h-display text-3xl font-bold uppercase text-gold-2">{split.name}</h1>
        </div>
        <div className="flex gap-2 text-sm">
          <Link href={`/tabulka?split=${id}`} className="btn-secondary btn-sm">Tabulka na webu</Link>
          <Link href={`/zapasy?split=${id}`} className="btn-secondary btn-sm">Zápasy na webu</Link>
        </div>
      </div>

      <details className="card card-pad" open={split.status === "DRAFT"}>
        <summary className="section-title cursor-pointer text-base">Nastavení splitu</summary>
        <ActionForm action={updateSplit} className="mt-4 space-y-4">
          <input type="hidden" name="id" value={id} />
          <SplitFields s={split} />
          <SubmitButton>Uložit split</SubmitButton>
        </ActionForm>
      </details>

      {/* REGISTRACE */}
      <div id="registrace" className="card card-pad">
        <h2 className="section-title mb-4 text-base">
          Přihlášené týmy ({approved.length} schváleno / {regs.length} celkem)
        </h2>
        <div className="space-y-2">
          {regs.map((r) => (
            <details key={r.id} className="rounded-lg border border-line bg-panel-2/40">
              <summary className="flex cursor-pointer flex-wrap items-center gap-3 p-3">
                <TeamLogo team={r.team} size={30} />
                <span className="flex-1 font-semibold">
                  {r.team.name} <span className="text-muted">[{r.team.tag}]</span>
                </span>
                <span className="text-xs text-muted">{r.roster.length} hráčů</span>
                <span className={r.status === "APPROVED" ? "badge-green" : r.status === "REJECTED" ? "badge-red" : "badge-gold"}>{REG_STATUS_LABELS[r.status]}</span>
              </summary>
              <div className="border-t border-line p-3">
                <p className="mb-3 text-sm text-muted">Soupiska: {r.roster.map((e) => userName(e.user)).join(", ") || "—"}</p>
                <div className="flex flex-wrap gap-2">
                  {r.status !== "APPROVED" && (
                    <ActionForm action={setRegistrationStatus} inlineMessage={false}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="status" value="APPROVED" />
                      <SubmitButton className="btn-primary btn-sm">Schválit</SubmitButton>
                    </ActionForm>
                  )}
                  {r.status !== "REJECTED" && (
                    <ActionForm action={setRegistrationStatus} inlineMessage={false}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="status" value="REJECTED" />
                      <SubmitButton className="btn-secondary btn-sm">Zamítnout</SubmitButton>
                    </ActionForm>
                  )}
                  <ActionForm action={syncRoster} inlineMessage={false}>
                    <input type="hidden" name="id" value={r.id} />
                    <SubmitButton className="btn-secondary btn-sm">Načíst soupisku z aktuálních členů</SubmitButton>
                  </ActionForm>
                  <ActionForm action={setRegistrationStatus} inlineMessage={false} confirm="Smazat registraci týmu?">
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="status" value="DELETE" />
                    <SubmitButton className="btn-danger btn-sm">Smazat</SubmitButton>
                  </ActionForm>
                </div>
              </div>
            </details>
          ))}
          {regs.length === 0 && <p className="text-sm text-muted">Zatím se nikdo nepřihlásil.</p>}
        </div>
        <ActionForm action={adminRegisterTeam} className="mt-4 flex flex-wrap items-end gap-2 border-t border-line pt-4">
          <input type="hidden" name="splitId" value={id} />
          <div className="min-w-52 flex-1">
            <label className="label">Ručně přidat tým (rovnou schválený)</label>
            <select name="teamId" className="input">
              <option value="">— vyber tým —</option>
              {allTeams
                .filter((t) => !registeredIds.has(t.id))
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} [{t.tag}]
                  </option>
                ))}
            </select>
          </div>
          <SubmitButton className="btn-secondary">Přidat</SubmitButton>
        </ActionForm>
      </div>

      {/* SKUPINY */}
      <div className="card card-pad">
        <h2 className="section-title mb-4 text-base">Skupiny</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {groupList.map((g) => (
            <div key={g.id} className="rounded-lg border border-line bg-panel-2/40 p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-bold text-gold-2">Skupina {g.name}</h3>
                <ActionForm action={deleteGroup} inlineMessage={false} confirm={`Smazat skupinu ${g.name}? Zápasy zůstanou, ale ztratí přiřazení ke skupině.`}>
                  <input type="hidden" name="id" value={g.id} />
                  <SubmitButton className="btn-ghost btn-sm">Smazat</SubmitButton>
                </ActionForm>
              </div>
              <div className="space-y-1">
                {g.teams.map((gt) => (
                  <div key={gt.id} className="flex items-center gap-2 text-sm">
                    <TeamLogo team={gt.team} size={22} />
                    <span className="flex-1">{gt.team.name}</span>
                    <ActionForm action={removeTeamFromGroup} inlineMessage={false}>
                      <input type="hidden" name="id" value={gt.id} />
                      <SubmitButton className="btn-ghost btn-sm" pendingText="…">✕</SubmitButton>
                    </ActionForm>
                  </div>
                ))}
              </div>
              <ActionForm action={addTeamToGroup} className="mt-3 flex gap-2" inlineMessage={false}>
                <input type="hidden" name="groupId" value={g.id} />
                <select name="teamId" className="input py-1 text-sm">
                  <option value="">+ přidat tým</option>
                  {teamOptions
                    .filter((t) => !inGroup.has(t.id))
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                </select>
                <SubmitButton className="btn-secondary btn-sm">Přidat</SubmitButton>
              </ActionForm>
              <details className="mt-3 border-t border-line pt-3">
                <summary className="cursor-pointer text-sm font-semibold text-teal">Vygenerovat rozpis (každý s každým)</summary>
                <ActionForm action={generateRoundRobin} className="mt-3 grid grid-cols-2 gap-2">
                  <input type="hidden" name="groupId" value={g.id} />
                  <div>
                    <label className="label">Formát</label>
                    <select name="bestOf" className="input py-1 text-sm">
                      <option value="1">BO1</option>
                      <option value="2">BO2</option>
                      <option value="3">BO3</option>
                      <option value="5">BO5</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Kola</label>
                    <select name="double" className="input py-1 text-sm">
                      <option value="0">Jednokolově</option>
                      <option value="1">Dvoukolově</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">1. kolo</label>
                    <input name="start" type="datetime-local" className="input py-1 text-sm" />
                  </div>
                  <div>
                    <label className="label">Rozestup (dní)</label>
                    <input name="intervalDays" type="number" defaultValue={7} className="input py-1 text-sm" />
                  </div>
                  <div className="col-span-2">
                    <SubmitButton className="btn-primary btn-sm">Vygenerovat zápasy</SubmitButton>
                  </div>
                </ActionForm>
              </details>
            </div>
          ))}
        </div>
        <ActionForm action={createGroup} className="mt-4 flex flex-wrap items-end gap-2 border-t border-line pt-4" resetOnSuccess>
          <input type="hidden" name="splitId" value={id} />
          <div>
            <label className="label">Název nové skupiny</label>
            <input name="name" className="input" placeholder="A" required />
          </div>
          <div className="w-24">
            <label className="label">Pořadí</label>
            <input name="order" type="number" defaultValue={groupList.length} className="input" />
          </div>
          <SubmitButton className="btn-secondary">Vytvořit skupinu</SubmitButton>
        </ActionForm>
      </div>

      {/* ZÁPASY */}
      <div className="card card-pad">
        <h2 className="section-title mb-4 text-base">Zápasy ({matchList.length})</h2>
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Fáze</th>
                <th>Termín</th>
                <th>Zápas</th>
                <th className="text-center">Skóre</th>
                <th>Stav</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {matchList.map((m) => (
                <tr key={m.id}>
                  <td className="text-xs text-muted">
                    {m.stage}
                    {m.group ? ` · ${m.group.name}` : ""}
                    {m.round ? ` · K${m.round}` : ""}
                  </td>
                  <td className="text-xs">{fmtDateTime(m.scheduledAt)}</td>
                  <td className="font-semibold">
                    {m.teamA?.tag ?? "TBD"} vs {m.teamB?.tag ?? "TBD"} <span className="text-xs text-muted">BO{m.bestOf}</span>
                  </td>
                  <td className="text-center">
                    {m.status === "COMPLETED" || m.status === "LIVE" ? `${m.scoreA}:${m.scoreB}` : "–"}
                  </td>
                  <td>
                    <span className={m.status === "COMPLETED" ? "badge-green" : m.status === "LIVE" ? "badge-red" : "badge-muted"}>{MATCH_STATUS_LABELS[m.status]}</span>
                  </td>
                  <td className="text-right">
                    <Link href={`/admin/zapasy/${m.id}`} className="btn-secondary btn-sm">
                      Upravit / výsledek
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <details className="mt-4 border-t border-line pt-4">
          <summary className="cursor-pointer font-semibold text-teal">+ Přidat zápas ručně (např. playoff)</summary>
          <ActionForm action={createMatch} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input type="hidden" name="splitId" value={id} />
            <div>
              <label className="label">Tým A</label>
              <select name="teamAId" className="input">
                <option value="">TBD</option>
                {teamOptions.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Tým B</label>
              <select name="teamBId" className="input">
                <option value="">TBD</option>
                {teamOptions.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Fáze</label>
              <input name="stage" className="input" defaultValue="Playoff" list="stages" />
              <datalist id="stages">
                <option value="Základní část" />
                <option value="Playoff" />
                <option value="Čtvrtfinále" />
                <option value="Semifinále" />
                <option value="Finále" />
              </datalist>
            </div>
            <div>
              <label className="label">Skupina</label>
              <select name="groupId" className="input">
                <option value="">— žádná —</option>
                {groupList.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Kolo</label>
              <input name="round" type="number" className="input" />
            </div>
            <div>
              <label className="label">Formát</label>
              <select name="bestOf" className="input" defaultValue="3">
                <option value="1">BO1</option>
                <option value="2">BO2</option>
                <option value="3">BO3</option>
                <option value="5">BO5</option>
              </select>
            </div>
            <div>
              <label className="label">Termín</label>
              <input name="scheduledAt" type="datetime-local" className="input" />
            </div>
            <div className="flex items-end">
              <SubmitButton>Vytvořit zápas</SubmitButton>
            </div>
          </ActionForm>
        </details>
      </div>

      <details className="card card-pad border-red-500/30">
        <summary className="cursor-pointer font-semibold text-red-300">Smazat split</summary>
        <p className="mt-2 text-sm text-muted">
          Smaže split včetně všech zápasů, her a statistik. Pro archivaci místo toho nastav stav „Ukončen“.
        </p>
        <ActionForm action={deleteSplit} className="mt-3 flex gap-2">
          <input type="hidden" name="id" value={id} />
          <input name="confirm" className="input max-w-48" placeholder="Napiš SMAZAT" />
          <SubmitButton className="btn-danger">Smazat natrvalo</SubmitButton>
        </ActionForm>
      </details>
    </>
  );
}
