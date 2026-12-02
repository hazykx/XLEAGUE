import {
  pgTable,
  pgEnum,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const roleEnum = pgEnum("role", ["USER", "ADMIN"]);
export const positionEnum = pgEnum("position", ["TOP", "JUNGLE", "MID", "ADC", "SUPPORT", "FILL"]);
export const teamRoleEnum = pgEnum("team_role", ["CAPTAIN", "PLAYER", "SUBSTITUTE"]);
export const inviteStatusEnum = pgEnum("invite_status", ["PENDING", "ACCEPTED", "DECLINED", "CANCELLED"]);
export const splitStatusEnum = pgEnum("split_status", ["DRAFT", "REGISTRATION", "ONGOING", "FINISHED"]);
export const registrationStatusEnum = pgEnum("registration_status", ["PENDING", "APPROVED", "REJECTED"]);
export const matchStatusEnum = pgEnum("match_status", ["SCHEDULED", "LIVE", "COMPLETED", "CANCELLED"]);

export type Position = (typeof positionEnum.enumValues)[number];
export type TeamRole = (typeof teamRoleEnum.enumValues)[number];
export type SplitStatus = (typeof splitStatusEnum.enumValues)[number];
export type MatchStatus = (typeof matchStatusEnum.enumValues)[number];

export const users = pgTable("users", {
  id: id(),
  discordId: text("discord_id").notNull().unique(),
  username: text("username").notNull(),
  displayName: text("display_name"),
  avatar: text("avatar"),
  role: roleEnum("role").notNull().default("USER"),
  bio: text("bio"),
  mainRole: positionEnum("main_role"),
  realName: text("real_name"),
  nationality: text("nationality"),
  twitch: text("twitch"),
  kick: text("kick"),
  createdAt: createdAt(),
});

export const lolAccounts = pgTable("lol_accounts", {
  id: id(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  gameName: text("game_name").notNull(),
  tagLine: text("tag_line").notNull(),
  /** normalizované "gamename#tag" pro párování s .rofl */
  riotIdKey: text("riot_id_key").notNull().unique(),
  server: text("server").notNull().default("EUNE"),
  isMain: boolean("is_main").notNull().default(false),
  // data z Riot API (cache)
  puuid: text("puuid"),
  summonerLevel: integer("summoner_level"),
  profileIconId: integer("profile_icon_id"),
  soloTier: text("solo_tier"),
  soloRank: text("solo_rank"),
  soloLp: integer("solo_lp"),
  soloWins: integer("solo_wins"),
  soloLosses: integer("solo_losses"),
  flexTier: text("flex_tier"),
  flexRank: text("flex_rank"),
  flexLp: integer("flex_lp"),
  flexWins: integer("flex_wins"),
  flexLosses: integer("flex_losses"),
  riotError: text("riot_error"),
  rankUpdatedAt: timestamp("rank_updated_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const teams = pgTable("teams", {
  id: id(),
  name: text("name").notNull().unique(),
  tag: text("tag").notNull().unique(),
  logoUrl: text("logo_url"),
  description: text("description"),
  disbanded: boolean("disbanded").notNull().default(false),
  createdAt: createdAt(),
});

export const teamMembers = pgTable(
  "team_members",
  {
    id: id(),
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: teamRoleEnum("role").notNull().default("PLAYER"),
    position: positionEnum("position"),
    joinedAt: createdAt(),
  },
  (t) => [uniqueIndex("team_member_unique").on(t.teamId, t.userId), uniqueIndex("one_team_per_user").on(t.userId)],
);

export const teamInvites = pgTable("team_invites", {
  id: id(),
  teamId: text("team_id")
    .notNull()
    .references(() => teams.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  invitedById: text("invited_by_id").references(() => users.id, { onDelete: "set null" }),
  status: inviteStatusEnum("status").notNull().default("PENDING"),
  createdAt: createdAt(),
});

export const splits = pgTable(
  "splits",
  {
    id: id(),
    name: text("name").notNull(),
    year: integer("year").notNull(),
    number: integer("number").notNull(),
    status: splitStatusEnum("status").notNull().default("DRAFT"),
    description: text("description"),
    startDate: timestamp("start_date", { withTimezone: true }),
    endDate: timestamp("end_date", { withTimezone: true }),
    registrationDeadline: timestamp("registration_deadline", { withTimezone: true }),
    pointsWin: integer("points_win").notNull().default(3),
    pointsLoss: integer("points_loss").notNull().default(0),
    minRoster: integer("min_roster").notNull().default(5),
    maxRoster: integer("max_roster").notNull().default(8),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("split_year_number").on(t.year, t.number)],
);

export const splitRegistrations = pgTable(
  "split_registrations",
  {
    id: id(),
    splitId: text("split_id")
      .notNull()
      .references(() => splits.id, { onDelete: "cascade" }),
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    status: registrationStatusEnum("status").notNull().default("PENDING"),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("registration_unique").on(t.splitId, t.teamId)],
);

export const splitRosterEntries = pgTable(
  "split_roster_entries",
  {
    id: id(),
    registrationId: text("registration_id")
      .notNull()
      .references(() => splitRegistrations.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: teamRoleEnum("role").notNull().default("PLAYER"),
    position: positionEnum("position"),
  },
  (t) => [uniqueIndex("roster_unique").on(t.registrationId, t.userId)],
);

export const groups = pgTable("groups", {
  id: id(),
  splitId: text("split_id")
    .notNull()
    .references(() => splits.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  order: integer("order").notNull().default(0),
});

export const groupTeams = pgTable(
  "group_teams",
  {
    id: id(),
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
  },
  (t) => [uniqueIndex("group_team_unique").on(t.groupId, t.teamId)],
);

export const matches = pgTable(
  "matches",
  {
    id: id(),
    splitId: text("split_id")
      .notNull()
      .references(() => splits.id, { onDelete: "cascade" }),
    groupId: text("group_id").references(() => groups.id, { onDelete: "set null" }),
    stage: text("stage").notNull().default("Základní část"),
    round: integer("round"),
    teamAId: text("team_a_id").references(() => teams.id, { onDelete: "set null" }),
    teamBId: text("team_b_id").references(() => teams.id, { onDelete: "set null" }),
    bestOf: integer("best_of").notNull().default(1),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
    status: matchStatusEnum("status").notNull().default("SCHEDULED"),
    scoreA: integer("score_a").notNull().default(0),
    scoreB: integer("score_b").notNull().default(0),
    winnerId: text("winner_id").references(() => teams.id, { onDelete: "set null" }),
    forfeit: boolean("forfeit").notNull().default(false),
    vodUrl: text("vod_url"),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [index("match_split_idx").on(t.splitId)],
);

export const games = pgTable(
  "games",
  {
    id: id(),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    gameNumber: integer("game_number").notNull(),
    blueTeamId: text("blue_team_id").references(() => teams.id, { onDelete: "set null" }),
    redTeamId: text("red_team_id").references(() => teams.id, { onDelete: "set null" }),
    winnerTeamId: text("winner_team_id").references(() => teams.id, { onDelete: "set null" }),
    winningSide: text("winning_side"),
    durationSec: integer("duration_sec").notNull().default(0),
    patch: text("patch"),
    roflFileName: text("rofl_file_name"),
    roflPath: text("rofl_path"),
    rawStats: jsonb("raw_stats"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("game_unique").on(t.matchId, t.gameNumber)],
);

export const playerGameStats = pgTable(
  "player_game_stats",
  {
    id: id(),
    gameId: text("game_id")
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    teamId: text("team_id").references(() => teams.id, { onDelete: "set null" }),
    side: text("side").notNull(),
    riotName: text("riot_name").notNull(),
    riotTag: text("riot_tag"),
    puuid: text("puuid"),
    champion: text("champion").notNull(),
    position: text("position"),
    win: boolean("win").notNull(),
    level: integer("level").notNull().default(0),
    kills: integer("kills").notNull().default(0),
    deaths: integer("deaths").notNull().default(0),
    assists: integer("assists").notNull().default(0),
    cs: integer("cs").notNull().default(0),
    gold: integer("gold").notNull().default(0),
    damage: integer("damage").notNull().default(0),
    damageTaken: integer("damage_taken").notNull().default(0),
    visionScore: integer("vision_score").notNull().default(0),
    wardsPlaced: integer("wards_placed").notNull().default(0),
    wardsKilled: integer("wards_killed").notNull().default(0),
    controlWards: integer("control_wards").notNull().default(0),
    turretKills: integer("turret_kills").notNull().default(0),
    dragonKills: integer("dragon_kills").notNull().default(0),
    baronKills: integer("baron_kills").notNull().default(0),
    largestMultiKill: integer("largest_multi_kill").notNull().default(0),
    pentaKills: integer("penta_kills").notNull().default(0),
    items: jsonb("items").$type<number[]>().notNull().default([]),
    keystone: integer("keystone"),
    secondaryTree: integer("secondary_tree"),
    spell1: integer("spell1"),
    spell2: integer("spell2"),
  },
  (t) => [index("pgs_game_idx").on(t.gameId), index("pgs_user_idx").on(t.userId)],
);

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

// ---------- relations ----------
export const usersRelations = relations(users, ({ many }) => ({
  lolAccounts: many(lolAccounts),
  memberships: many(teamMembers),
  gameStats: many(playerGameStats),
}));
export const lolAccountsRelations = relations(lolAccounts, ({ one }) => ({
  user: one(users, { fields: [lolAccounts.userId], references: [users.id] }),
}));
export const teamsRelations = relations(teams, ({ many }) => ({
  members: many(teamMembers),
  invites: many(teamInvites),
  registrations: many(splitRegistrations),
}));
export const teamMembersRelations = relations(teamMembers, ({ one }) => ({
  team: one(teams, { fields: [teamMembers.teamId], references: [teams.id] }),
  user: one(users, { fields: [teamMembers.userId], references: [users.id] }),
}));
export const teamInvitesRelations = relations(teamInvites, ({ one }) => ({
  team: one(teams, { fields: [teamInvites.teamId], references: [teams.id] }),
  user: one(users, { fields: [teamInvites.userId], references: [users.id] }),
}));
export const splitsRelations = relations(splits, ({ many }) => ({
  registrations: many(splitRegistrations),
  groups: many(groups),
  matches: many(matches),
}));
export const splitRegistrationsRelations = relations(splitRegistrations, ({ one, many }) => ({
  split: one(splits, { fields: [splitRegistrations.splitId], references: [splits.id] }),
  team: one(teams, { fields: [splitRegistrations.teamId], references: [teams.id] }),
  roster: many(splitRosterEntries),
}));
export const splitRosterEntriesRelations = relations(splitRosterEntries, ({ one }) => ({
  registration: one(splitRegistrations, {
    fields: [splitRosterEntries.registrationId],
    references: [splitRegistrations.id],
  }),
  user: one(users, { fields: [splitRosterEntries.userId], references: [users.id] }),
}));
export const groupsRelations = relations(groups, ({ one, many }) => ({
  split: one(splits, { fields: [groups.splitId], references: [splits.id] }),
  teams: many(groupTeams),
  matches: many(matches),
}));
export const groupTeamsRelations = relations(groupTeams, ({ one }) => ({
  group: one(groups, { fields: [groupTeams.groupId], references: [groups.id] }),
  team: one(teams, { fields: [groupTeams.teamId], references: [teams.id] }),
}));
export const matchesRelations = relations(matches, ({ one, many }) => ({
  split: one(splits, { fields: [matches.splitId], references: [splits.id] }),
  group: one(groups, { fields: [matches.groupId], references: [groups.id] }),
  teamA: one(teams, { fields: [matches.teamAId], references: [teams.id], relationName: "teamA" }),
  teamB: one(teams, { fields: [matches.teamBId], references: [teams.id], relationName: "teamB" }),
  games: many(games),
}));
export const gamesRelations = relations(games, ({ one, many }) => ({
  match: one(matches, { fields: [games.matchId], references: [matches.id] }),
  blueTeam: one(teams, { fields: [games.blueTeamId], references: [teams.id], relationName: "blue" }),
  redTeam: one(teams, { fields: [games.redTeamId], references: [teams.id], relationName: "red" }),
  players: many(playerGameStats),
}));
export const playerGameStatsRelations = relations(playerGameStats, ({ one }) => ({
  game: one(games, { fields: [playerGameStats.gameId], references: [games.id] }),
  user: one(users, { fields: [playerGameStats.userId], references: [users.id] }),
  team: one(teams, { fields: [playerGameStats.teamId], references: [teams.id] }),
}));
