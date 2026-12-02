// Spouští se při startu na serveru – aplikuje SQL migrace ze složky ./drizzle
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);
await migrate(db, { migrationsFolder: "./drizzle" });
console.log("Migrace hotové");
await pool.end();
