export type DbType = "mssql" | "mysql";

export interface DbEnvConfig {
    host: string;
    port: number;
    user: string;
    password: string;
    database: string;
    encrypt?: boolean;
    trustServerCertificate?: boolean;
}

export function normalizeDbType(raw?: string): DbType {
    const val = (raw || "mssql").trim().toLowerCase();
    if (val === "mysql" || val === "mariadb") {
        return "mysql";
    }
    if (val === "mssql" || val === "sqlserver" || val === "sql-server") {
        return "mssql";
    }
    throw new Error(
        `Unsupported DB_TYPE "${raw}". Use "mssql" or "mysql" in your .env file.`
    );
}

function escapeSqlServerValue(value: string): string {
    if (/[;{}]/.test(value)) {
        return `{${value.replace(/}/g, "}}")}}`;
    }
    return value;
}

export function buildDatabaseUrl(dbType: DbType, config: DbEnvConfig): string {
    if (dbType === "mysql") {
        const user = encodeURIComponent(config.user);
        const password = encodeURIComponent(config.password);
        return `mysql://${user}:${password}@${config.host}:${config.port}/${encodeURIComponent(config.database)}`;
    }

    const encrypt = config.encrypt ?? false;
    const trustCert = config.trustServerCertificate ?? true;
    const user = escapeSqlServerValue(config.user);
    const password = escapeSqlServerValue(config.password);
    const db = escapeSqlServerValue(config.database);

    return `sqlserver://${config.host}:${config.port};database=${db};user=${user};password=${password};encrypt=${encrypt};trustServerCertificate=${trustCert}`;
}

/**
 * Splits a SQL batch string into individual non-empty statements on `;`,
 * ignoring semicolons inside single-quoted strings, line comments (--), and block comments.
 */
export function splitSqlStatements(sql: string): string[] {
    const statements: string[] = [];
    let current = "";
    let i = 0;
    const len = sql.length;

    while (i < len) {
        const ch = sql[i]!;
        const next = sql[i + 1];

        // Single-quoted string literal
        if (ch === "'") {
            current += ch;
            i++;
            while (i < len) {
                const sc = sql[i]!;
                current += sc;
                if (sc === "'" && sql[i + 1] === "'") {
                    current += "'";
                    i += 2;
                    continue;
                }
                i++;
                if (sc === "'") break;
            }
            continue;
        }

        // Line comment --
        if (ch === "-" && next === "-") {
            while (i < len && sql[i] !== "\n") {
                current += sql[i];
                i++;
            }
            continue;
        }

        // Block comment /* ... */
        if (ch === "/" && next === "*") {
            current += "/*";
            i += 2;
            while (i < len) {
                if (sql[i] === "*" && sql[i + 1] === "/") {
                    current += "*/";
                    i += 2;
                    break;
                }
                current += sql[i];
                i++;
            }
            continue;
        }

        if (ch === ";") {
            const trimmed = current.trim();
            if (trimmed && stripComments(trimmed).trim()) {
                statements.push(trimmed);
            }
            current = "";
            i++;
            continue;
        }

        current += ch;
        i++;
    }

    const trimmed = current.trim();
    if (trimmed && stripComments(trimmed).trim()) {
        statements.push(trimmed);
    }

    return statements;
}

function stripComments(sql: string): string {
    return sql
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/--[^\r\n]*/g, "");
}

/**
 * Replaces @param tokens outside single-quoted strings and comments.
 */
function replaceNamedParams(
    sql: string,
    replacer: (paramName: string) => string
): string {
    let out = "";
    let i = 0;
    const len = sql.length;

    while (i < len) {
        const ch = sql[i]!;
        const next = sql[i + 1];

        // Single-quoted string literal
        if (ch === "'") {
            out += ch;
            i++;
            while (i < len) {
                const sc = sql[i]!;
                out += sc;
                if (sc === "'" && sql[i + 1] === "'") {
                    out += "'";
                    i += 2;
                    continue;
                }
                i++;
                if (sc === "'") break;
            }
            continue;
        }

        // Line comment --
        if (ch === "-" && next === "-") {
            while (i < len && sql[i] !== "\n") {
                out += sql[i];
                i++;
            }
            continue;
        }

        // Block comment /* ... */
        if (ch === "/" && next === "*") {
            out += "/*";
            i += 2;
            while (i < len) {
                if (sql[i] === "*" && sql[i + 1] === "/") {
                    out += "*/";
                    i += 2;
                    break;
                }
                out += sql[i];
                i++;
            }
            continue;
        }

        // Named parameter @name (ignore @@system variables)
        if (ch === "@" && next !== "@" && /[A-Za-z_]/.test(next || "")) {
            let name = "";
            i++;
            while (i < len && /[A-Za-z0-9_]/.test(sql[i]!)) {
                name += sql[i];
                i++;
            }
            out += replacer(name);
            continue;
        }

        out += ch;
        i++;
    }

    return out;
}

/**
 * Replaces [Identifier] with `Identifier` outside single-quoted strings and comments.
 */
function convertBracketsToBackticks(sql: string): string {
    let out = "";
    let i = 0;
    const len = sql.length;

    while (i < len) {
        const ch = sql[i]!;
        const next = sql[i + 1];

        if (ch === "'") {
            out += ch;
            i++;
            while (i < len) {
                const sc = sql[i]!;
                out += sc;
                if (sc === "'" && sql[i + 1] === "'") {
                    out += "'";
                    i += 2;
                    continue;
                }
                i++;
                if (sc === "'") break;
            }
            continue;
        }

        if (ch === "-" && next === "-") {
            while (i < len && sql[i] !== "\n") {
                out += sql[i];
                i++;
            }
            continue;
        }

        if (ch === "/" && next === "*") {
            out += "/*";
            i += 2;
            while (i < len) {
                if (sql[i] === "*" && sql[i + 1] === "/") {
                    out += "*/";
                    i += 2;
                    break;
                }
                out += sql[i];
                i++;
            }
            continue;
        }

        if (ch === "[") {
            let ident = "";
            i++;
            while (i < len && sql[i] !== "]") {
                ident += sql[i];
                i++;
            }
            if (sql[i] === "]") i++;
            out += `\`${ident}\``;
            continue;
        }

        out += ch;
        i++;
    }

    return out;
}

function translateMssqlToMysql(statement: string): string {
    let sql = statement;

    // 1. Session duration expression:
    // CONVERT(VARCHAR(8), DATEADD(SECOND, DATEDIFF(SECOND, <start>, ISNULL(<end>, GETDATE())), 0), 108)
    sql = sql.replace(
        /CONVERT\s*\(\s*VARCHAR\s*\(\s*8\s*\)\s*,\s*DATEADD\s*\(\s*SECOND\s*,\s*DATEDIFF\s*\(\s*SECOND\s*,\s*([^,]+?)\s*,\s*ISNULL\s*\(\s*([^,]+?)\s*,\s*GETDATE\s*\(\s*\)\s*\)\s*\)\s*,\s*0\s*\)\s*,\s*108\s*\)/gi,
        "TIME_FORMAT(SEC_TO_TIME(TIMESTAMPDIFF(SECOND, $1, IFNULL($2, NOW()))), '%H:%i:%s')"
    );

    // 2. DATEADD(day, -6, CAST(@endDate AS DATE)) -> DATE_SUB(CAST(@endDate AS DATE), INTERVAL 6 DAY)
    sql = sql.replace(
        /DATEADD\s*\(\s*day\s*,\s*(-?\d+)\s*,\s*(CAST\s*\([^)]+\)|[@A-Za-z0-9_.\[\]]+)\s*\)/gi,
        (_match, amountStr: string, expr: string) => {
            const amount = parseInt(amountStr, 10);
            if (amount < 0) {
                return `DATE_SUB(${expr}, INTERVAL ${Math.abs(amount)} DAY)`;
            }
            return `DATE_ADD(${expr}, INTERVAL ${amount} DAY)`;
        }
    );

    // 3. ISNULL -> IFNULL, GETDATE() -> NOW()
    sql = sql.replace(/\bISNULL\s*\(/gi, "IFNULL(");
    sql = sql.replace(/\bGETDATE\s*\(\s*\)/gi, "NOW()");

    // 4. OFFSET <offset> ROWS FETCH NEXT <limit> ROWS ONLY -> LIMIT <limit> OFFSET <offset>
    sql = sql.replace(
        /\bOFFSET\s+(@[A-Za-z0-9_]+|\d+)\s+ROWS\s+FETCH\s+NEXT\s+(@[A-Za-z0-9_]+|\d+)\s+ROWS\s+ONLY\b/gi,
        "LIMIT $2 OFFSET $1"
    );

    // 5. SELECT TOP N -> SELECT ... LIMIT N
    const topMatch = sql.match(/^(\s*(?:--[^\r\n]*\r?\n\s*|\/\*[\s\S]*?\*\/\s*)*)SELECT\s+TOP\s+(\d+)\b/i);
    if (topMatch) {
        const limitNum = topMatch[2];
        sql = sql.replace(/\bSELECT\s+TOP\s+\d+\b/i, "SELECT");
        sql = `${sql.trimEnd()} LIMIT ${limitNum}`;
    }

    // 6. [Identifier] -> `Identifier`
    sql = convertBracketsToBackticks(sql);

    return sql;
}

export interface TranslatedQuery {
    sql: string;
    values: any[];
}

/**
 * Translates a single SQL statement (with @paramName placeholders) for Prisma's $queryRawUnsafe.
 * - For mssql: @paramName -> @P1, @P2, ...
 * - For mysql: MSSQL syntax translated to MySQL syntax, @paramName -> ?
 */
export function translateStatementForPrisma(
    statement: string,
    dbType: DbType,
    params: Map<string, any>
): TranslatedQuery {
    if (dbType === "mssql") {
        const values: any[] = [];
        const paramIndex = new Map<string, number>();

        const sql = replaceNamedParams(statement, (paramName) => {
            if (!params.has(paramName)) {
                throw new Error(
                    `Missing SQL parameter "@${paramName}" in query.`
                );
            }
            const existing = paramIndex.get(paramName);
            if (existing !== undefined) {
                return `@P${existing}`;
            }
            values.push(params.get(paramName));
            const idx = values.length;
            paramIndex.set(paramName, idx);
            return `@P${idx}`;
        });

        return { sql, values };
    }

    const mysqlSql = translateMssqlToMysql(statement);
    const values: any[] = [];

    const sql = replaceNamedParams(mysqlSql, (paramName) => {
        if (!params.has(paramName)) {
            throw new Error(`Missing SQL parameter "@${paramName}" in query.`);
        }
        values.push(params.get(paramName));
        return "?";
    });

    return { sql, values };
}

/**
 * Normalizes Prisma raw query return values so they match mssql's JS types
 * (e.g., BigInt -> number, Prisma.Decimal -> number).
 */
export function normalizeRow<T = any>(row: T): T {
    if (row === null || row === undefined || typeof row !== "object") {
        return row;
    }

    if (Array.isArray(row)) {
        return row.map(normalizeRow) as unknown as T;
    }

    if (row instanceof Date || Buffer.isBuffer(row)) {
        return row;
    }

    const out: Record<string, any> = {};
    for (const [key, value] of Object.entries(row as Record<string, any>)) {
        if (typeof value === "bigint") {
            out[key] = Number(value);
        } else if (value instanceof Uint8Array && !Buffer.isBuffer(value)) {
            out[key] = Buffer.from(
                value.buffer,
                value.byteOffset,
                value.byteLength
            );
        } else if (
            value !== null &&
            typeof value === "object" &&
            typeof (value as any).toNumber === "function" &&
            !(value instanceof Date) &&
            !Buffer.isBuffer(value)
        ) {
            out[key] = (value as any).toNumber();
        } else {
            out[key] = value;
        }
    }
    return out as T;
}

