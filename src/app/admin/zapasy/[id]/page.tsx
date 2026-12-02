import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { games, groups, matches, splitRegistrations, teamMembers, teams, users } from "@/db/schema";
import {
  deleteGame,
  deleteMatch,
  linkPlayerStat,
  resetMatchResult,
  setMatchResult,
  swapGameSides,
  updateMatch,
  uploadRofl,
} from "@/actions/admin";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { TeamLogo } from "@/components/ui";
import { fmtDuration, MATCH_STATUS_LABELS, toLocalInput, userName } from "@/lib/format";

export default async function AdminMatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = await db.query.matches.findFirst({
    where: eq(matches.id, id),
    with: {
      teamA: true,
      teamB: true,
      split: true,
      games: { orderBy: [asc(games.gameNumber)], with: { blueTeam: true, redTeam: true, players: { with: { user: true } } } },
    },
  });
  if (!m) notFound();
  const [groupList, regs, allTeams] = await Promise.all([
    db.select().from(groups).where(eq(groups.splitId, m.splitId)).orderBy(asc(groups.order)),
    db.query.splitRegistrations.findMany({ where: eq(splitRegistrations.splitId, m.splitId), with: { team: true } }),
    db.query.teams.findMany({ orderBy: [asc(teams.name)] }),
  ]);
  const teamOptions = regs.length ? regs.map((r) => r.team) : allTeams;
  for (const t of [m.teamA, m.teamB]) if (t && !teamOptions.find((o) => o.id === t.id)) teamOptions.push(t);

  // kandidáti pro ruční přiřazení hráčů: členové / soupisky obou týmů + všichni uživatelé
  const teamIds = [m.teamAId, m.teamBId].filter(Boolean) as string[];
  const members = teamIds.length
    ? await db.query.teamMembers.findMany({ where: inArray(teamMembers.teamId, teamIds), with: { user: true } })
    : [];
  const rosterRegs = teamIds.length
    ? await db.query.splitRegistrations.findMany({
        where: and(eq(splitRegistrations.splitId, m.splitId), inArray(splitRegistrations.teamId, teamIds)),
        with: { roster: { with: { user: true } } },
      })
    : [];
  const candMap = new Map<string, typeof users.$inferSelect>();
  for (const mm of members) candMap.set(mm.userId, mm.user);
  for (const r of rosterRegs) for (const e of r.roster) candMap.set(e.userId, e.user);
  const allUsers = await db.select().from(users).orderBy(asc(users.username));
  const candidates = [...candMap.values()];
  const nextGame = (m.games.at(-1)?.gameNumber ?? 0) + 1;

  return (
    <>
      <div>
        <Link href={`/admin/splity/${m.splitId}`} className="link text-sm">
          ← {m.split.name}
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-4">
          <TeamLogo team={m.teamA} size={44} />
          <h1 className="h-display text-2xl font-bold uppercase text-gold-2">
            {m.teamA?.name ?? "TBD"} <span className="text-muted">vs</span> {m.teamB?.name ?? "TBD"}
          </h1>
          <TeamLogo team={m.teamB} size={44} />
          <span className="badge-gold">
            {m.scoreA}:{m.scoreB} · {MATCH_STATUS_LABELS[m.status]}
          </span>
          <Link href={`/zapasy/${m.id}`} className="btn-secondary btn-sm">
            Zobrazit na webu
          </Link>
        </div>
      </div>

      {/* ROFL */}
      <div className="card card-pad border-teal/40">
        <h2 className="section-title mb-1 text-base">Nahrát hru z replaye (.rofl)</h2>
        <p className="mb-4 text-sm text-muted">
          Ze souboru se načtou statistiky všech hráčů a výsledek hry. Skóre série se přepočítá automaticky. Hráči se
          spárují podle Riot ID uloženého v profilech. Replay najdeš v klientu LoL v <i>Profil → Historie zápasů → stáhnout</i>, soubor je v
          <code className="mx-1 rounded bg-panel-2 px-1">Documents/League of Legends/Replays</code>.
        </p>
        <ActionForm action={uploadRofl} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" resetOnSuccess>
          <input type="hidden" name="matchId" value={m.id} />
          <div className="sm:col-span-2">
            <label className="label">Soubor .rofl</label>
            <input name="rofl" type="file" accept=".rofl" className="input" required />
          </div>
          <div>
            <label className="label">Číslo hry</label>
            <input name="gameNumber" type="number" min={1} defaultValue={nextGame} className="input" />
          </div>
          <div>
            <label className="label">Modrá strana</label>
            <select name="blueTeam" className="input">
              <option value="auto">Automaticky (podle hráčů)</option>
              <option value="A">{m.teamA?.name ?? "Tým A"}</option>
              <option value="B">{m.teamB?.name ?? "Tým B"}</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" name="keepFile" value="1" className="accent-[#c8aa6e]" /> Uložit replay ke stažení na webu
          </label>
          <div className="sm:col-span-2 sm:text-right">
            <SubmitButton pendingText="Načítám replay…">Nahrát a zpracovat</SubmitButton>
          </div>
        </ActionForm>
      </div>

      {/* HRY */}
      {m.games.map((g) => {
        const unmatched = g.players.filter((p) => !p.userId).length;
        return (
          <div key={g.id} className="card card-pad">
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <h3 className="font-bold text-gold-2">Hra {g.gameNumber}</h3>
              <span className="text-sm text-muted">
                {fmtDuration(g.durationSec)} · patch {g.patch ?? "?"} · {g.roflFileName}
              </span>
              <span className="badge-blue badge border-blue-side/40 bg-blue-side/10 text-blue-300">Modří: {g.blueTeam?.tag}</span>
              <span className="badge border-red-side/40 bg-red-side/10 text-red-300">Červení: {g.redTeam?.tag}</span>
              <span className="badge-green">Vítěz: {g.winningSide === "BLUE" ? g.blueTeam?.tag : g.redTeam?.tag}</span>
              {unmatched > 0 && <span className="badge-gold">{unmatched} nespárovaných hráčů</span>}
              <div className="ml-auto flex gap-2">
                <ActionForm action={swapGameSides} inlineMessage={false} confirm="Prohodit, který tým hrál na modré a červené straně?">
                  <input type="hidden" name="id" value={g.id} />
                  <SubmitButton className="btn-secondary btn-sm">Prohodit strany</SubmitButton>
                </ActionForm>
                <ActionForm action={deleteGame} inlineMessage={false} confirm={`Smazat hru ${g.gameNumber} včetně statistik?`}>
                  <input type="hidden" name="id" value={g.id} />
                  <SubmitButton className="btn-danger btn-sm">Smazat</SubmitButton>
                </ActionForm>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Strana</th>
                    <th>Riot ID</th>
                    <th>Champion</th>
                    <th>KDA</th>
                    <th>Přiřazený hráč</th>
                  </tr>
                </thead>
                <tbody>
                  {g.players.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <span className={p.side === "BLUE" ? "text-blue-300" : "text-red-300"}>{p.side === "BLUE" ? "Modrá" : "Červená"}</span>
                      </td>
                      <td>
                        {p.riotName}
                        <span className="text-muted">#{p.riotTag}</span>
                      </td>
                      <td>{p.champion}</td>
                      <td>
                        {p.kills}/{p.deaths}/{p.assists}
                      </td>
                      <td>
                        <ActionForm action={linkPlayerStat} className="flex items-center gap-2" inlineMessage={false}>
                          <input type="hidden" name="statId" value={p.id} />
                          <select name="userId" defaultValue={p.userId ?? ""} className={`input py-1 text-xs ${p.userId ? "" : "border-gold/60"}`}>
                            <option value="">— nespárováno —</option>
                            <optgroup label="Hráči týmů">
                              {candidates.map((u) => (
                                <option key={u.id} value={u.id}>
                                  {userName(u)}
                                </option>
                              ))}
                            </optgroup>
                            <optgroup label="Všichni hráči">
                              {allUsers
                                .filter((u) => !candMap.has(u.id))
                                .map((u) => (
                                  <option key={u.id} value={u.id}>
                                    {userName(u)}
                                  </option>
                                ))}
                            </optgroup>
                          </select>
                          <label className="flex items-center gap-1 whitespace-nowrap text-[11px] text-muted" title="Přidá Riot ID do profilu hráče, příště se spáruje automaticky">
                            <input type="checkbox" name="remember" value="1" defaultChecked={!p.userId} /> uložit účet
                          </label>
                          <SubmitButton className="btn-secondary btn-sm" pendingText="…">OK</SubmitButton>
                        </ActionForm>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}

      {/* RUČNÍ VÝSLEDEK */}
      <div className="card card-pad">
        <h2 className="section-title mb-1 text-base">Ruční výsledek</h2>
        <p className="mb-4 text-sm text-muted">Pro zápasy bez replaye nebo kontumace. Nahráním dalšího replaye se skóre znovu přepočítá podle her.</p>
        <div className="flex flex-wrap items-end gap-3">
          <ActionForm action={setMatchResult} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="id" value={m.id} />
            <div className="w-24">
              <label className="label">{m.teamA?.tag ?? "A"}</label>
              <input name="scoreA" type="number" min={0} defaultValue={m.scoreA} className="input" />
            </div>
            <div className="w-24">
              <label className="label">{m.teamB?.tag ?? "B"}</label>
              <input name="scoreB" type="number" min={0} defaultValue={m.scoreB} className="input" />
            </div>
            <label className="flex items-center gap-2 pb-2 text-sm">
              <input type="checkbox" name="forfeit" value="1" defaultChecked={m.forfeit} className="accent-[#c8aa6e]" /> Kontumace
            </label>
            <SubmitButton>Uložit výsledek</SubmitButton>
          </ActionForm>
          <ActionForm action={resetMatchResult} confirm="Vynulovat výsledek a vrátit zápas do stavu Naplánováno?">
            <input type="hidden" name="id" value={m.id} />
            <SubmitButton className="btn-ghost">Vynulovat</SubmitButton>
          </ActionForm>
        </div>
      </div>

      {/* ÚPRAVA */}
      <div className="card card-pad">
        <h2 className="section-title mb-4 text-base">Detaily zápasu</h2>
        <ActionForm action={updateMatch} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input type="hidden" name="id" value={m.id} />
          <div>
            <label className="label">Tým A</label>
            <select name="teamAId" className="input" defaultValue={m.teamAId ?? ""}>
              <option value="">TBD</option>
              {teamOptions.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Tým B</label>
            <select name="teamBId" className="input" defaultValue={m.teamBId ?? ""}>
              <option value="">TBD</option>
              {teamOptions.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Termín</label>
            <input name="scheduledAt" type="datetime-local" className="input" defaultValue={toLocalInput(m.scheduledAt)} />
          </div>
          <div>
            <label className="label">Stav</label>
            <select name="status" className="input" defaultValue={m.status}>
              {Object.entries(MATCH_STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Fáze</label>
            <input name="stage" className="input" defaultValue={m.stage} />
          </div>
          <div>
            <label className="label">Skupina</label>
            <select name="groupId" className="input" defaultValue={m.groupId ?? ""}>
              <option value="">— žádná —</option>
              {groupList.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Kolo</label>
            <input name="round" type="number" className="input" defaultValue={m.round ?? ""} />
          </div>
          <div>
            <label className="label">Formát</label>
            <select name="bestOf" className="input" defaultValue={String(m.bestOf)}>
              <option value="1">BO1</option>
              <option value="2">BO2</option>
              <option value="3">BO3</option>
              <option value="5">BO5</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label">Odkaz na záznam (Twitch/YouTube)</label>
            <input name="vodUrl" className="input" defaultValue={m.vodUrl ?? ""} />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Poznámka</label>
            <input name="note" className="input" defaultValue={m.note ?? ""} />
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <SubmitButton>Uložit zápas</SubmitButton>
          </div>
        </ActionForm>
      </div>

      <ActionForm action={deleteMatch} confirm="Opravdu smazat celý zápas včetně her a statistik?">
        <input type="hidden" name="id" value={m.id} />
        <input type="hidden" name="splitId" value={m.splitId} />
        <SubmitButton className="btn-danger">Smazat zápas</SubmitButton>
      </ActionForm>
    </>
  );
}
