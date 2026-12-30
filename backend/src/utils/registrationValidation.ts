export const MAX_USER_IMAGE_BYTES = 20 * 1024;
export const MAX_ID_PROOF_IMAGE_BYTES = 100 * 1024;
export const MAX_VEHICLE_ICON_BYTES = 20 * 1024;

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)(:([0-5]\d))?$/;

export type ValidationResult<T> =
    | { valid: true; data: T }
    | { valid: false; message: string; errors: Record<string, string> };

class FieldValidator {
    public errors: Record<string, string> = {};

    private addError(field: string, message: string) {
        if (!this.errors[field]) {
            this.errors[field] = message;
        }
    }

    public requiredString(
        field: string,
        label: string,
        value: unknown,
        minLen: number,
        maxLen: number
    ): string {
        if (value === null || value === undefined) {
            this.addError(field, `${label} is required`);
            return "";
        }
        const str = String(value).trim();
        if (str.length < minLen) {
            this.addError(
                field,
                minLen === 1
                    ? `${label} is required`
                    : `${label} must be at least ${minLen} characters`
            );
            return str;
        }
        if (str.length > maxLen) {
            this.addError(
                field,
                `${label} must not exceed ${maxLen} characters`
            );
        }
        return str;
    }

    public optionalString(
        field: string,
        label: string,
        value: unknown,
        maxLen: number,
        trim = true
    ): string | null {
        if (value === null || value === undefined) return null;
        const raw = String(value);
        const str = trim ? raw.trim() : raw;
        if (!str) return null;
        if (str.length > maxLen) {
            this.addError(
                field,
                `${label} must not exceed ${maxLen} characters`
            );
        }
        return str;
    }

    public optionalUuid(
        field: string,
        label: string,
        value: unknown
    ): string | null {
        const str = this.optionalString(field, label, value, 36);
        if (!str) return null;
        if (!UUID_REGEX.test(str)) {
            this.addError(field, `${label} must be a valid 36-character UUID`);
        }
        return str;
    }

    public number(
        field: string,
        label: string,
        value: unknown,
        options: {
            min: number;
            max: number;
            integer?: boolean;
            maxDecimals?: number;
            required?: boolean;
            defaultValue?: number;
        }
    ): number {
        const {
            min,
            max,
            integer = false,
            maxDecimals,
            required = false,
            defaultValue = min,
        } = options;

        if (value === null || value === undefined || String(value).trim() === "") {
            if (required) {
                this.addError(field, `${label} is required`);
            }
            return defaultValue;
        }

        const num = Number(value);
        if (!Number.isFinite(num)) {
            this.addError(field, `${label} must be a valid number`);
            return defaultValue;
        }

        if (integer && !Number.isInteger(num)) {
            this.addError(field, `${label} must be a whole number`);
            return num;
        }

        if (num < min || num > max) {
            this.addError(field, `${label} must be between ${min} and ${max}`);
            return num;
        }

        if (maxDecimals !== undefined) {
            const parts = String(value).trim().split(".");
            if (parts[1] && parts[1].length > maxDecimals) {
                this.addError(
                    field,
                    `${label} can have at most ${maxDecimals} decimal places`
                );
            }
        }

        return num;
    }

    public optionalInteger(
        field: string,
        label: string,
        value: unknown,
        min: number,
        max: number
    ): number | null {
        if (value === null || value === undefined || String(value).trim() === "") {
            return null;
        }
        return this.number(field, label, value, {
            min,
            max,
            integer: true,
        });
    }

    public enumNumber(
        field: string,
        label: string,
        value: unknown,
        allowed: number[],
        defaultValue: number
    ): number {
        if (value === null || value === undefined || String(value).trim() === "") {
            return defaultValue;
        }
        const num = Number(value);
        if (!Number.isInteger(num) || !allowed.includes(num)) {
            this.addError(
                field,
                `${label} must be one of: ${allowed.join(", ")}`
            );
            return defaultValue;
        }
        return num;
    }

    public optionalDate(
        field: string,
        label: string,
        value: unknown
    ): Date | null {
        if (value === null || value === undefined || String(value).trim() === "") {
            return null;
        }
        const str = String(value).trim();
        const datePart = DATE_REGEX.test(str) ? str : str.slice(0, 10);
        if (!DATE_REGEX.test(datePart)) {
            this.addError(field, `${label} must be a valid date (YYYY-MM-DD)`);
            return null;
        }
        const parsed = new Date(`${datePart}T00:00:00.000Z`);
        if (
            Number.isNaN(parsed.getTime()) ||
            parsed.toISOString().slice(0, 10) !== datePart
        ) {
            this.addError(field, `${label} must be a valid date`);
            return null;
        }
        return parsed;
    }

    public time(
        field: string,
        label: string,
        value: unknown,
        defaultValue = "00:00:00"
    ): string {
        if (value === null || value === undefined || String(value).trim() === "") {
            return defaultValue;
        }
        const str = String(value).trim();
        if (!TIME_REGEX.test(str)) {
            this.addError(
                field,
                `${label} must be a valid time between 00:00 and 23:59`
            );
            return defaultValue;
        }
        return str.length === 5 ? `${str}:00` : str;
    }

    public imageBuffer(
        field: string,
        label: string,
        value: unknown,
        maxBytes: number
    ): Buffer | null | undefined {
        if (value === undefined) return undefined;
        if (value === null || value === "") return null;
        if (typeof value !== "string") {
            this.addError(field, `${label} must be a valid image`);
            return null;
        }
        const cleaned = value.includes(",") ? value.split(",")[1] || "" : value;
        if (!cleaned.trim()) return null;
        const buf = Buffer.from(cleaned, "base64");
        if (buf.length > maxBytes) {
            this.addError(
                field,
                `${label} size must not exceed ${Math.round(maxBytes / 1024)} KB`
            );
            return null;
        }
        return buf;
    }

    public finalize<T>(data: T): ValidationResult<T> {
        const firstError = Object.values(this.errors)[0];
        if (firstError) {
            return {
                valid: false,
                message: firstError,
                errors: this.errors,
            };
        }
        return { valid: true, data };
    }
}

export const parseIconBuffer = (icon: unknown): Buffer | null => {
    if (!icon || typeof icon !== "string") return null;
    const cleaned = icon.includes(",") ? icon.split(",")[1] || "" : icon;
    if (!cleaned.trim()) return null;
    return Buffer.from(cleaned, "base64");
};

export interface ValidatedAgencyData {
    Agency_Name: string;
    License_Key: string | null;
    License_Validity: Date | null;
    Registration_Date: Date | null;
    Desktop_App_Version: number;
    V3_App_Version: number;
    Working_Mode: boolean;
    Offline_Data_Limit: number;
    GPRS_IP_Address: string | null;
    GPRS_Port: number | null;
    GPRS_APN: string | null;
    Ticket_Type: number;
    Entry_Print: boolean;
    Search_Bit: boolean;
    Vehicle_No_Format_Bit: boolean;
    Agency_Address: string;
    Agency_Phone_No: string;
    Agency_Fax_No: string | null;
    Agency_Email: string;
    Agency_Website: string | null;
    SMTP_Email: string | null;
    SMTP_Password: string | null;
    SMTP_Host: string | null;
    SMTP_Port: number;
    CIN_No: string | null;
    PAN_No: string | null;
    GST_No: string | null;
    C_GST: number;
    S_GST: number;
    Receipt_Header_1: string | null;
    Receipt_Header_2: string | null;
    Receipt_Header_3: string | null;
    Receipt_Header_4: string | null;
    Receipt_Footer_1: string | null;
    Receipt_Footer_2: string | null;
    Receipt_Footer_3: string | null;
    Receipt_Footer_4: string | null;
    IsActive: boolean;
}

export const validateAgencyInput = (
    body: Record<string, any>
): ValidationResult<ValidatedAgencyData> => {
    const v = new FieldValidator();
    const workingMode = Boolean(body?.Working_Mode ?? true);

    const data: ValidatedAgencyData = {
        Agency_Name: v.requiredString(
            "Agency_Name",
            "Agency Name",
            body?.Agency_Name,
            1,
            50
        ),
        Agency_Address: v.requiredString(
            "Agency_Address",
            "Agency Address",
            body?.Agency_Address,
            1,
            150
        ),
        Agency_Phone_No: v.requiredString(
            "Agency_Phone_No",
            "Phone No.",
            body?.Agency_Phone_No,
            1,
            25
        ),
        Agency_Fax_No: v.optionalString(
            "Agency_Fax_No",
            "Fax No.",
            body?.Agency_Fax_No,
            25
        ),
        Agency_Email: v.requiredString(
            "Agency_Email",
            "Email",
            body?.Agency_Email,
            1,
            40
        ),
        Agency_Website: v.optionalString(
            "Agency_Website",
            "Website",
            body?.Agency_Website,
            40
        ),
        License_Key: v.optionalUuid(
            "License_Key",
            "License Key",
            body?.License_Key
        ),
        License_Validity: v.optionalDate(
            "License_Validity",
            "License Validity",
            body?.License_Validity
        ),
        Registration_Date: v.optionalDate(
            "Registration_Date",
            "Registration Date",
            body?.Registration_Date
        ),
        Desktop_App_Version: v.number(
            "Desktop_App_Version",
            "Desktop App Version",
            body?.Desktop_App_Version,
            { min: 0, max: 99.99, maxDecimals: 2, defaultValue: 1.0 }
        ),
        V3_App_Version: v.number(
            "V3_App_Version",
            "V3 HHT App Version",
            body?.V3_App_Version,
            { min: 0, max: 99.99, maxDecimals: 2, defaultValue: 1.0 }
        ),
        Working_Mode: workingMode,
        Offline_Data_Limit: workingMode
            ? 0
            : v.number(
                  "Offline_Data_Limit",
                  "Offline Data Limit",
                  body?.Offline_Data_Limit,
                  { min: 0, max: 32767, integer: true, defaultValue: 0 }
              ),
        GPRS_IP_Address: v.optionalString(
            "GPRS_IP_Address",
            "IP Address",
            body?.GPRS_IP_Address,
            15
        ),
        GPRS_Port: v.optionalInteger(
            "GPRS_Port",
            "GPRS Port",
            body?.GPRS_Port,
            0,
            65535
        ),
        GPRS_APN: v.optionalString(
            "GPRS_APN",
            "GPRS APN",
            body?.GPRS_APN,
            25
        ),
        Ticket_Type: v.enumNumber(
            "Ticket_Type",
            "Ticket Type",
            body?.Ticket_Type,
            [0, 1, 2],
            0
        ),
        Entry_Print: Boolean(body?.Entry_Print ?? true),
        Search_Bit: Boolean(body?.Search_Bit ?? false),
        Vehicle_No_Format_Bit: Boolean(body?.Vehicle_No_Format_Bit ?? false),
        SMTP_Email: v.optionalString(
            "SMTP_Email",
            "SMTP Email",
            body?.SMTP_Email,
            40
        ),
        SMTP_Password: v.optionalString(
            "SMTP_Password",
            "SMTP Password",
            body?.SMTP_Password,
            25,
            false
        ),
        SMTP_Host: v.optionalString(
            "SMTP_Host",
            "SMTP Host",
            body?.SMTP_Host,
            25
        ),
        SMTP_Port: v.number("SMTP_Port", "SMTP Port", body?.SMTP_Port, {
            min: 0,
            max: 65535,
            integer: true,
            defaultValue: 0,
        }),
        CIN_No: v.optionalString("CIN_No", "CIN No.", body?.CIN_No, 25),
        PAN_No: v.optionalString("PAN_No", "PAN No.", body?.PAN_No, 10),
        GST_No: v.optionalString("GST_No", "GST No.", body?.GST_No, 15),
        C_GST: v.number("C_GST", "C_GST (%)", body?.C_GST, {
            min: 0,
            max: 99.99,
            maxDecimals: 2,
            defaultValue: 0,
        }),
        S_GST: v.number("S_GST", "S_GST (%)", body?.S_GST, {
            min: 0,
            max: 99.99,
            maxDecimals: 2,
            defaultValue: 0,
        }),
        Receipt_Header_1: v.optionalString(
            "Receipt_Header_1",
            "Receipt Header 1",
            body?.Receipt_Header_1,
            23
        ),
        Receipt_Header_2: v.optionalString(
            "Receipt_Header_2",
            "Receipt Header 2",
            body?.Receipt_Header_2,
            23
        ),
        Receipt_Header_3: v.optionalString(
            "Receipt_Header_3",
            "Receipt Header 3",
            body?.Receipt_Header_3,
            46
        ),
        Receipt_Header_4: v.optionalString(
            "Receipt_Header_4",
            "Receipt Header 4",
            body?.Receipt_Header_4,
            46
        ),
        Receipt_Footer_1: v.optionalString(
            "Receipt_Footer_1",
            "Receipt Footer 1",
            body?.Receipt_Footer_1,
            23
        ),
        Receipt_Footer_2: v.optionalString(
            "Receipt_Footer_2",
            "Receipt Footer 2",
            body?.Receipt_Footer_2,
            23
        ),
        Receipt_Footer_3: v.optionalString(
            "Receipt_Footer_3",
            "Receipt Footer 3",
            body?.Receipt_Footer_3,
            46
        ),
        Receipt_Footer_4: v.optionalString(
            "Receipt_Footer_4",
            "Receipt Footer 4",
            body?.Receipt_Footer_4,
            46
        ),
        IsActive: Boolean(body?.IsActive ?? true),
    };

    return v.finalize(data);
};

export interface ValidatedComputerData {
    Computer_Code: string;
    Computer_SN: string;
    Agency_ID: number | null;
    IsActive: boolean;
}

export const validateComputerInput = (
    body: Record<string, any>
): ValidationResult<ValidatedComputerData> => {
    const v = new FieldValidator();
    const data: ValidatedComputerData = {
        Computer_Code: v.requiredString(
            "Computer_Code",
            "Computer Code",
            body?.Computer_Code,
            1,
            7
        ),
        Computer_SN: v.requiredString(
            "Computer_SN",
            "Computer S/N",
            body?.Computer_SN,
            1,
            36
        ),
        Agency_ID: v.optionalInteger(
            "Agency_ID",
            "Agency ID",
            body?.Agency_ID,
            1,
            255
        ),
        IsActive: Boolean(body?.IsActive ?? true),
    };
    return v.finalize(data);
};

export interface ValidatedGateData {
    Gate_Code: string;
    Gate_Name: string;
    Gate_SN: string;
    Gate_Direction: number;
    Agency_ID: number | null;
    IsActive: boolean;
}

export const validateGateInput = (
    body: Record<string, any>
): ValidationResult<ValidatedGateData> => {
    const v = new FieldValidator();
    const data: ValidatedGateData = {
        Gate_Code: v.requiredString(
            "Gate_Code",
            "Gate Code",
            body?.Gate_Code,
            1,
            3
        ),
        Gate_Name: v.requiredString(
            "Gate_Name",
            "Gate Name",
            body?.Gate_Name,
            1,
            25
        ),
        Gate_SN: v.requiredString(
            "Gate_SN",
            "Gate S/N",
            body?.Gate_SN,
            1,
            15
        ),
        Gate_Direction: v.enumNumber(
            "Gate_Direction",
            "Gate Direction",
            body?.Gate_Direction,
            [0, 1, 2],
            0
        ),
        Agency_ID: v.optionalInteger(
            "Agency_ID",
            "Agency ID",
            body?.Agency_ID,
            1,
            255
        ),
        IsActive: Boolean(body?.IsActive ?? true),
    };
    return v.finalize(data);
};

export interface ValidatedVehicleData {
    Vehicle_Code: string;
    Vehicle_Type: string;
    Vehicle_Icon: Buffer | null | undefined;
    Vehicle_Order_Index: number;
    Vehicle_Number_Ask: boolean;
    Mobile_No_Ask: boolean;
    Transporter_Name_Ask: boolean;
    Remark_Ask: boolean;
    Free_Time: number;
    First_Slot_Time: number;
    First_Slot_Charge: number;
    Second_Slot_Time: number;
    Second_Slot_Charge: number;
    Topup_Bit: boolean;
    Topup_Time: number;
    Topup_Charge: number;
    Night_Bit: boolean;
    Night_Time: string;
    Night_Charge: number;
    Agency_ID: number | null;
    IsActive: boolean;
}

export const validateVehicleInput = (
    body: Record<string, any>
): ValidationResult<ValidatedVehicleData> => {
    const v = new FieldValidator();
    const topupBit = Boolean(body?.Topup_Bit ?? false);
    const nightBit = Boolean(body?.Night_Bit ?? false);

    const data: ValidatedVehicleData = {
        Vehicle_Code: v.requiredString(
            "Vehicle_Code",
            "Vehicle Code",
            body?.Vehicle_Code,
            1,
            3
        ),
        Vehicle_Type: v.requiredString(
            "Vehicle_Type",
            "Vehicle Type",
            body?.Vehicle_Type,
            1,
            25
        ),
        Vehicle_Icon: v.imageBuffer(
            "Vehicle_Icon",
            "Vehicle icon",
            body?.Vehicle_Icon,
            MAX_VEHICLE_ICON_BYTES
        ),
        Vehicle_Order_Index: v.number(
            "Vehicle_Order_Index",
            "Order Index",
            body?.Vehicle_Order_Index,
            { min: 1, max: 255, integer: true, defaultValue: 1 }
        ),
        Vehicle_Number_Ask: Boolean(body?.Vehicle_Number_Ask ?? false),
        Mobile_No_Ask: Boolean(body?.Mobile_No_Ask ?? false),
        Transporter_Name_Ask: Boolean(body?.Transporter_Name_Ask ?? false),
        Remark_Ask: Boolean(body?.Remark_Ask ?? false),
        Free_Time: v.number("Free_Time", "First Free Time", body?.Free_Time, {
            min: 0,
            max: 255,
            integer: true,
            defaultValue: 0,
        }),
        First_Slot_Time: v.number(
            "First_Slot_Time",
            "First Slot Time",
            body?.First_Slot_Time,
            { min: 0, max: 32767, integer: true, defaultValue: 0 }
        ),
        First_Slot_Charge: v.number(
            "First_Slot_Charge",
            "First Slot Charge",
            body?.First_Slot_Charge,
            { min: 0, max: 32767, integer: true, defaultValue: 0 }
        ),
        Second_Slot_Time: v.number(
            "Second_Slot_Time",
            "Second Slot Time",
            body?.Second_Slot_Time,
            { min: 0, max: 32767, integer: true, defaultValue: 0 }
        ),
        Second_Slot_Charge: v.number(
            "Second_Slot_Charge",
            "Second Slot Charge",
            body?.Second_Slot_Charge,
            { min: 0, max: 32767, integer: true, defaultValue: 0 }
        ),
        Topup_Bit: topupBit,
        Topup_Time: topupBit
            ? v.number("Topup_Time", "Top-Up Time", body?.Topup_Time, {
                  min: 0,
                  max: 32767,
                  integer: true,
                  defaultValue: 0,
              })
            : 0,
        Topup_Charge: topupBit
            ? v.number("Topup_Charge", "Top-Up Charge", body?.Topup_Charge, {
                  min: 0,
                  max: 32767,
                  integer: true,
                  defaultValue: 0,
              })
            : 0,
        Night_Bit: nightBit,
        Night_Time: nightBit
            ? v.time("Night_Time", "Night Time", body?.Night_Time, "00:00:00")
            : "00:00:00",
        Night_Charge: nightBit
            ? v.number("Night_Charge", "Night Charge", body?.Night_Charge, {
                  min: 0,
                  max: 32767,
                  integer: true,
                  defaultValue: 0,
              })
            : 0,
        Agency_ID: v.optionalInteger(
            "Agency_ID",
            "Agency ID",
            body?.Agency_ID,
            1,
            255
        ),
        IsActive: Boolean(body?.IsActive ?? true),
    };

    return v.finalize(data);
};

export interface ValidatedUserData {
    User_Type: number;
    User_Name: string;
    User_LoginID: string;
    User_Password: string | null;
    User_Address: string | null;
    User_Mobile_No: string | null;
    User_ID_Proof_No: string | null;
    User_DoB: Date | null;
    User_Joining_Date: Date | null;
    User_Image: Buffer | null | undefined;
    User_ID_Proof_Image: Buffer | null | undefined;
    Agency_ID: number | null;
    IsActive: boolean;
}

export const validateUserInput = (
    body: Record<string, any>,
    options: { isUpdate: boolean }
): ValidationResult<ValidatedUserData> => {
    const v = new FieldValidator();
    const { isUpdate } = options;

    const password = isUpdate
        ? v.optionalString(
              "User_Password",
              "Password",
              body?.User_Password,
              10,
              false
          )
        : v.requiredString(
              "User_Password",
              "Password",
              body?.User_Password,
              1,
              10
          );

    const data: ValidatedUserData = {
        User_Type: v.number("User_Type", "User Type", body?.User_Type, {
            min: 1,
            max: 255,
            integer: true,
            required: true,
        }),
        User_Name: v.requiredString(
            "User_Name",
            "Full Name",
            body?.User_Name,
            1,
            25
        ),
        User_LoginID: v.requiredString(
            "User_LoginID",
            "Login ID",
            body?.User_LoginID,
            1,
            10
        ),
        User_Password: password || null,
        User_Address: v.optionalString(
            "User_Address",
            "Address",
            body?.User_Address,
            100
        ),
        User_Mobile_No: v.optionalString(
            "User_Mobile_No",
            "Mobile No.",
            body?.User_Mobile_No,
            10
        ),
        User_ID_Proof_No: v.optionalString(
            "User_ID_Proof_No",
            "ID Proof No.",
            body?.User_ID_Proof_No,
            25
        ),
        User_DoB: v.optionalDate("User_DoB", "Date of Birth", body?.User_DoB),
        User_Joining_Date: v.optionalDate(
            "User_Joining_Date",
            "Joining Date",
            body?.User_Joining_Date
        ),
        User_Image: v.imageBuffer(
            "User_Image",
            "User image",
            body?.User_Image,
            MAX_USER_IMAGE_BYTES
        ),
        User_ID_Proof_Image: v.imageBuffer(
            "User_ID_Proof_Image",
            "ID proof image",
            body?.User_ID_Proof_Image,
            MAX_ID_PROOF_IMAGE_BYTES
        ),
        Agency_ID: v.optionalInteger(
            "Agency_ID",
            "Agency ID",
            body?.Agency_ID,
            1,
            255
        ),
        IsActive: Boolean(body?.IsActive ?? true),
    };

    return v.finalize(data);
};
