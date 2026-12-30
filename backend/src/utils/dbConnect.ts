import path from "path";
import fs from "fs";
import dotenv from "dotenv";
import {
    DbType,
    buildDatabaseUrl,
    normalizeDbType,
    normalizeRow,
    splitSqlStatements,
    translateStatementForPrisma,
} from "./sqlDialect";

const envPath = fs.existsSync(path.resolve(__dirname, ".env"))
    ? path.resolve(__dirname, ".env")
    : fs.existsSync(path.resolve(__dirname, "../.env"))
      ? path.resolve(__dirname, "../.env")
      : fs.existsSync(path.resolve(__dirname, "../../.env"))
        ? path.resolve(__dirname, "../../.env")
        : path.resolve(process.cwd(), ".env");

dotenv.config({ path: envPath });

const dbType: DbType = normalizeDbType(process.env.DB_TYPE);

const dbHost = process.env.DB_HOST || "localhost";
const dbPort =
    Number(process.env.DB_PORT) || (dbType === "mysql" ? 3306 : 1433);
const dbUser = process.env.DB_USER || "";
const dbPassword = process.env.DB_PASSWORD || "";
const dbName = process.env.DB_NAME || "";

const databaseUrl = buildDatabaseUrl(dbType, {
    host: dbHost,
    port: dbPort,
    user: dbUser,
    password: dbPassword,
    database: dbName,
    encrypt: process.env.DB_ENCRYPT === "true",
    trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE !== "false",
});

type RawPrismaClient = {
    $connect(): Promise<void>;
    $disconnect(): Promise<void>;
    $queryRawUnsafe<T = any>(query: string, ...values: any[]): Promise<T>;
};

function createPrismaClient(): RawPrismaClient {
    if (dbType === "mysql") {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { PrismaClient } = require("../../generated/prisma-mysql");
        return new PrismaClient({
            datasources: { db: { url: databaseUrl } },
        });
    }

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { PrismaClient } = require("../../generated/prisma-sqlserver");
    return new PrismaClient({
        datasources: { db: { url: databaseUrl } },
    });
}

const prisma = createPrismaClient();

export interface QueryResult<T = any> {
    recordset: T[];
    recordsets: any;
}

class PrismaRequest {
    private params = new Map<string, any>();

    /**
     * Matches mssql Request.input(name, value) and Request.input(name, type, value).
     */
    input(name: string, typeOrValue: any, maybeValue?: any): this {
        const value = arguments.length >= 3 ? maybeValue : typeOrValue;
        this.params.set(name, value);
        return this;
    }

    async query<T = any>(sqlText: string): Promise<QueryResult<T>> {
        const statements = splitSqlStatements(sqlText);
        if (statements.length === 0) {
            return { recordset: [], recordsets: [] };
        }

        const recordsets: T[][] = [];
        for (const stmt of statements) {
            const { sql, values } = translateStatementForPrisma(
                stmt,
                dbType,
                this.params,
            );
            const rawRows = await prisma.$queryRawUnsafe<T[]>(sql, ...values);
            const normalized = Array.isArray(rawRows)
                ? rawRows.map((row) => normalizeRow(row))
                : [];
            recordsets.push(normalized);
        }

        return {
            recordset: recordsets[0] || [],
            recordsets,
        };
    }
}

class PrismaPoolAdapter {
    request(): PrismaRequest {
        return new PrismaRequest();
    }

    async close(): Promise<void> {
        await prisma.$disconnect();
    }
}

const poolAdapter = new PrismaPoolAdapter();

const poolPromise: Promise<PrismaPoolAdapter> = prisma
    .$connect()
    .then(() => {
        console.log(`✅ Connected to ${dbType.toUpperCase()} via Prisma`);
        return poolAdapter;
    })
    .catch((err: Error) => {
        console.error(
            `❌ Database connection failed (${dbType.toUpperCase()} via Prisma):`,
            err,
        );
        throw err;
    });

export { prisma, poolPromise, dbType };
