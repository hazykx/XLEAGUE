/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { lolAccounts, splitRosterEntries, teamMembers, users } from "@/db/schema";
import { getChampionStats, getPlayerHistory, getPlayerStats, getPublicSplits } from "@/lib/queries";
import { getStaticData } from "@/lib/ddragon";
import { Flag, RankCrest, RankedBlock, SocialLinks } from "@/components/Rank";
import { profileIcon, rankLabel, rankScore, refreshStale, riotEnabled } from "@/lib/riot";
import { countryName } from "@/lib/profile";
import { Avatar, ChampIcon, Empty, TeamLogo } from "@/components/ui";
import { discordAvatar, fmtDate, fmtDuration, kda, pct, POSITION_LABELS, userName } from "@/lib/format";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await db.query.users.findFirst({ where: eq(users.id, id) });
  return { title: u ? userName(u) : "Hráč" };
}

export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await db.query.users.findFirst({ where: eq(users.id, id) });
  if (!user) notFound();
  const accIds = await db.select({ id: lolAccounts.id }).from(lolAccounts).where(eq(lolAccounts.userId, id));
  await refreshStale(accIds.map((a) => a.id));
  const [accounts, membership, career, champs, history, dd, splits, rosterSpots] = await Promise.all([
    db.select().from(lolAccounts).where(eq(lolAccounts.userId, id)).orderBy(asc(lolAccounts.createdAt)),
    db.query.teamMembers.findFirst({ where: eq(teamMembers.userId, id), with: { team: true } }),
    getPlayerStats(null, id),
    getChampionStats(null, { userId: id }),
    getPlayerHistory(id, 30),
    getStaticData(),
    getPublicSplits(),
    db.query.splitRosterEntries.findMany({
      where: eq(splitRosterEntries.userId, id),
      with: { registration: { with: { team: true, split: true } } },
    }),
  ]);
  const c = career[0];
  const perSplit = (
    await Promise.all(splits.map(async (s) => ({ split: s, stats: (await getPlayerStats(s.id, id))[0] })))
  ).filter((x) => x.stats);
  const minutes = c ? Math.max(1, c.minutes) : 1;
  const best = [...accounts].sort((a, b) => rankScore(b.soloTier, b.soloRank, b.soloLp) - rankScore(a.soloTier, a.soloRank, a.soloLp))[0];

  return (
    <>
      <div className="border-b border-line bg-gradient-to-b from-panel/70 to-transparent">
        <div className="container-page flex flex-col items-center gap-6 py-10 sm:flex-row">
          <Avatar src={discordAvatar(user)} size={104} />
          <div className="text-center sm:text-left">
            <h1 className="h-display text-4xl text-fg">{userName(user)}</h1>
            <div className="mono mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm text-muted sm:justify-start">
              {user.nationality && (
                <span className="inline-flex items-center gap-1.5 text-fg">
                  <Flag code={user.nationality} /> {countryName(user.nationality)}
                </span>
              )}
              {user.realName && <span className="text-fg">{user.realName}</span>}
              <span>@{user.username}</span>
              {user.mainRole && <span>{POSITION_LABELS[user.mainRole]}</span>}
            </div>
            <div className="mt-3 flex justify-center sm:justify-start">
              <SocialLinks twitch={user.twitch} kick={user.kick} />
            </div>
            {membership && (
              <Link href={`/tymy/${membership.teamId}`} className="mt-3 inline-flex items-center gap-2 hover:text-accent">
                <TeamLogo team={membership.team} size={28} />
                <span className="font-semibold">{membership.team.name}</span>
              </Link>
            )}
            {user.bio && <p className="mt-3 max-w-xl whitespace-pre-line text-sm text-muted">{user.bio}</p>}
          </div>
          {best?.soloTier && (
            <div className="flex items-center gap-3 rounded-2xl border border-line bg-panel/70 px-4 py-3 sm:ml-auto">
              <RankCrest tier={best.soloTier} size={48} />
              <div>
                <div className="mono text-[10px] uppercase tracking-[0.1em] text-muted">Solo/Duo</div>
                <div className="text-lg font-semibold">{rankLabel(best.soloTier, best.soloRank)}</div>
                <div className="mono text-xs text-muted">
                  {best.soloLp} LP · {(best.soloWins ?? 0) + (best.soloLosses ?? 0)} her ·{" "}
                  <span className="text-accent">{Math.round(((best.soloWins ?? 0) / Math.max(1, (best.soloWins ?? 0) + (best.soloLosses ?? 0))) * 100)} %</span>
                </div>
              </div>
            </div>
          )}
          {c && (
            <div className={`grid grid-cols-3 gap-6 text-center ${best?.soloTier ? "" : "sm:ml-auto"}`}>
              <Big label="Her" value={c.games} />
              <Big label="Winrate" value={pct(c.wins, c.games)} />
              <Big label="KDA" value={kda(c.kills, c.deaths, c.assists)} />
            </div>
          )}
        </div>
      </div>

      <div className="container-page grid gap-6 py-8 lg:grid-cols-[1fr_2fr] [&>*]:min-w-0">
        <div className="space-y-6">
          <div className="card card-pad">
            <h2 className="section-title mb-3 text-base">LoL účty</h2>
            {accounts.length === 0 ? (
              <p className="text-sm text-muted">Žádné přidané účty.</p>
            ) : (
              <div className="space-y-4">
                {accounts.map((a) => (
                  <div key={a.id} className="space-y-2">
                    <div className="flex items-center gap-2 text-sm">
                      {profileIcon(dd.version, a.profileIconId) && (
                        <img src={profileIcon(dd.version, a.profileIconId)!} alt="" className="h-7 w-7 rounded-lg" />
                      )}
                      <span className="font-semibold">{a.gameName}</span>
                      <span className="text-muted">#{a.tagLine}</span>
                      <span className="badge-muted">{a.server}</span>
                      {a.isMain && <span className="badge-accent">Hlavní</span>}
                      {a.summonerLevel && <span className="mono ml-auto text-xs text-muted">lvl {a.summonerLevel}</span>}
                    </div>
                    {riotEnabled() && a.rankUpdatedAt && !a.riotError && <RankedBlock acc={a} />}
                  </div>
                ))}
              </div>
            )}
          </div>

          {c && (
            <div className="card card-pad">
              <h2 className="section-title mb-3 text-base">Kariérní průměry</h2>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <Row l="K / D / A" v={`${(c.kills / c.games).toFixed(1)} / ${(c.deaths / c.games).toFixed(1)} / ${(c.assists / c.games).toFixed(1)}`} />
                <Row l="Kill participation" v={c.teamKills ? `${Math.round(((c.kills + c.assists) / c.teamKills) * 100)} %` : "–"} />
                <Row l="CS / min" v={(c.cs / minutes).toFixed(1)} />
                <Row l="Zlato / min" v={Math.round(c.gold / minutes)} />
                <Row l="Poškození / min" v={Math.round(c.damage / minutes)} />
                <Row l="Vize / min" v={(c.vision / minutes).toFixed(2)} />
                <Row l="Championů" v={c.champions} />
              </dl>
            </div>
          )}

          {champs.length > 0 && (
            <div className="card card-pad">
              <h2 className="section-title mb-3 text-base">Champion pool</h2>
              <div className="space-y-2">
                {champs.slice(0, 10).map((ch) => (
                  <div key={ch.champion} className="flex items-center gap-3 text-sm">
                    <ChampIcon v={dd.version} champ={ch.champion} size={30} name={dd.champions[ch.champion]} />
                    <span className="flex-1 font-semibold">{dd.champions[ch.champion] ?? ch.champion}</span>
                    <span className="text-muted">{ch.picks}×</span>
                    <span className={ch.wins / ch.picks >= 0.5 ? "text-accent" : "text-red-300"}>{pct(ch.wins, ch.picks)}</span>
                    <span className="w-12 text-right text-accent">{kda(ch.kills, ch.deaths, ch.assists)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {rosterSpots.length > 0 && (
            <div className="card card-pad">
              <h2 className="section-title mb-3 text-base">Účast ve splitech</h2>
              <ul className="space-y-2 text-sm">
                {rosterSpots.map((r) => (
                  <li key={r.id} className="flex items-center gap-2">
                    <TeamLogo team={r.registration.team} size={22} />
                    <span className="flex-1">{r.registration.split.name}</span>
                    <span className="text-muted">{r.registration.team.tag}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="space-y-6">
          {perSplit.length > 0 && (
            <div className="card overflow-x-auto">
              <div className="border-b border-line px-4 py-3">
                <h2 className="section-title text-base">Statistiky podle splitů</h2>
              </div>
              <table className="table">
                <thead>
                  <tr>
                    <th>Split</th>
                    <th className="text-center">Hry</th>
                    <th className="text-center">WR</th>
                    <th className="text-center">KDA</th>
                    <th className="text-center">K/D/A</th>
                    <th className="text-center">CS/m</th>
                    <th className="text-center">DMG/m</th>
                  </tr>
                </thead>
                <tbody>
                  {perSplit.map(({ split, stats: s }) => {
                    const m = Math.max(1, s.minutes);
                    return (
                      <tr key={split.id}>
                        <td>
                          <Link href={`/statistiky?split=${split.id}`} className="hover:text-accent">
                            {split.name}
                          </Link>
                        </td>
                        <td className="text-center">{s.games}</td>
                        <td className="text-center">{pct(s.wins, s.games)}</td>
                        <td className="text-center font-bold text-accent">{kda(s.kills, s.deaths, s.assists)}</td>
                        <td className="text-center text-muted">
                          {(s.kills / s.games).toFixed(1)}/{(s.deaths / s.games).toFixed(1)}/{(s.assists / s.games).toFixed(1)}
                        </td>
                        <td className="text-center">{(s.cs / m).toFixed(1)}</td>
                        <td className="text-center">{Math.round(s.damage / m)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div>
            <h2 className="section-title mb-3 text-base">Historie zápasů</h2>
            {history.length === 0 ? (
              <Empty>Hráč zatím neodehrál žádný ligový zápas s nahranými statistikami.</Empty>
            ) : (
              <div className="space-y-2">
                {history.map((h) => {
                  const m = h.game.match;
                  const opp = h.teamId === m.teamAId ? m.teamB : m.teamA;
                  const mins = Math.max(1, h.game.durationSec / 60);
                  return (
                    <Link
                      key={h.id}
                      href={`/zapasy/${m.id}?hra=${h.game.gameNumber}`}
                      className={`card flex flex-wrap items-center gap-4 border-l-4 p-3 hover:border-accent/50 ${h.win ? "border-l-accent/70" : "border-l-red-500/70"}`}
                    >
                      <div className="w-16 text-xs">
                        <div className={`font-bold ${h.win ? "text-accent" : "text-red-300"}`}>{h.win ? "VÝHRA" : "PROHRA"}</div>
                        <div className="text-muted">{fmtDuration(h.game.durationSec)}</div>
                      </div>
                      <ChampIcon v={dd.version} champ={h.champion} size={40} name={dd.champions[h.champion]} />
                      <div className="w-28">
                        <div className="font-semibold">
                          {h.kills} / <span className="text-red-300">{h.deaths}</span> / {h.assists}
                        </div>
                        <div className="text-xs text-muted">{kda(h.kills, h.deaths, h.assists)} KDA</div>
                      </div>
                      <div className="hidden w-24 text-xs text-muted sm:block">
                        <div>{h.cs} CS ({(h.cs / mins).toFixed(1)})</div>
                        <div>{Math.round(h.damage / mins)} DMG/m</div>
                      </div>
                      <div className="ml-auto flex items-center gap-2 text-right text-xs">
                        <div>
                          <div className="text-muted">vs</div>
                          <div className="font-semibold">{opp?.name ?? "?"}</div>
                        </div>
                        <TeamLogo team={opp} size={28} />
                      </div>
                      <div className="w-full text-[11px] text-muted sm:w-auto">
                        {m.split.name} · {fmtDate(h.game.createdAt)}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

function Big({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="h-display text-3xl font-bold text-accent">{value}</div>
      <div className="text-xs uppercase text-muted">{label}</div>
    </div>
  );
}
function Row({ l, v }: { l: string; v: React.ReactNode }) {
  return (
    <>
      <dt className="text-muted">{l}</dt>
      <dd className="text-right font-semibold">{v}</dd>
    </>
  );
}
