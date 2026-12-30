export const SUPERADMIN_USER_TYPE = 7;

export interface AuthUserLike {
    User_Type?: number | string;
    Agency_ID?: number;
}

export function isSuperAdmin(user?: AuthUserLike): boolean {
    return Number(user?.User_Type) === SUPERADMIN_USER_TYPE;
}

/**
 * Resolves the effective agency filter for a request.
 * - Normal users are restricted to their own Agency_ID.
 * - Superadmins can pass "all", "0", or omit agencyId to view all agencies (returns null),
 *   or pass a positive integer Agency_ID to filter to that specific agency.
 */
export function resolveAgencyFilter(
    user: AuthUserLike | undefined,
    rawAgencyId: unknown
): number | null {
    if (!isSuperAdmin(user)) {
        return Number(user?.Agency_ID) || Number(rawAgencyId) || 1;
    }

    const str = String(rawAgencyId ?? "").trim().toLowerCase();
    if (!str || str === "all" || str === "0") {
        return null;
    }

    const parsed = Number(str);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

/**
 * Helper to build an optional SQL agency equality clause.
 * Returns "1=1" (or empty string if prefixAnd is true) when agencyId is null.
 */
export function agencyCondition(
    column: string,
    agencyId: number | null,
    options?: { prefix?: "WHERE" | "AND" | "NONE" }
): string {
    const prefix = options?.prefix ?? "NONE";
    if (agencyId === null) {
        if (prefix === "WHERE") return "WHERE 1 = 1";
        return "";
    }
    if (prefix === "WHERE") return `WHERE ${column} = @agencyId`;
    if (prefix === "AND") return ` AND ${column} = @agencyId`;
    return `${column} = @agencyId`;
}
