// Restores the newest backup into a throwaway database and compares row counts.
// RESTORE_CHECK_DATABASE_URL must point to an empty scratch database whose
// name contains "restore" or "check"; it is wiped by --clean on every run.
import { spawn } from "node:child_process";
import { readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import pg from "pg";

const dir = process.env.BACKUP_DIR;
const target = process.env.RESTORE_CHECK_DATABASE_URL;
if (!dir || !target)
  throw new Error("BACKUP_DIR과 RESTORE_CHECK_DATABASE_URL을 설정해 주세요.");
const targetUrl = new URL(target);
const targetName = decodeURIComponent(targetUrl.pathname.slice(1));
for (const live of [process.env.DATABASE_URL, process.env.BACKUP_DATABASE_URL])
  if (live) {
    const u = new URL(live);
    if (u.host === targetUrl.host && u.pathname === targetUrl.pathname)
      throw new Error("운영 DB에는 복원 검사를 실행할 수 없습니다.");
  }
if (!/restore|check/i.test(targetName))
  throw new Error(
    "복원 검사용 DB 이름에 restore 또는 check가 들어가야 합니다 (실수 방지).",
  );

const files = (await readdir(resolve(dir)))
  .filter((f) => /^chamjoeun-\d{4}-\d{2}-\d{2}\.dump$/.test(f))
  .sort();
const latest = files.at(-1);
if (!latest) throw new Error("백업 파일이 없습니다.");

const env = {
  ...process.env,
  PGHOST: targetUrl.hostname,
  PGPORT: targetUrl.port || "5432",
  PGUSER: decodeURIComponent(targetUrl.username),
  PGPASSWORD: decodeURIComponent(targetUrl.password),
  PGDATABASE: targetName,
  PGSSLMODE: targetUrl.searchParams.get("sslmode") ?? "prefer",
};
await new Promise((ok, fail) => {
  const child = spawn(
    process.env.PG_RESTORE_PATH ?? "pg_restore",
    [
      "--clean",
      "--if-exists",
      "--no-owner",
      "--no-privileges",
      "--dbname",
      targetName,
      join(resolve(dir), latest),
    ],
    { env, stdio: ["ignore", "ignore", "inherit"] },
  );
  child.once("error", fail);
  child.once("exit", (code) =>
    code === 0 ? ok() : fail(new Error(`pg_restore 실패 (${code})`)),
  );
});

const tables = [
  "users",
  "courses",
  "lessons",
  "enrollments",
  "orders",
  "issued_documents",
  "posts",
  "inquiries",
  "schema_migrations",
];
const counts = async (url) => {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    const out = {};
    for (const t of tables)
      out[t] = Number(
        (await client.query(`SELECT count(*) FROM ${t}`)).rows[0].count,
      );
    return out;
  } finally {
    await client.end();
  }
};
const restored = await counts(target);
console.log(`복원 파일: ${latest}`);
console.table(restored);
const source = process.env.BACKUP_DATABASE_URL ?? process.env.DATABASE_URL;
if (process.argv.includes("--compare") && source) {
  const live = await counts(source);
  const diff = tables.filter((t) => live[t] < restored[t]);
  console.log("운영 DB 현재 행 수(백업 이후 늘어난 것은 정상):");
  console.table(live);
  if (diff.length) {
    console.error(`복원본이 운영보다 많은 표: ${diff.join(", ")} — 확인 필요`);
    process.exit(1);
  }
}
if (!restored.schema_migrations || !restored.users)
  throw new Error("복원본에 필수 데이터가 없습니다.");
console.log("복원 검사 통과");
