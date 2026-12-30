export const MAX_USER_IMAGE_BYTES = 20 * 1024;
export const MAX_ID_PROOF_IMAGE_BYTES = 100 * 1024;
export const MAX_VEHICLE_ICON_BYTES = 20 * 1024;

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)(:([0-5]\d))?$/;

const checkString = (label, value, { required = false, min = 0, max, trim = true }) => {
    const raw = value === null || value === undefined ? "" : String(value);
    const str = trim ? raw.trim() : raw;
    if (!str) {
        return required ? `${label} is required` : null;
    }
    if (str.length < min) {
        return `${label} must be at least ${min} characters`;
    }
    if (max !== undefined && str.length > max) {
        return `${label} must not exceed ${max} characters`;
    }
    return null;
};

const checkNumber = (
    label,
    value,
    { required = false, min, max, integer = false, maxDecimals }
) => {
    if (value === null || value === undefined || String(value).trim() === "") {
        return required ? `${label} is required` : null;
    }
    const num = Number(value);
    if (!Number.isFinite(num)) {
        return `${label} must be a valid number`;
    }
    if (integer && !Number.isInteger(num)) {
        return `${label} must be a whole number`;
    }
    if (min !== undefined && num < min) {
        return `${label} must be between ${min} and ${max}`;
    }
    if (max !== undefined && num > max) {
        return `${label} must be between ${min} and ${max}`;
    }
    if (maxDecimals !== undefined) {
        const parts = String(value).trim().split(".");
        if (parts[1] && parts[1].length > maxDecimals) {
            return `${label} can have at most ${maxDecimals} decimal places`;
        }
    }
    return null;
};

const checkDate = (label, value) => {
    if (!value) return null;
    const str = String(value).trim();
    if (!DATE_REGEX.test(str)) {
        return `${label} must be a valid date`;
    }
    const parsed = new Date(`${str}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== str) {
        return `${label} must be a valid date`;
    }
    return null;
};

const checkTime = (label, value) => {
    if (!value) return null;
    if (!TIME_REGEX.test(String(value).trim())) {
        return `${label} must be a valid time between 00:00 and 23:59`;
    }
    return null;
};

const checkUuid = (label, value) => {
    const str = String(value ?? "").trim();
    if (!str) return null;
    if (!UUID_REGEX.test(str)) {
        return `${label} must be a valid 36-character UUID`;
    }
    return null;
};

const firstError = (checks) => checks.find(Boolean) || null;

export const validateAgencyForm = (form) =>
    firstError([
        checkString("Agency Name", form.Agency_Name, { required: true, min: 1, max: 50 }),
        checkString("Address", form.Agency_Address, { required: true, min: 1, max: 150 }),
        checkString("Phone No.", form.Agency_Phone_No, { required: true, min: 1, max: 25 }),
        checkString("Fax No.", form.Agency_Fax_No, { max: 25 }),
        checkString("Email", form.Agency_Email, { required: true, min: 1, max: 40 }),
        checkString("Website", form.Agency_Website, { max: 40 }),
        checkUuid("License Key", form.License_Key),
        checkDate("License Validity", form.License_Validity),
        checkDate("Registration Date", form.Registration_Date),
        checkNumber("Desktop App Version", form.Desktop_App_Version, {
            min: 0,
            max: 99.99,
            maxDecimals: 2,
        }),
        checkNumber("V3 HHT App Version", form.V3_App_Version, {
            min: 0,
            max: 99.99,
            maxDecimals: 2,
        }),
        checkString("Receipt Header 1", form.Receipt_Header_1, { max: 23 }),
        checkString("Receipt Header 2", form.Receipt_Header_2, { max: 23 }),
        checkString("Receipt Header 3", form.Receipt_Header_3, { max: 46 }),
        checkString("Receipt Header 4", form.Receipt_Header_4, { max: 46 }),
        checkString("Receipt Footer 1", form.Receipt_Footer_1, { max: 23 }),
        checkString("Receipt Footer 2", form.Receipt_Footer_2, { max: 23 }),
        checkString("Receipt Footer 3", form.Receipt_Footer_3, { max: 46 }),
        checkString("Receipt Footer 4", form.Receipt_Footer_4, { max: 46 }),
        checkString("GST No.", form.GST_No, { max: 15 }),
        checkNumber("C_GST (%)", form.C_GST, { min: 0, max: 99.99, maxDecimals: 2 }),
        checkNumber("S_GST (%)", form.S_GST, { min: 0, max: 99.99, maxDecimals: 2 }),
        checkString("CIN No.", form.CIN_No, { max: 25 }),
        checkString("PAN No.", form.PAN_No, { max: 10 }),
        checkString("SMTP Email", form.SMTP_Email, { max: 40 }),
        checkString("SMTP Password", form.SMTP_Password, { max: 25, trim: false }),
        checkString("SMTP Host", form.SMTP_Host, { max: 25 }),
        checkNumber("SMTP Port", form.SMTP_Port, { min: 0, max: 65535, integer: true }),
        checkString("IP Address", form.GPRS_IP_Address, { max: 15 }),
        checkNumber("Port", form.GPRS_Port, { min: 0, max: 65535, integer: true }),
        checkString("GPRS APN", form.GPRS_APN, { max: 25 }),
        !form.Working_Mode
            ? checkNumber("Offline Data Limit", form.Offline_Data_Limit, {
                  min: 0,
                  max: 32767,
                  integer: true,
              })
            : null,
        ![0, 1, 2].includes(Number(form.Ticket_Type))
            ? "Ticket Type must be Card, QR, or Both"
            : null,
    ]);

export const validateComputerForm = (form) =>
    firstError([
        checkString("Computer Code", form.Computer_Code, {
            required: true,
            min: 1,
            max: 7,
        }),
        checkString("Computer S/N", form.Computer_SN, {
            required: true,
            min: 1,
            max: 36,
        }),
    ]);

export const validateGateForm = (form) =>
    firstError([
        checkString("Gate Code", form.Gate_Code, { required: true, min: 1, max: 3 }),
        checkString("Gate Name", form.Gate_Name, { required: true, min: 1, max: 25 }),
        checkString("Gate S/N", form.Gate_SN, { required: true, min: 1, max: 15 }),
        ![0, 1, 2].includes(Number(form.Gate_Direction))
            ? "Direction must be Entry, Exit, or Entry + Exit"
            : null,
    ]);

export const validateVehicleForm = (form) =>
    firstError([
        checkString("Vehicle Code", form.Vehicle_Code, {
            required: true,
            min: 1,
            max: 3,
        }),
        checkString("Vehicle Type", form.Vehicle_Type, {
            required: true,
            min: 1,
            max: 25,
        }),
        checkNumber("Order Index", form.Vehicle_Order_Index, {
            min: 1,
            max: 255,
            integer: true,
        }),
        checkNumber("First Free Time", form.Free_Time, {
            min: 0,
            max: 255,
            integer: true,
        }),
        checkNumber("First Slot Time", form.First_Slot_Time, {
            min: 0,
            max: 32767,
            integer: true,
        }),
        checkNumber("First Slot Charge", form.First_Slot_Charge, {
            min: 0,
            max: 32767,
            integer: true,
        }),
        checkNumber("Second Slot Time", form.Second_Slot_Time, {
            min: 0,
            max: 32767,
            integer: true,
        }),
        checkNumber("Second Slot Charge", form.Second_Slot_Charge, {
            min: 0,
            max: 32767,
            integer: true,
        }),
        form.Topup_Bit
            ? checkNumber("Top-Up Time", form.Topup_Time, {
                  min: 0,
                  max: 32767,
                  integer: true,
              })
            : null,
        form.Topup_Bit
            ? checkNumber("Top-Up Charge", form.Topup_Charge, {
                  min: 0,
                  max: 32767,
                  integer: true,
              })
            : null,
        form.Night_Bit ? checkTime("Night Time", form.Night_Time) : null,
        form.Night_Bit
            ? checkNumber("Night Charge", form.Night_Charge, {
                  min: 0,
                  max: 32767,
                  integer: true,
              })
            : null,
    ]);

export const validateUserForm = (form, isUpdate = false) =>
    firstError([
        checkNumber("User Type", form.User_Type, {
            required: true,
            min: 1,
            max: 255,
            integer: true,
        }),
        checkString("Full Name", form.User_Name, { required: true, min: 1, max: 25 }),
        checkString("Login ID", form.User_LoginID, { required: true, min: 1, max: 10 }),
        checkString("Password", form.User_Password, {
            required: !isUpdate,
            min: isUpdate ? 0 : 1,
            max: 10,
            trim: false,
        }),
        checkString("Mobile No.", form.User_Mobile_No, { max: 10 }),
        checkString("ID Proof No.", form.User_ID_Proof_No, { max: 25 }),
        checkDate("Date of Birth", form.User_DoB),
        checkDate("Joining Date", form.User_Joining_Date),
        checkString("Address", form.User_Address, { max: 100 }),
    ]);
