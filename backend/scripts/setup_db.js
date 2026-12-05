// Creates missing tables, adds new columns and indexes. Existing data is never deleted.
const fs = require("fs");
const path = require("path");
require("dotenv").config({path: path.join(__dirname, "../../.env")});
const db = require("../config/db");

const ROOT = path.join(__dirname, "../..");

async function runSqlFile(file) {
    const sql = fs.readFileSync(path.join(ROOT, "database", file), "utf8")
        .split("\n").filter(line => !line.trim().startsWith("--")).join("\n");
    for (const statement of sql.split(/;\s*(?:\r?\n|$)/)) {
        if (statement.trim()) await db.query(statement);
    }
}

async function columns(table) {
    const [rows] = await db.query(
        `SELECT COLUMN_NAME AS name, COLUMN_TYPE AS type, IS_NULLABLE AS nullable
         FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`, [table]);
    return new Map(rows.map(r => [r.name.toLowerCase(), r]));
}

async function addColumn(table, name, definition) {
    if ((await columns(table)).has(name)) return;
    console.log(`  adding ${table}.${name}`);
    await db.query(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`);
}

async function ensureIndex(table, name, cols) {
    const [rows] = await db.query(
        `SELECT INDEX_NAME AS idx, COLUMN_NAME AS col FROM information_schema.STATISTICS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? ORDER BY INDEX_NAME, SEQ_IN_INDEX`, [table]);
    const existing = {};
    rows.forEach(r => (existing[r.idx] ||= []).push(r.col.toLowerCase()));
    const covered = Object.values(existing)
        .some(list => cols.every((c, i) => list[i] === c));
    if (covered) return;
    console.log(`  creating index ${name} on ${table} (can take a few minutes on large tables)`);
    await db.query(`CREATE INDEX ${name} ON ${table} (${cols.join(", ")})`);
}

async function main() {
    console.log("Creating missing tables...");
    await runSqlFile("schema.sql");

    console.log("Updating existing tables...");
    await addColumn("investigations", "location_type", "VARCHAR(10) NULL");
    await addColumn("investigations", "location_key", "VARCHAR(190) NULL");
    await addColumn("investigations", "location_label", "VARCHAR(255) NULL");
    await addColumn("investigations", "assigned_by", "INT NULL");
    await addColumn("investigations", "submitted_at", "DATETIME NULL");
    await addColumn("investigations", "reviewed_at", "DATETIME NULL");
    await addColumn("investigations", "reviewed_by", "INT NULL");
    await addColumn("investigations", "report_snapshot", "LONGTEXT NULL");
    await addColumn("investigation_photos", "mime_type", "VARCHAR(80) NULL");
    await addColumn("investigation_photos", "photo_data", "LONGBLOB NULL");
    const photoCols = await columns("investigation_photos");
    if (photoCols.get("file_path")?.nullable === "NO") {
        console.log("  making investigation_photos.file_path optional for database-stored images");
        await db.query("ALTER TABLE investigation_photos MODIFY file_path VARCHAR(255) NULL");
    }

    // Investigations can now target a district, road or junction (no grid cell, no date yet)
    const inv = await columns("investigations");
    for (const name of ["hotspot_grid_lat", "hotspot_grid_lng", "visit_date", "road_or_junction"]) {
        const col = inv.get(name);
        if (col && col.nullable === "NO") {
            console.log(`  making investigations.${name} optional`);
            await db.query(`ALTER TABLE investigations MODIFY ${name} ${col.type} NULL`);
        }
    }

    await ensureIndex("accidents", "idx_rs_index", ["accident_index"]);
    await ensureIndex("accidents", "idx_rs_district_year", ["district", "accident_year"]);
    await ensureIndex("accidents", "idx_rs_year", ["accident_year"]);

    console.log("Adding demo users...");
    await runSqlFile("seed.sql");

    console.log("Database is ready. Deploy the Vercel batch endpoint, configure VERCEL_ML_* in .env, then run npm run score.");
}

main()
    .then(() => process.exit(0))
    .catch(error => {console.error("Setup failed:", error.message); process.exit(1);});
