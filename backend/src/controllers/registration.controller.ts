import { Request, Response } from "express";
import crypto from "crypto";
import { dbType, poolPromise, prisma } from "../utils/dbConnect";
import { translateStatementForPrisma } from "../utils/sqlDialect";
import ApiResponse from "../utils/ApiResponse";
import ApiErrorResponse from "../utils/ApiErrorResponse";
import asyncHandler from "../utils/asyncHandler";
import {
    validateAgencyInput,
    validateComputerInput,
    validateGateInput,
    validateVehicleInput,
    validateUserInput,
} from "../utils/registrationValidation";
import {
    SUPERADMIN_USER_TYPE,
    isSuperAdmin,
    resolveAgencyFilter,
    agencyCondition,
} from "../utils/agencyScope";
import { generateAgencyMastersZip } from "../utils/masterGenerator";

const AGENCY_EDIT_USER_TYPES = [1, 2, 6]; // Agency Admin, Agency Supervisor, Agency Manager

const executeWrite = async (sqlText: string, params: Record<string, any>) => {
    const paramMap = new Map<string, any>(Object.entries(params));
    const { sql, values } = translateStatementForPrisma(
        sqlText,
        dbType,
        paramMap
    );
    return (prisma as any).$executeRawUnsafe(sql, ...values);
};

const getPagination = (query: Request["query"]) => {
    const pageNum = Math.max(1, parseInt(query.page as string, 10) || 1);
    const limitNum = Math.max(1, parseInt(query.limit as string, 10) || 10);
    const offset = (pageNum - 1) * limitNum;
    const sortOrder =
        (query.sortOrder as string)?.toUpperCase() === "ASC" ? "ASC" : "DESC";
    return { pageNum, limitNum, offset, sortOrder };
};

const getAgencies = asyncHandler(async (req: Request, res: Response) => {
    const pool = await poolPromise;
    const { pageNum, limitNum, offset, sortOrder } = getPagination(req.query);
    const sortBy = (req.query.sortBy as string) || "Agency_ID";
    const search = ((req.query.search as string) || "").trim();

    const sortableColumns: Record<string, string> = {
        Agency_ID: "a.Agency_ID",
        Agency_Name: "a.Agency_Name",
        License_Validity: "a.License_Validity",
        Registration_Date: "a.Registration_Date",
        Agency_Phone_No: "a.Agency_Phone_No",
        Agency_Email: "a.Agency_Email",
        IsActive: "a.IsActive",
    };

    const superAdminUser = isSuperAdmin(req.user);
    const validatedSortBy = sortableColumns[sortBy] || "a.Agency_ID";
    const whereParts: string[] = [];
    if (!superAdminUser) {
        whereParts.push("a.Agency_ID = @ownAgencyId");
    }
    if (search) {
        whereParts.push(
            "(a.Agency_Name LIKE @search OR a.Agency_Phone_No LIKE @search OR a.Agency_Email LIKE @search OR a.Agency_Address LIKE @search OR a.GST_No LIKE @search OR a.PAN_No LIKE @search OR a.CIN_No LIKE @search)"
        );
    }
    const searchClause = whereParts.length > 0 ? ` WHERE ${whereParts.join(" AND ")}` : "";

    const dataQuery = `
        SELECT
            a.SrNo,
            a.SQL_MUID,
            a.SQL_MDTM,
            u.User_Name AS Modified_By_Name,
            a.Agency_ID,
            a.Agency_Name,
            a.License_Key,
            a.License_Validity,
            a.Registration_Date,
            a.Desktop_App_Version,
            a.V3_App_Version,
            a.Working_Mode,
            a.Offline_Data_Limit,
            a.GPRS_IP_Address,
            a.GPRS_Port,
            a.GPRS_APN,
            a.Ticket_Type,
            a.Entry_Print,
            a.Search_Bit,
            a.Vehicle_No_Format_Bit,
            a.Agency_Address,
            a.Agency_Phone_No,
            a.Agency_Fax_No,
            a.Agency_Email,
            a.Agency_Website,
            a.SMTP_Email,
            a.SMTP_Host,
            a.SMTP_Port,
            a.CIN_No,
            a.PAN_No,
            a.GST_No,
            a.C_GST,
            a.S_GST,
            a.Receipt_Header_1,
            a.Receipt_Header_2,
            a.Receipt_Header_3,
            a.Receipt_Header_4,
            a.Receipt_Footer_1,
            a.Receipt_Footer_2,
            a.Receipt_Footer_3,
            a.Receipt_Footer_4,
            a.IsActive
        FROM [Master_Agency] a
        LEFT JOIN [Master_User] u ON a.SQL_MUID = u.User_ID${searchClause}
        ORDER BY ${validatedSortBy} ${sortOrder}
        OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
    `;

    const countQuery = `SELECT COUNT(*) AS total FROM [Master_Agency] a${searchClause}`;

    const dataRequest = pool
        .request()
        .input("offset", offset)
        .input("limit", limitNum);
    const countRequest = pool.request();

    if (!superAdminUser) {
        const ownAgencyId = Number(req.user?.Agency_ID) || -1;
        dataRequest.input("ownAgencyId", ownAgencyId);
        countRequest.input("ownAgencyId", ownAgencyId);
    }

    if (search) {
        const searchPattern = `%${search}%`;
        dataRequest.input("search", searchPattern);
        countRequest.input("search", searchPattern);
    }

    const [dataResult, countResult] = await Promise.all([
        dataRequest.query(dataQuery),
        countRequest.query(countQuery),
    ]);

    const total = countResult.recordset[0]?.total || 0;
    const totalPages = Math.max(1, Math.ceil(total / limitNum));

    new ApiResponse(
        200,
        {
            data: dataResult.recordset,
            pagination: {
                currentPage: pageNum,
                totalPages,
                total,
                limit: limitNum,
            },
        },
        "Agencies fetched successfully"
    ).send(res);
});

const createAgency = asyncHandler(async (req: Request, res: Response) => {
    if (!isSuperAdmin(req.user)) {
        new ApiErrorResponse(
            403,
            {},
            "Only superadmin can create new agencies"
        ).send(res);
        return;
    }

    const validation = validateAgencyInput(req.body || {});
    if (!validation.valid) {
        new ApiErrorResponse(400, validation.errors, validation.message).send(
            res
        );
        return;
    }

    const d = validation.data;
    const pool = await poolPromise;
    const maxResult = await pool
        .request()
        .query(`SELECT ISNULL(MAX(Agency_ID), 0) AS maxId FROM [Master_Agency]`);
    const nextId = Number(maxResult.recordset[0]?.maxId || 0) + 1;
    const now = new Date();
    const todayStr = now.toISOString().split("T")[0]!;
    const nextYear = new Date(now);
    nextYear.setFullYear(nextYear.getFullYear() + 1);
    const validityDate = d.License_Validity || new Date(nextYear.toISOString().split("T")[0]!);
    const regDate = d.Registration_Date || new Date(todayStr);
    const finalLicenseKey = d.License_Key || crypto.randomUUID();

    const insertSql = `
        INSERT INTO [Master_Agency] (
            SQL_MUID,
            SQL_MDTM,
            Agency_ID,
            Agency_Name,
            License_Key,
            License_Validity,
            Desktop_App_Version,
            V3_App_Version,
            Registration_Date,
            Working_Mode,
            Offline_Data_Limit,
            GPRS_IP_Address,
            GPRS_Port,
            GPRS_APN,
            Ticket_Type,
            Entry_Print,
            Search_Bit,
            Vehicle_No_Format_Bit,
            Agency_Address,
            Agency_Phone_No,
            Agency_Fax_No,
            Agency_Email,
            Agency_Website,
            SMTP_Email,
            SMTP_Password,
            SMTP_Host,
            SMTP_Port,
            CIN_No,
            PAN_No,
            GST_No,
            C_GST,
            S_GST,
            Receipt_Header_1,
            Receipt_Header_2,
            Receipt_Header_3,
            Receipt_Header_4,
            Receipt_Footer_1,
            Receipt_Footer_2,
            Receipt_Footer_3,
            Receipt_Footer_4,
            IsActive
        ) VALUES (
            @SQL_MUID,
            @SQL_MDTM,
            @Agency_ID,
            @Agency_Name,
            @License_Key,
            @License_Validity,
            @Desktop_App_Version,
            @V3_App_Version,
            @Registration_Date,
            @Working_Mode,
            @Offline_Data_Limit,
            @GPRS_IP_Address,
            @GPRS_Port,
            @GPRS_APN,
            @Ticket_Type,
            @Entry_Print,
            @Search_Bit,
            @Vehicle_No_Format_Bit,
            @Agency_Address,
            @Agency_Phone_No,
            @Agency_Fax_No,
            @Agency_Email,
            @Agency_Website,
            @SMTP_Email,
            @SMTP_Password,
            @SMTP_Host,
            @SMTP_Port,
            @CIN_No,
            @PAN_No,
            @GST_No,
            @C_GST,
            @S_GST,
            @Receipt_Header_1,
            @Receipt_Header_2,
            @Receipt_Header_3,
            @Receipt_Header_4,
            @Receipt_Footer_1,
            @Receipt_Footer_2,
            @Receipt_Footer_3,
            @Receipt_Footer_4,
            @IsActive
        )
    `;

    await executeWrite(insertSql, {
        SQL_MUID: req.user?.User_ID || 1,
        SQL_MDTM: now,
        Agency_ID: nextId,
        Agency_Name: d.Agency_Name,
        License_Key: finalLicenseKey,
        License_Validity: validityDate,
        Desktop_App_Version: d.Desktop_App_Version,
        V3_App_Version: d.V3_App_Version,
        Registration_Date: regDate,
        Working_Mode: d.Working_Mode ? 1 : 0,
        Offline_Data_Limit: d.Offline_Data_Limit,
        GPRS_IP_Address: d.GPRS_IP_Address,
        GPRS_Port: d.GPRS_Port,
        GPRS_APN: d.GPRS_APN,
        Ticket_Type: d.Ticket_Type,
        Entry_Print: d.Entry_Print ? 1 : 0,
        Search_Bit: d.Search_Bit ? 1 : 0,
        Vehicle_No_Format_Bit: d.Vehicle_No_Format_Bit ? 1 : 0,
        Agency_Address: d.Agency_Address,
        Agency_Phone_No: d.Agency_Phone_No,
        Agency_Fax_No: d.Agency_Fax_No,
        Agency_Email: d.Agency_Email,
        Agency_Website: d.Agency_Website,
        SMTP_Email: d.SMTP_Email || d.Agency_Email,
        SMTP_Password: d.SMTP_Password || "",
        SMTP_Host: d.SMTP_Host || "smtp.gmail.com",
        SMTP_Port: d.SMTP_Port,
        CIN_No: d.CIN_No,
        PAN_No: d.PAN_No,
        GST_No: d.GST_No,
        C_GST: d.C_GST,
        S_GST: d.S_GST,
        Receipt_Header_1: d.Receipt_Header_1,
        Receipt_Header_2: d.Receipt_Header_2,
        Receipt_Header_3: d.Receipt_Header_3,
        Receipt_Header_4: d.Receipt_Header_4,
        Receipt_Footer_1: d.Receipt_Footer_1,
        Receipt_Footer_2: d.Receipt_Footer_2,
        Receipt_Footer_3: d.Receipt_Footer_3,
        Receipt_Footer_4: d.Receipt_Footer_4,
        IsActive: d.IsActive ? 1 : 0,
    });

    new ApiResponse(
        201,
        { Agency_ID: nextId, Agency_Name: d.Agency_Name, License_Key: finalLicenseKey },
        "Agency registered successfully"
    ).send(res);
});

const updateAgency = asyncHandler(async (req: Request, res: Response) => {
    const agencyId = Number(req.params.id);
    if (!agencyId || !Number.isInteger(agencyId) || agencyId < 1 || agencyId > 255) {
        new ApiErrorResponse(400, {}, "Valid Agency ID is required").send(res);
        return;
    }

    const superAdminUser = isSuperAdmin(req.user);
    if (!superAdminUser) {
        const userType = Number(req.user?.User_Type);
        if (!AGENCY_EDIT_USER_TYPES.includes(userType)) {
            new ApiErrorResponse(
                403,
                {},
                "You do not have permission to edit agency details"
            ).send(res);
            return;
        }
        if (agencyId !== Number(req.user?.Agency_ID)) {
            new ApiErrorResponse(
                403,
                {},
                "You can only edit your own agency details"
            ).send(res);
            return;
        }
    }

    const validation = validateAgencyInput(req.body || {});
    if (!validation.valid) {
        new ApiErrorResponse(400, validation.errors, validation.message).send(
            res
        );
        return;
    }

    const d = validation.data;
    const now = new Date();
    const hasPassword = Boolean(d.SMTP_Password);
    const hasLicenseKey = superAdminUser && Boolean(d.License_Key);
    const hasValidity = superAdminUser && Boolean(d.License_Validity);
    const hasRegDate = superAdminUser && Boolean(d.Registration_Date);

    const passwordClause = hasPassword
        ? "SMTP_Password = @SMTP_Password,"
        : "";
    const licenseKeyClause = hasLicenseKey
        ? "License_Key = @License_Key,"
        : "";
    const validityClause = hasValidity
        ? "License_Validity = @License_Validity,"
        : "";
    const regDateClause = hasRegDate
        ? "Registration_Date = @Registration_Date,"
        : "";
    const desktopAppVersionClause = superAdminUser
        ? "Desktop_App_Version = @Desktop_App_Version,"
        : "";
    const v3AppVersionClause = superAdminUser
        ? "V3_App_Version = @V3_App_Version,"
        : "";
    const workingModeClause = superAdminUser
        ? "Working_Mode = @Working_Mode,"
        : "";
    const entryPrintClause = superAdminUser
        ? "Entry_Print = @Entry_Print,"
        : "";

    const updateSql = `
        UPDATE [Master_Agency]
        SET
            SQL_MUID = @SQL_MUID,
            SQL_MDTM = @SQL_MDTM,
            Agency_Name = @Agency_Name,
            ${licenseKeyClause}
            ${validityClause}
            ${desktopAppVersionClause}
            ${v3AppVersionClause}
            ${regDateClause}
            ${workingModeClause}
            Offline_Data_Limit = @Offline_Data_Limit,
            GPRS_IP_Address = @GPRS_IP_Address,
            GPRS_Port = @GPRS_Port,
            GPRS_APN = @GPRS_APN,
            Ticket_Type = @Ticket_Type,
            ${entryPrintClause}
            Search_Bit = @Search_Bit,
            Vehicle_No_Format_Bit = @Vehicle_No_Format_Bit,
            Agency_Address = @Agency_Address,
            Agency_Phone_No = @Agency_Phone_No,
            Agency_Fax_No = @Agency_Fax_No,
            Agency_Email = @Agency_Email,
            Agency_Website = @Agency_Website,
            SMTP_Email = @SMTP_Email,
            ${passwordClause}
            SMTP_Host = @SMTP_Host,
            SMTP_Port = @SMTP_Port,
            CIN_No = @CIN_No,
            PAN_No = @PAN_No,
            GST_No = @GST_No,
            C_GST = @C_GST,
            S_GST = @S_GST,
            Receipt_Header_1 = @Receipt_Header_1,
            Receipt_Header_2 = @Receipt_Header_2,
            Receipt_Header_3 = @Receipt_Header_3,
            Receipt_Header_4 = @Receipt_Header_4,
            Receipt_Footer_1 = @Receipt_Footer_1,
            Receipt_Footer_2 = @Receipt_Footer_2,
            Receipt_Footer_3 = @Receipt_Footer_3,
            Receipt_Footer_4 = @Receipt_Footer_4,
            IsActive = @IsActive
        WHERE Agency_ID = @Agency_ID
    `;

    const params: Record<string, any> = {
        SQL_MUID: req.user?.User_ID || 1,
        SQL_MDTM: now,
        Agency_ID: agencyId,
        Agency_Name: d.Agency_Name,
        Offline_Data_Limit: d.Offline_Data_Limit,
        GPRS_IP_Address: d.GPRS_IP_Address,
        GPRS_Port: d.GPRS_Port,
        GPRS_APN: d.GPRS_APN,
        Ticket_Type: d.Ticket_Type,
        Search_Bit: d.Search_Bit ? 1 : 0,
        Vehicle_No_Format_Bit: d.Vehicle_No_Format_Bit ? 1 : 0,
        Agency_Address: d.Agency_Address,
        Agency_Phone_No: d.Agency_Phone_No,
        Agency_Fax_No: d.Agency_Fax_No,
        Agency_Email: d.Agency_Email,
        Agency_Website: d.Agency_Website,
        SMTP_Email: d.SMTP_Email || d.Agency_Email,
        SMTP_Host: d.SMTP_Host || "smtp.gmail.com",
        SMTP_Port: d.SMTP_Port,
        CIN_No: d.CIN_No,
        PAN_No: d.PAN_No,
        GST_No: d.GST_No,
        C_GST: d.C_GST,
        S_GST: d.S_GST,
        Receipt_Header_1: d.Receipt_Header_1,
        Receipt_Header_2: d.Receipt_Header_2,
        Receipt_Header_3: d.Receipt_Header_3,
        Receipt_Header_4: d.Receipt_Header_4,
        Receipt_Footer_1: d.Receipt_Footer_1,
        Receipt_Footer_2: d.Receipt_Footer_2,
        Receipt_Footer_3: d.Receipt_Footer_3,
        Receipt_Footer_4: d.Receipt_Footer_4,
        IsActive: d.IsActive ? 1 : 0,
    };

    if (superAdminUser) {
        params.Desktop_App_Version = d.Desktop_App_Version;
        params.V3_App_Version = d.V3_App_Version;
        params.Working_Mode = d.Working_Mode ? 1 : 0;
        params.Entry_Print = d.Entry_Print ? 1 : 0;
    }

    if (hasPassword) {
        params.SMTP_Password = d.SMTP_Password;
    }
    if (hasLicenseKey) {
        params.License_Key = d.License_Key;
    }
    if (hasValidity) {
        params.License_Validity = d.License_Validity;
    }
    if (hasRegDate) {
        params.Registration_Date = d.Registration_Date;
    }

    await executeWrite(updateSql, params);

    new ApiResponse(
        200,
        { Agency_ID: agencyId, Agency_Name: d.Agency_Name },
        "Agency updated successfully"
    ).send(res);
});

const getComputers = asyncHandler(async (req: Request, res: Response) => {
    const pool = await poolPromise;
    const { pageNum, limitNum, offset, sortOrder } = getPagination(req.query);
    const agencyId = resolveAgencyFilter(req.user, req.query.agencyId);
    const sortBy = (req.query.sortBy as string) || "Computer_ID";
    const search = ((req.query.search as string) || "").trim();

    const sortableColumns: Record<string, string> = {
        Computer_ID: "Computer_ID",
        Computer_Code: "Computer_Code",
        Computer_SN: "Computer_SN",
        IsActive: "IsActive",
        SQL_MDTM: "SQL_MDTM",
    };

    const validatedSortBy = sortableColumns[sortBy] || "Computer_ID";
    const agencyWhere = agencyCondition("Agency_ID", agencyId, { prefix: "WHERE" });
    const searchClause = search
        ? " AND (Computer_Code LIKE @search OR Computer_SN LIKE @search)"
        : "";

    const dataQuery = `
        SELECT
            SrNo,
            Agency_ID,
            Computer_ID,
            Computer_Code,
            Computer_SN,
            IsActive,
            SQL_MDTM
        FROM [Master_Computer]
        ${agencyWhere}${searchClause}
        ORDER BY ${validatedSortBy} ${sortOrder}
        OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
    `;

    const countQuery = `
        SELECT COUNT(*) AS total
        FROM [Master_Computer]
        ${agencyWhere}${searchClause}
    `;

    const dataRequest = pool
        .request()
        .input("offset", offset)
        .input("limit", limitNum);
    const countRequest = pool.request();

    if (agencyId !== null) {
        dataRequest.input("agencyId", agencyId);
        countRequest.input("agencyId", agencyId);
    }

    if (search) {
        const searchPattern = `%${search}%`;
        dataRequest.input("search", searchPattern);
        countRequest.input("search", searchPattern);
    }

    const [dataResult, countResult] = await Promise.all([
        dataRequest.query(dataQuery),
        countRequest.query(countQuery),
    ]);

    const total = countResult.recordset[0]?.total || 0;
    const totalPages = Math.max(1, Math.ceil(total / limitNum));

    new ApiResponse(
        200,
        {
            data: dataResult.recordset,
            pagination: {
                currentPage: pageNum,
                totalPages,
                total,
                limit: limitNum,
            },
        },
        "Computers fetched successfully"
    ).send(res);
});

const createComputer = asyncHandler(async (req: Request, res: Response) => {
    const validation = validateComputerInput(req.body || {});
    if (!validation.valid) {
        new ApiErrorResponse(400, validation.errors, validation.message).send(
            res
        );
        return;
    }

    const d = validation.data;
    const pool = await poolPromise;
    const maxResult = await pool
        .request()
        .query(`SELECT ISNULL(MAX(Computer_ID), 0) AS maxId FROM [Master_Computer]`);
    const nextId = Number(maxResult.recordset[0]?.maxId || 0) + 1;

    const insertSql = `
        INSERT INTO [Master_Computer] (
            SQL_MUID,
            SQL_MDTM,
            Agency_ID,
            Computer_ID,
            Computer_Code,
            Computer_SN,
            IsActive
        ) VALUES (
            @SQL_MUID,
            @SQL_MDTM,
            @Agency_ID,
            @Computer_ID,
            @Computer_Code,
            @Computer_SN,
            @IsActive
        )
    `;

    await executeWrite(insertSql, {
        SQL_MUID: req.user?.User_ID || 1,
        SQL_MDTM: new Date(),
        Agency_ID: d.Agency_ID || req.user?.Agency_ID || 1,
        Computer_ID: nextId,
        Computer_Code: d.Computer_Code,
        Computer_SN: d.Computer_SN,
        IsActive: d.IsActive ? 1 : 0,
    });

    new ApiResponse(
        201,
        { Computer_ID: nextId, Computer_Code: d.Computer_Code, Computer_SN: d.Computer_SN },
        "Computer registered successfully"
    ).send(res);
});

const updateComputer = asyncHandler(async (req: Request, res: Response) => {
    const computerId = Number(req.params.id);
    if (!computerId || !Number.isInteger(computerId) || computerId < 1 || computerId > 32767) {
        new ApiErrorResponse(400, {}, "Valid Computer ID is required").send(
            res
        );
        return;
    }

    const validation = validateComputerInput(req.body || {});
    if (!validation.valid) {
        new ApiErrorResponse(400, validation.errors, validation.message).send(
            res
        );
        return;
    }

    const d = validation.data;
    const superAdminUser = isSuperAdmin(req.user);
    const agencyIdClause = superAdminUser && d.Agency_ID ? "Agency_ID = @Agency_ID," : "";
    const updateSql = `
        UPDATE [Master_Computer]
        SET
            SQL_MUID = @SQL_MUID,
            SQL_MDTM = @SQL_MDTM,
            ${agencyIdClause}
            Computer_Code = @Computer_Code,
            Computer_SN = @Computer_SN,
            IsActive = @IsActive
        WHERE Computer_ID = @Computer_ID
    `;

    const params: Record<string, any> = {
        SQL_MUID: req.user?.User_ID || 1,
        SQL_MDTM: new Date(),
        Computer_ID: computerId,
        Computer_Code: d.Computer_Code,
        Computer_SN: d.Computer_SN,
        IsActive: d.IsActive ? 1 : 0,
    };
    if (superAdminUser && d.Agency_ID) {
        params.Agency_ID = d.Agency_ID;
    }

    await executeWrite(updateSql, params);

    new ApiResponse(
        200,
        { Computer_ID: computerId, Computer_Code: d.Computer_Code, Computer_SN: d.Computer_SN },
        "Computer updated successfully"
    ).send(res);
});

const getGates = asyncHandler(async (req: Request, res: Response) => {
    const pool = await poolPromise;
    const { pageNum, limitNum, offset, sortOrder } = getPagination(req.query);
    const agencyId = resolveAgencyFilter(req.user, req.query.agencyId);
    const sortBy = (req.query.sortBy as string) || "Gate_ID";
    const search = ((req.query.search as string) || "").trim();
    const directionParam = ((req.query.direction as string) ?? "").trim();
    const hasDirectionFilter =
        directionParam === "0" ||
        directionParam === "1" ||
        directionParam === "2";

    const sortableColumns: Record<string, string> = {
        Gate_ID: "Gate_ID",
        Gate_Code: "Gate_Code",
        Gate_Name: "Gate_Name",
        Gate_SN: "Gate_SN",
        Gate_Direction: "Gate_Direction",
        IsActive: "IsActive",
        SQL_MDTM: "SQL_MDTM",
    };

    const validatedSortBy = sortableColumns[sortBy] || "Gate_ID";
    const agencyWhere = agencyCondition("Agency_ID", agencyId, { prefix: "WHERE" });
    const searchClause = search
        ? " AND (Gate_Code LIKE @search OR Gate_Name LIKE @search OR Gate_SN LIKE @search)"
        : "";
    const directionClause = hasDirectionFilter
        ? " AND Gate_Direction = @direction"
        : "";

    const dataQuery = `
        SELECT
            SrNo,
            Agency_ID,
            Gate_ID,
            Gate_Code,
            Gate_Name,
            Gate_SN,
            Gate_Direction,
            IsActive,
            SQL_MDTM
        FROM [Master_Gate]
        ${agencyWhere}${searchClause}${directionClause}
        ORDER BY ${validatedSortBy} ${sortOrder}
        OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
    `;

    const countQuery = `
        SELECT COUNT(*) AS total
        FROM [Master_Gate]
        ${agencyWhere}${searchClause}${directionClause}
    `;

    const dataRequest = pool
        .request()
        .input("offset", offset)
        .input("limit", limitNum);
    const countRequest = pool.request();

    if (agencyId !== null) {
        dataRequest.input("agencyId", agencyId);
        countRequest.input("agencyId", agencyId);
    }

    if (search) {
        const searchPattern = `%${search}%`;
        dataRequest.input("search", searchPattern);
        countRequest.input("search", searchPattern);
    }

    if (hasDirectionFilter) {
        const directionValue = Number(directionParam);
        dataRequest.input("direction", directionValue);
        countRequest.input("direction", directionValue);
    }

    const [dataResult, countResult] = await Promise.all([
        dataRequest.query(dataQuery),
        countRequest.query(countQuery),
    ]);

    const total = countResult.recordset[0]?.total || 0;
    const totalPages = Math.max(1, Math.ceil(total / limitNum));

    new ApiResponse(
        200,
        {
            data: dataResult.recordset,
            pagination: {
                currentPage: pageNum,
                totalPages,
                total,
                limit: limitNum,
            },
        },
        "Gates fetched successfully"
    ).send(res);
});

const createGate = asyncHandler(async (req: Request, res: Response) => {
    const validation = validateGateInput(req.body || {});
    if (!validation.valid) {
        new ApiErrorResponse(400, validation.errors, validation.message).send(
            res
        );
        return;
    }

    const d = validation.data;
    const pool = await poolPromise;
    const maxResult = await pool
        .request()
        .query(`SELECT ISNULL(MAX(Gate_ID), 0) AS maxId FROM [Master_Gate]`);
    const nextId = Number(maxResult.recordset[0]?.maxId || 0) + 1;

    const insertSql = `
        INSERT INTO [Master_Gate] (
            SQL_MUID,
            SQL_MDTM,
            Agency_ID,
            Gate_ID,
            Gate_Code,
            Gate_Name,
            Gate_SN,
            Gate_Direction,
            IsActive
        ) VALUES (
            @SQL_MUID,
            @SQL_MDTM,
            @Agency_ID,
            @Gate_ID,
            @Gate_Code,
            @Gate_Name,
            @Gate_SN,
            @Gate_Direction,
            @IsActive
        )
    `;

    await executeWrite(insertSql, {
        SQL_MUID: req.user?.User_ID || 1,
        SQL_MDTM: new Date(),
        Agency_ID: d.Agency_ID || req.user?.Agency_ID || 1,
        Gate_ID: nextId,
        Gate_Code: d.Gate_Code,
        Gate_Name: d.Gate_Name,
        Gate_SN: d.Gate_SN,
        Gate_Direction: d.Gate_Direction,
        IsActive: d.IsActive ? 1 : 0,
    });

    new ApiResponse(
        201,
        { Gate_ID: nextId, Gate_Code: d.Gate_Code, Gate_Name: d.Gate_Name },
        "Gate registered successfully"
    ).send(res);
});

const updateGate = asyncHandler(async (req: Request, res: Response) => {
    const gateId = Number(req.params.id);
    if (!gateId || !Number.isInteger(gateId) || gateId < 1 || gateId > 32767) {
        new ApiErrorResponse(400, {}, "Valid Gate ID is required").send(res);
        return;
    }

    const validation = validateGateInput(req.body || {});
    if (!validation.valid) {
        new ApiErrorResponse(400, validation.errors, validation.message).send(
            res
        );
        return;
    }

    const d = validation.data;
    const superAdminUser = isSuperAdmin(req.user);
    const agencyIdClause = superAdminUser && d.Agency_ID ? "Agency_ID = @Agency_ID," : "";
    const updateSql = `
        UPDATE [Master_Gate]
        SET
            SQL_MUID = @SQL_MUID,
            SQL_MDTM = @SQL_MDTM,
            ${agencyIdClause}
            Gate_Code = @Gate_Code,
            Gate_Name = @Gate_Name,
            Gate_SN = @Gate_SN,
            Gate_Direction = @Gate_Direction,
            IsActive = @IsActive
        WHERE Gate_ID = @Gate_ID
    `;

    const params: Record<string, any> = {
        SQL_MUID: req.user?.User_ID || 1,
        SQL_MDTM: new Date(),
        Gate_ID: gateId,
        Gate_Code: d.Gate_Code,
        Gate_Name: d.Gate_Name,
        Gate_SN: d.Gate_SN,
        Gate_Direction: d.Gate_Direction,
        IsActive: d.IsActive ? 1 : 0,
    };
    if (superAdminUser && d.Agency_ID) {
        params.Agency_ID = d.Agency_ID;
    }

    await executeWrite(updateSql, params);

    new ApiResponse(
        200,
        { Gate_ID: gateId, Gate_Code: d.Gate_Code, Gate_Name: d.Gate_Name },
        "Gate updated successfully"
    ).send(res);
});

const getVehicles = asyncHandler(async (req: Request, res: Response) => {
    const pool = await poolPromise;
    const { pageNum, limitNum, offset, sortOrder } = getPagination(req.query);
    const agencyId = resolveAgencyFilter(req.user, req.query.agencyId);
    const sortBy = (req.query.sortBy as string) || "Vehicle_ID";
    const search = ((req.query.search as string) || "").trim();

    const sortableColumns: Record<string, string> = {
        Vehicle_ID: "Vehicle_ID",
        Vehicle_Code: "Vehicle_Code",
        Vehicle_Type: "Vehicle_Type",
        Vehicle_Order_Index: "Vehicle_Order_Index",
        Free_Time: "Free_Time",
        First_Slot_Time: "First_Slot_Time",
        First_Slot_Charge: "First_Slot_Charge",
        Second_Slot_Time: "Second_Slot_Time",
        Second_Slot_Charge: "Second_Slot_Charge",
        Topup_Time: "Topup_Time",
        Topup_Charge: "Topup_Charge",
        Night_Time: "Night_Time",
        Night_Charge: "Night_Charge",
        IsActive: "IsActive",
    };

    const validatedSortBy = sortableColumns[sortBy] || "Vehicle_ID";
    const agencyWhere = agencyCondition("Agency_ID", agencyId, { prefix: "WHERE" });
    const searchClause = search
        ? " AND (Vehicle_Code LIKE @search OR Vehicle_Type LIKE @search)"
        : "";

    const dataQuery = `
        SELECT
            SrNo,
            Agency_ID,
            Vehicle_ID,
            Vehicle_Code,
            Vehicle_Type,
            Vehicle_Icon,
            Vehicle_Order_Index,
            Vehicle_Number_Ask,
            Mobile_No_Ask,
            Transporter_Name_Ask,
            Remark_Ask,
            Free_Time,
            First_Slot_Time,
            First_Slot_Charge,
            Second_Slot_Time,
            Second_Slot_Charge,
            Topup_Bit,
            Topup_Time,
            Topup_Charge,
            Night_Bit,
            Night_Time,
            Night_Charge,
            IsActive
        FROM [Master_Vehicle]
        ${agencyWhere}${searchClause}
        ORDER BY ${validatedSortBy} ${sortOrder}
        OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
    `;

    const countQuery = `
        SELECT COUNT(*) AS total
        FROM [Master_Vehicle]
        ${agencyWhere}${searchClause}
    `;

    const dataRequest = pool
        .request()
        .input("offset", offset)
        .input("limit", limitNum);
    const countRequest = pool.request();

    if (agencyId !== null) {
        dataRequest.input("agencyId", agencyId);
        countRequest.input("agencyId", agencyId);
    }

    if (search) {
        const searchPattern = `%${search}%`;
        dataRequest.input("search", searchPattern);
        countRequest.input("search", searchPattern);
    }

    const [dataResult, countResult] = await Promise.all([
        dataRequest.query(dataQuery),
        countRequest.query(countQuery),
    ]);

    const total = countResult.recordset[0]?.total || 0;
    const totalPages = Math.max(1, Math.ceil(total / limitNum));

    new ApiResponse(
        200,
        {
            data: dataResult.recordset,
            pagination: {
                currentPage: pageNum,
                totalPages,
                total,
                limit: limitNum,
            },
        },
        "Vehicles fetched successfully"
    ).send(res);
});

const createVehicle = asyncHandler(async (req: Request, res: Response) => {
    const validation = validateVehicleInput(req.body || {});
    if (!validation.valid) {
        new ApiErrorResponse(400, validation.errors, validation.message).send(
            res
        );
        return;
    }

    const d = validation.data;
    const pool = await poolPromise;
    const maxResult = await pool
        .request()
        .query(`SELECT ISNULL(MAX(Vehicle_ID), 0) AS maxId FROM [Master_Vehicle]`);
    const nextId = Number(maxResult.recordset[0]?.maxId || 0) + 1;

    const insertSql = `
        INSERT INTO [Master_Vehicle] (
            SQL_MUID,
            SQL_MDTM,
            Agency_ID,
            Vehicle_ID,
            Vehicle_Code,
            Vehicle_Type,
            Vehicle_Icon,
            Vehicle_Order_Index,
            Vehicle_Number_Ask,
            Mobile_No_Ask,
            Transporter_Name_Ask,
            Remark_Ask,
            Free_Time,
            First_Slot_Time,
            First_Slot_Charge,
            Second_Slot_Time,
            Second_Slot_Charge,
            Topup_Bit,
            Topup_Time,
            Topup_Charge,
            Night_Bit,
            Night_Time,
            Night_Charge,
            IsActive
        ) VALUES (
            @SQL_MUID,
            @SQL_MDTM,
            @Agency_ID,
            @Vehicle_ID,
            @Vehicle_Code,
            @Vehicle_Type,
            @Vehicle_Icon,
            @Vehicle_Order_Index,
            @Vehicle_Number_Ask,
            @Mobile_No_Ask,
            @Transporter_Name_Ask,
            @Remark_Ask,
            @Free_Time,
            @First_Slot_Time,
            @First_Slot_Charge,
            @Second_Slot_Time,
            @Second_Slot_Charge,
            @Topup_Bit,
            @Topup_Time,
            @Topup_Charge,
            @Night_Bit,
            @Night_Time,
            @Night_Charge,
            @IsActive
        )
    `;

    await executeWrite(insertSql, {
        SQL_MUID: req.user?.User_ID || 1,
        SQL_MDTM: new Date(),
        Agency_ID: d.Agency_ID || req.user?.Agency_ID || 1,
        Vehicle_ID: nextId,
        Vehicle_Code: d.Vehicle_Code,
        Vehicle_Type: d.Vehicle_Type,
        Vehicle_Icon: d.Vehicle_Icon ?? null,
        Vehicle_Order_Index: d.Vehicle_Order_Index,
        Vehicle_Number_Ask: d.Vehicle_Number_Ask ? 1 : 0,
        Mobile_No_Ask: d.Mobile_No_Ask ? 1 : 0,
        Transporter_Name_Ask: d.Transporter_Name_Ask ? 1 : 0,
        Remark_Ask: d.Remark_Ask ? 1 : 0,
        Free_Time: d.Free_Time,
        First_Slot_Time: d.First_Slot_Time,
        First_Slot_Charge: d.First_Slot_Charge,
        Second_Slot_Time: d.Second_Slot_Time,
        Second_Slot_Charge: d.Second_Slot_Charge,
        Topup_Bit: d.Topup_Bit ? 1 : 0,
        Topup_Time: d.Topup_Time,
        Topup_Charge: d.Topup_Charge,
        Night_Bit: d.Night_Bit ? 1 : 0,
        Night_Time: d.Night_Time,
        Night_Charge: d.Night_Charge,
        IsActive: d.IsActive ? 1 : 0,
    });

    new ApiResponse(
        201,
        { Vehicle_ID: nextId, Vehicle_Code: d.Vehicle_Code, Vehicle_Type: d.Vehicle_Type },
        "Vehicle registered successfully"
    ).send(res);
});

const updateVehicle = asyncHandler(async (req: Request, res: Response) => {
    const vehicleId = Number(req.params.id);
    if (!vehicleId || !Number.isInteger(vehicleId) || vehicleId < 1 || vehicleId > 32767) {
        new ApiErrorResponse(400, {}, "Valid Vehicle ID is required").send(res);
        return;
    }

    const validation = validateVehicleInput(req.body || {});
    if (!validation.valid) {
        new ApiErrorResponse(400, validation.errors, validation.message).send(
            res
        );
        return;
    }

    const d = validation.data;
    const iconSetClause =
        d.Vehicle_Icon === undefined ? "" : "Vehicle_Icon = @Vehicle_Icon,";

    const superAdminUser = isSuperAdmin(req.user);
    const agencyIdClause = superAdminUser && d.Agency_ID ? "Agency_ID = @Agency_ID," : "";
    const updateSql = `
        UPDATE [Master_Vehicle]
        SET
            SQL_MUID = @SQL_MUID,
            SQL_MDTM = @SQL_MDTM,
            ${agencyIdClause}
            Vehicle_Code = @Vehicle_Code,
            Vehicle_Type = @Vehicle_Type,
            ${iconSetClause}
            Vehicle_Order_Index = @Vehicle_Order_Index,
            Vehicle_Number_Ask = @Vehicle_Number_Ask,
            Mobile_No_Ask = @Mobile_No_Ask,
            Transporter_Name_Ask = @Transporter_Name_Ask,
            Remark_Ask = @Remark_Ask,
            Free_Time = @Free_Time,
            First_Slot_Time = @First_Slot_Time,
            First_Slot_Charge = @First_Slot_Charge,
            Second_Slot_Time = @Second_Slot_Time,
            Second_Slot_Charge = @Second_Slot_Charge,
            Topup_Bit = @Topup_Bit,
            Topup_Time = @Topup_Time,
            Topup_Charge = @Topup_Charge,
            Night_Bit = @Night_Bit,
            Night_Time = @Night_Time,
            Night_Charge = @Night_Charge,
            IsActive = @IsActive
        WHERE Vehicle_ID = @Vehicle_ID
    `;

    const params: Record<string, any> = {
        SQL_MUID: req.user?.User_ID || 1,
        SQL_MDTM: new Date(),
        Vehicle_ID: vehicleId,
        Vehicle_Code: d.Vehicle_Code,
        Vehicle_Type: d.Vehicle_Type,
        Vehicle_Order_Index: d.Vehicle_Order_Index,
        Vehicle_Number_Ask: d.Vehicle_Number_Ask ? 1 : 0,
        Mobile_No_Ask: d.Mobile_No_Ask ? 1 : 0,
        Transporter_Name_Ask: d.Transporter_Name_Ask ? 1 : 0,
        Remark_Ask: d.Remark_Ask ? 1 : 0,
        Free_Time: d.Free_Time,
        First_Slot_Time: d.First_Slot_Time,
        First_Slot_Charge: d.First_Slot_Charge,
        Second_Slot_Time: d.Second_Slot_Time,
        Second_Slot_Charge: d.Second_Slot_Charge,
        Topup_Bit: d.Topup_Bit ? 1 : 0,
        Topup_Time: d.Topup_Time,
        Topup_Charge: d.Topup_Charge,
        Night_Bit: d.Night_Bit ? 1 : 0,
        Night_Time: d.Night_Time,
        Night_Charge: d.Night_Charge,
        IsActive: d.IsActive ? 1 : 0,
    };

    if (d.Vehicle_Icon !== undefined) {
        params.Vehicle_Icon = d.Vehicle_Icon;
    }
    if (superAdminUser && d.Agency_ID) {
        params.Agency_ID = d.Agency_ID;
    }

    await executeWrite(updateSql, params);

    new ApiResponse(
        200,
        { Vehicle_ID: vehicleId, Vehicle_Code: d.Vehicle_Code, Vehicle_Type: d.Vehicle_Type },
        "Vehicle updated successfully"
    ).send(res);
});

const toggleVehicleStatus = asyncHandler(async (req: Request, res: Response) => {
    const vehicleId = Number(req.params.id);
    if (!vehicleId) {
        new ApiErrorResponse(400, {}, "Valid Vehicle ID is required").send(res);
        return;
    }

    const { IsActive } = req.body;
    const updateSql = `
        UPDATE [Master_Vehicle]
        SET
            SQL_MUID = @SQL_MUID,
            SQL_MDTM = @SQL_MDTM,
            IsActive = @IsActive
        WHERE Vehicle_ID = @Vehicle_ID
    `;

    await executeWrite(updateSql, {
        SQL_MUID: req.user?.User_ID || 1,
        SQL_MDTM: new Date(),
        IsActive: IsActive ? 1 : 0,
        Vehicle_ID: vehicleId,
    });

    new ApiResponse(
        200,
        { Vehicle_ID: vehicleId, IsActive: Boolean(IsActive) },
        "Vehicle status updated successfully"
    ).send(res);
});

const getUsers = asyncHandler(async (req: Request, res: Response) => {
    const pool = await poolPromise;
    const { pageNum, limitNum, offset, sortOrder } = getPagination(req.query);
    const agencyId = resolveAgencyFilter(req.user, req.query.agencyId);
    const sortBy = (req.query.sortBy as string) || "User_ID";
    const search = ((req.query.search as string) || "").trim();
    const userTypeParam = ((req.query.userType as string) ?? "").trim();
    const hasUserTypeFilter =
        userTypeParam !== "" &&
        userTypeParam !== "all" &&
        !Number.isNaN(Number(userTypeParam));

    const sortableColumns: Record<string, string> = {
        User_ID: "u.User_ID",
        User_Name: "u.User_Name",
        User_LoginID: "u.User_LoginID",
        User_Rights: "ut.User_Rights",
        User_Mobile_No: "u.User_Mobile_No",
        User_Joining_Date: "u.User_Joining_Date",
        IsActive: "u.IsActive",
    };

    const validatedSortBy = sortableColumns[sortBy] || "u.User_ID";
    const agencyClause = agencyCondition("u.Agency_ID", agencyId, { prefix: "AND" });
    const searchClause = search
        ? " AND (u.User_Name LIKE @search OR u.User_LoginID LIKE @search OR u.User_Mobile_No LIKE @search OR u.User_ID_Proof_No LIKE @search)"
        : "";
    const userTypeClause = hasUserTypeFilter
        ? " AND u.User_Type = @userType"
        : "";

    const dataQuery = `
        SELECT
            u.SrNo,
            u.Agency_ID,
            u.User_ID,
            u.User_Type,
            ut.User_Rights,
            u.User_Name,
            u.User_LoginID,
            u.User_Address,
            u.User_Mobile_No,
            u.User_ID_Proof_No,
            u.User_DoB,
            u.User_Joining_Date,
            u.User_Image,
            u.User_ID_Proof_Image,
            u.IsActive
        FROM [Master_User] u
        LEFT JOIN [Master_User_Type] ut ON u.User_Type = ut.User_Type
        WHERE u.User_Type <> ${SUPERADMIN_USER_TYPE}${agencyClause}${searchClause}${userTypeClause}
        ORDER BY ${validatedSortBy} ${sortOrder}
        OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
    `;

    const countQuery = `
        SELECT COUNT(*) AS total
        FROM [Master_User] u
        WHERE u.User_Type <> ${SUPERADMIN_USER_TYPE}${agencyClause}${searchClause}${userTypeClause}
    `;

    const dataRequest = pool
        .request()
        .input("offset", offset)
        .input("limit", limitNum);
    const countRequest = pool.request();

    if (agencyId !== null) {
        dataRequest.input("agencyId", agencyId);
        countRequest.input("agencyId", agencyId);
    }

    if (search) {
        const searchPattern = `%${search}%`;
        dataRequest.input("search", searchPattern);
        countRequest.input("search", searchPattern);
    }

    if (hasUserTypeFilter) {
        const userTypeVal = Number(userTypeParam);
        dataRequest.input("userType", userTypeVal);
        countRequest.input("userType", userTypeVal);
    }

    const [dataResult, countResult] = await Promise.all([
        dataRequest.query(dataQuery),
        countRequest.query(countQuery),
    ]);

    const total = countResult.recordset[0]?.total || 0;
    const totalPages = Math.max(1, Math.ceil(total / limitNum));

    new ApiResponse(
        200,
        {
            data: dataResult.recordset,
            pagination: {
                currentPage: pageNum,
                totalPages,
                total,
                limit: limitNum,
            },
        },
        "Users fetched successfully"
    ).send(res);
});

const createUser = asyncHandler(async (req: Request, res: Response) => {
    const validation = validateUserInput(req.body || {}, { isUpdate: false });
    if (!validation.valid) {
        new ApiErrorResponse(400, validation.errors, validation.message).send(
            res
        );
        return;
    }

    const d = validation.data;
    if (Number(d.User_Type) === 7) {
        new ApiErrorResponse(
            403,
            {},
            "Superadmin user cannot be created from the GUI"
        ).send(res);
        return;
    }

    const pool = await poolPromise;
    const maxResult = await pool
        .request()
        .query(`SELECT ISNULL(MAX(User_ID), 0) AS maxId FROM [Master_User]`);
    const nextId = Number(maxResult.recordset[0]?.maxId || 0) + 1;

    const todayStr = new Date().toISOString().split("T")[0]!;
    const dob = d.User_DoB || new Date("1990-01-01");
    const joiningDate = d.User_Joining_Date || new Date(todayStr);

    const insertSql = `
        INSERT INTO [Master_User] (
            SQL_MUID,
            SQL_MDTM,
            Agency_ID,
            User_ID,
            User_Type,
            User_Name,
            User_LoginID,
            User_Password,
            User_Address,
            User_Mobile_No,
            User_ID_Proof_No,
            User_DoB,
            User_Joining_Date,
            User_Image,
            User_ID_Proof_Image,
            IsActive
        ) VALUES (
            @SQL_MUID,
            @SQL_MDTM,
            @Agency_ID,
            @User_ID,
            @User_Type,
            @User_Name,
            @User_LoginID,
            @User_Password,
            @User_Address,
            @User_Mobile_No,
            @User_ID_Proof_No,
            @User_DoB,
            @User_Joining_Date,
            @User_Image,
            @User_ID_Proof_Image,
            @IsActive
        )
    `;

    await executeWrite(insertSql, {
        SQL_MUID: req.user?.User_ID || 1,
        SQL_MDTM: new Date(),
        Agency_ID: d.Agency_ID || req.user?.Agency_ID || 1,
        User_ID: nextId,
        User_Type: d.User_Type,
        User_Name: d.User_Name,
        User_LoginID: d.User_LoginID,
        User_Password: d.User_Password,
        User_Address: d.User_Address,
        User_Mobile_No: d.User_Mobile_No,
        User_ID_Proof_No: d.User_ID_Proof_No,
        User_DoB: dob,
        User_Joining_Date: joiningDate,
        User_Image: d.User_Image ?? null,
        User_ID_Proof_Image: d.User_ID_Proof_Image ?? null,
        IsActive: d.IsActive ? 1 : 0,
    });

    new ApiResponse(
        201,
        { User_ID: nextId, User_Name: d.User_Name, User_LoginID: d.User_LoginID },
        "User registered successfully"
    ).send(res);
});

const updateUser = asyncHandler(async (req: Request, res: Response) => {
    const userId = Number(req.params.id);
    if (!userId || !Number.isInteger(userId) || userId < 1 || userId > 32767) {
        new ApiErrorResponse(400, {}, "Valid User ID is required").send(res);
        return;
    }

    const validation = validateUserInput(req.body || {}, { isUpdate: true });
    if (!validation.valid) {
        new ApiErrorResponse(400, validation.errors, validation.message).send(
            res
        );
        return;
    }

    const d = validation.data;
    if (Number(d.User_Type) === 7) {
        new ApiErrorResponse(
            403,
            {},
            "Superadmin user type cannot be assigned from the GUI"
        ).send(res);
        return;
    }

    const pool = await poolPromise;
    const existingResult = await pool
        .request()
        .input("User_ID", userId)
        .query(`SELECT User_Type FROM [Master_User] WHERE User_ID = @User_ID`);
    if (Number(existingResult.recordset[0]?.User_Type) === 7) {
        new ApiErrorResponse(
            403,
            {},
            "Superadmin user cannot be modified from the GUI"
        ).send(res);
        return;
    }

    const todayStr = new Date().toISOString().split("T")[0]!;
    const dob = d.User_DoB || new Date("1990-01-01");
    const joiningDate = d.User_Joining_Date || new Date(todayStr);

    const hasPassword = Boolean(d.User_Password);
    const passwordSetClause = hasPassword
        ? "User_Password = @User_Password,"
        : "";

    const userImageSetClause =
        d.User_Image === undefined ? "" : "User_Image = @User_Image,";
    const idProofImageSetClause =
        d.User_ID_Proof_Image === undefined
            ? ""
            : "User_ID_Proof_Image = @User_ID_Proof_Image,";

    const superAdminUser = isSuperAdmin(req.user);
    const agencyIdClause = superAdminUser && d.Agency_ID ? "Agency_ID = @Agency_ID," : "";
    const updateSql = `
        UPDATE [Master_User]
        SET
            SQL_MUID = @SQL_MUID,
            SQL_MDTM = @SQL_MDTM,
            ${agencyIdClause}
            User_Type = @User_Type,
            User_Name = @User_Name,
            User_LoginID = @User_LoginID,
            ${passwordSetClause}
            User_Address = @User_Address,
            User_Mobile_No = @User_Mobile_No,
            User_ID_Proof_No = @User_ID_Proof_No,
            User_DoB = @User_DoB,
            User_Joining_Date = @User_Joining_Date,
            ${userImageSetClause}
            ${idProofImageSetClause}
            IsActive = @IsActive
        WHERE User_ID = @User_ID
    `;

    const params: Record<string, any> = {
        SQL_MUID: req.user?.User_ID || 1,
        SQL_MDTM: new Date(),
        User_ID: userId,
        User_Type: d.User_Type,
        User_Name: d.User_Name,
        User_LoginID: d.User_LoginID,
        User_Address: d.User_Address,
        User_Mobile_No: d.User_Mobile_No,
        User_ID_Proof_No: d.User_ID_Proof_No,
        User_DoB: dob,
        User_Joining_Date: joiningDate,
        IsActive: d.IsActive ? 1 : 0,
    };

    if (hasPassword) {
        params.User_Password = d.User_Password;
    }
    if (d.User_Image !== undefined) {
        params.User_Image = d.User_Image;
    }
    if (d.User_ID_Proof_Image !== undefined) {
        params.User_ID_Proof_Image = d.User_ID_Proof_Image;
    }
    if (superAdminUser && d.Agency_ID) {
        params.Agency_ID = d.Agency_ID;
    }

    await executeWrite(updateSql, params);

    new ApiResponse(
        200,
        { User_ID: userId, User_Name: d.User_Name, User_LoginID: d.User_LoginID },
        "User updated successfully"
    ).send(res);
});

const getUserTypes = asyncHandler(async (req: Request, res: Response) => {
    const pool = await poolPromise;
    const result = await pool
        .request()
        .query(
            `SELECT User_Type, User_Rights, IsActive FROM [Master_User_Type] WHERE IsActive = 1 AND User_Type <> 7 ORDER BY User_Type ASC`
        );

    new ApiResponse(
        200,
        result.recordset,
        "User types fetched successfully"
    ).send(res);
});

const downloadAgencyMasters = asyncHandler(async (req: Request, res: Response) => {
    const agencyId = Number(req.params.id);
    if (!agencyId || !Number.isInteger(agencyId) || agencyId < 1 || agencyId > 255) {
        new ApiErrorResponse(400, {}, "Valid Agency ID is required").send(res);
        return;
    }

    if (!isSuperAdmin(req.user) && agencyId !== Number(req.user?.Agency_ID)) {
        new ApiErrorResponse(
            403,
            {},
            "You can only download master files for your own agency"
        ).send(res);
        return;
    }

    const pool = await poolPromise;
    const [agencyRes, gatesRes, vehiclesRes, usersRes] = await Promise.all([
        pool
            .request()
            .input("agencyId", agencyId)
            .query(`SELECT * FROM [Master_Agency] WHERE Agency_ID = @agencyId`),
        pool
            .request()
            .input("agencyId", agencyId)
            .query(
                `SELECT * FROM [Master_Gate] WHERE Agency_ID = @agencyId AND IsActive = 1 ORDER BY Gate_ID ASC`
            ),
        pool
            .request()
            .input("agencyId", agencyId)
            .query(
                `SELECT * FROM [Master_Vehicle] WHERE Agency_ID = @agencyId AND IsActive = 1 ORDER BY Vehicle_Order_Index ASC, Vehicle_ID ASC`
            ),
        pool
            .request()
            .input("agencyId", agencyId)
            .query(
                `SELECT * FROM [Master_User] WHERE Agency_ID = @agencyId AND IsActive = 1 AND (User_Type = 4 OR User_Type = 5) ORDER BY User_Type ASC, User_Name ASC`
            ),
    ]);

    if (agencyRes.recordset.length === 0) {
        new ApiErrorResponse(404, {}, "Agency not found").send(res);
        return;
    }

    const agency = agencyRes.recordset[0];
    const zipBuffer = generateAgencyMastersZip({
        agency,
        gates: gatesRes.recordset,
        vehicles: vehiclesRes.recordset,
        users: usersRes.recordset,
    });

    const safeName = String(agency.Agency_Name || `Agency_${agencyId}`)
        .replace(/[^a-zA-Z0-9_-]+/g, "_")
        .replace(/^_+|_+$/g, "");
    const fileName = `${safeName || `Agency_${agencyId}`}_Masters.zip`;

    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    res.setHeader("Content-Length", String(zipBuffer.length));
    res.status(200).send(zipBuffer);
});

export {
    getAgencies,
    createAgency,
    updateAgency,
    downloadAgencyMasters,
    getComputers,
    createComputer,
    updateComputer,
    getGates,
    createGate,
    updateGate,
    getVehicles,
    createVehicle,
    updateVehicle,
    toggleVehicleStatus,
    getUsers,
    createUser,
    updateUser,
    getUserTypes,
};
