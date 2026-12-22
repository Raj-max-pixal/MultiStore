// The only way to create an administrator: run this with database access.
import pg from "pg";
const email = process.argv[2]?.toLowerCase();
if (!email) { console.error("Usage: npm run make-admin -- you@example.com"); process.exit(1); }
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const r = await db.query("update users set role='admin' where email=$1", [email]);
await db.end();
console.log(r.rowCount ? `${email} is now an admin.` : "No account with that email. Register first.");
process.exit(r.rowCount ? 0 : 1);
