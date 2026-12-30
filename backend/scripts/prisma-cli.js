/**
 * Helper script to run Prisma CLI commands (generate, db pull, db push, etc.)
 * using DB_HOST, DB_USER, DB_PASSWORD, DB_NAME, DB_PORT, and DB_TYPE from .env
 * without requiring a full DATABASE_URL inside .env.
 */
const { execFileSync } = require("child_process");
const path = require("path");
const fs = require("fs");
const dotenv = require("dotenv");

const rootDir = path.resolve(__dirname, "..");
const envPath = path.resolve(rootDir, ".env");

if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
}

const args = process.argv.slice(2);
const targetFlag = args.find((a) => a.startsWith("--db="));
const cliArgs = args.filter((a) => !a.startsWith("--db="));

const rawType = (
    targetFlag ? targetFlag.slice(5) : process.env.DB_TYPE || "mssql"
)
    .trim()
    .toLowerCase();

const isMysql = rawType === "mysql" || rawType === "mariadb";
const isMssql =
    rawType === "mssql" || rawType === "sqlserver" || rawType === "sql-server";

if (!isMysql && !isMssql) {
    console.error(`Unsupported db type "${rawType}". Use "mssql" or "mysql".`);
    process.exit(1);
}

const schemaFile = isMysql
    ? path.join(rootDir, "prisma", "schema.mysql.prisma")
    : path.join(rootDir, "prisma", "schema.sqlserver.prisma");

function escapeSqlServerValue(value) {
    if (/[;{}]/.test(value)) {
        return `{${value.replace(/}/g, "}}")}}`;
    }
    return value;
}

function buildUrl() {
    const host = process.env.DB_HOST || "localhost";
    const port = process.env.DB_PORT || (isMysql ? "3306" : "1433");
    const user = process.env.DB_USER || "";
    const password = process.env.DB_PASSWORD || "";
    const database = process.env.DB_NAME || "";

    if (isMysql) {
        return `mysql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${encodeURIComponent(database)}`;
    }

    const encrypt = process.env.DB_ENCRYPT === "true";
    const trustCert = process.env.DB_TRUST_SERVER_CERTIFICATE !== "false";
    return `sqlserver://${host}:${port};database=${escapeSqlServerValue(database)};user=${escapeSqlServerValue(user)};password=${escapeSqlServerValue(password)};encrypt=${encrypt};trustServerCertificate=${trustCert}`;
}

const prismaBin =
    process.platform === "win32"
        ? path.join(rootDir, "node_modules", ".bin", "prisma.cmd")
        : path.join(rootDir, "node_modules", ".bin", "prisma");

const env = {
    ...process.env,
    DATABASE_URL: process.env.DATABASE_URL || buildUrl(),
};

execFileSync(prismaBin, [...cliArgs, `--schema=${schemaFile}`], {
    cwd: rootDir,
    stdio: "inherit",
    env,
    shell: process.platform === "win32",
});
