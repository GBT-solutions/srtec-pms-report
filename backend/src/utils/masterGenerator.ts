const format = (val: unknown, len: number): string =>
    String(val ?? "")
        .slice(0, len)
        .padEnd(len, " ");

const formatTax = (val: unknown): string => {
    const num = parseFloat(String(val ?? 0)) || 0;
    const integerPart = Math.floor(num);
    const decimalPart = Math.floor((num - integerPart) * 100);
    return String(integerPart + decimalPart / 100);
};

const formatDateDDMMYYYY = (val: unknown): string => {
    if (!val) return "          ";
    const d = new Date(val as any);
    if (Number.isNaN(d.getTime())) return "          ";
    const dd = String(d.getUTCDate()).padStart(2, "0");
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    const yyyy = String(d.getUTCFullYear()).padStart(4, "0");
    return `${dd}/${mm}/${yyyy}`;
};

const formatTimeHHMM = (val: unknown): string => {
    if (!val) return "00:00";
    if (typeof val === "string") {
        const match = val.match(/(\d{2}):(\d{2})/);
        if (match) return `${match[1]}:${match[2]}`;
    }
    const d = new Date(val as any);
    if (Number.isNaN(d.getTime())) return "00:00";
    return (
        String(d.getUTCHours()).padStart(2, "0") +
        ":" +
        String(d.getUTCMinutes()).padStart(2, "0")
    );
};

/**
 * Agency.txt — fixed 326 bytes
 */
export function buildAgencyMaster(agency: Record<string, any>): Buffer {
    let str = "";
    str += format(agency.Agency_ID, 3);
    str += formatDateDDMMYYYY(agency.License_Validity);
    str += format(agency.Ticket_Type ?? 0, 1);
    str += agency.Entry_Print ? "1" : "0";
    str += agency.Search_Bit ? "1" : "0";
    str += agency.Vehicle_No_Format_Bit ? "1" : "0";
    str += format(agency.GST_No, 25);
    str += format(formatTax(agency.C_GST), 4);
    str += format(formatTax(agency.S_GST), 4);
    str += format(agency.Receipt_Header_1, 23);
    str += format(agency.Receipt_Header_2, 23);
    str += format(agency.Receipt_Header_3, 46);
    str += format(agency.Receipt_Header_4, 46);
    str += format(agency.Receipt_Footer_1, 23);
    str += format(agency.Receipt_Footer_2, 23);
    str += format(agency.Receipt_Footer_3, 46);
    str += format(agency.Receipt_Footer_4, 46);
    return Buffer.from(str, "latin1");
}

/**
 * Gate.txt — 49 bytes per active gate
 */
export function buildGatesMaster(gates: Record<string, any>[]): Buffer {
    let str = "";
    for (const g of gates) {
        str += format(g.Gate_ID, 5);
        str += format(g.Gate_Code, 3);
        str += format(g.Gate_Name, 25);
        str += format(g.Gate_SN, 15);
        str += format(g.Gate_Direction ?? 0, 1);
    }
    return Buffer.from(str, "latin1");
}

/**
 * Vehicle.txt — 78 bytes per active vehicle
 */
export function buildVehiclesMaster(vehicles: Record<string, any>[]): Buffer {
    let str = "";
    for (const v of vehicles) {
        str += format(v.Vehicle_ID, 5);
        str += format(v.Vehicle_Code, 3);
        str += format(v.Vehicle_Type, 25);
        str += format(v.Vehicle_Order_Index, 2);
        str += v.Vehicle_Number_Ask ? "1" : "0";
        str += v.Mobile_No_Ask ? "1" : "0";
        str += v.Transporter_Name_Ask ? "1" : "0";
        str += v.Remark_Ask ? "1" : "0";
        str += format(v.Free_Time ?? 0, 3);
        str += format(v.First_Slot_Time ?? 0, 5);
        str += format(v.First_Slot_Charge ?? 0, 3);
        str += format(v.Second_Slot_Time ?? 0, 5);
        str += format(v.Second_Slot_Charge ?? 0, 3);
        str += v.Topup_Bit ? "1" : "0";
        str += format(v.Topup_Time ?? 0, 5);
        str += format(v.Topup_Charge ?? 0, 4);
        str += v.Night_Bit ? "1" : "0";
        str += formatTimeHHMM(v.Night_Time);
        str += format(v.Night_Charge ?? 0, 4);
    }
    return Buffer.from(str, "latin1");
}

/**
 * User.txt — 51 bytes per active device admin/user (User_Type 4 or 5)
 */
export function buildUsersMaster(users: Record<string, any>[]): Buffer {
    let str = "";
    for (const u of users) {
        str += format(u.User_ID, 5);
        str += Number(u.User_Type) === 4 ? "A" : "U";
        str += format(u.User_Name, 25);
        str += format(u.User_LoginID, 10);
        str += format(u.User_Password, 10);
    }
    return Buffer.from(str, "latin1");
}

/**
 * GPRS.txt — fixed 335 bytes (binary)
 * Layout:
 *   0       : SIM Slot No. (1 byte ASCII, '1')
 *   1..4    : IPv4 octets (4 bytes BIN unsigned)
 *   5..6    : Port (2 bytes BIN big-endian UInt16BE)
 *   7..31   : APN (25 bytes ASCII space-padded)
 *   32..181 : FTP Download Path (150 bytes ASCII space-padded)
 *   182..331: FTP Upload Path (150 bytes ASCII space-padded)
 *   332..334: Reserved (3 bytes ASCII spaces)
 */
export function buildGprsMaster(agency: Record<string, any>): Buffer {
    const buf = Buffer.alloc(335, 0x20); // space-filled

    // SIM Slot No. = '1'
    buf.write("1", 0, 1, "ascii");

    // IPv4 octets
    const ipStr = String(agency.GPRS_IP_Address ?? "").trim();
    const parts = ipStr.split(".").map((p) => {
        const n = parseInt(p, 10);
        return Number.isInteger(n) && n >= 0 && n <= 255 ? n : 0;
    });
    for (let i = 0; i < 4; i++) {
        buf[1 + i] = parts.length === 4 ? parts[i]! : 0;
    }

    // Port (UInt16BE)
    const rawPort = parseInt(String(agency.GPRS_Port ?? 0), 10);
    const port =
        Number.isInteger(rawPort) && rawPort >= 0 && rawPort <= 65535
            ? rawPort
            : 0;
    buf.writeUInt16BE(port, 5);

    // APN (25 bytes ASCII)
    const apn = format(agency.GPRS_APN, 25);
    buf.write(apn, 7, 25, "latin1");

    // FTP Download Path (150), FTP Upload Path (150), Reserved (3) remain spaces
    return buf;
}

/**
 * Settings.txt — fixed 45 bytes (binary)
 * Matches demo file: 0x01 followed by 8 zero bytes and 36 spaces.
 */
export function buildSettingsMaster(): Buffer {
    const buf = Buffer.alloc(45, 0x20);
    buf[0] = 0x01;
    buf.fill(0x00, 1, 9);
    return buf;
}

export interface ZipEntry {
    name: string;
    data: Buffer;
}

// Standard IEEE 802.3 CRC-32 table
const CRC32_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
        let c = i;
        for (let k = 0; k < 8; k++) {
            c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        }
        table[i] = c >>> 0;
    }
    return table;
})();

function crc32(buf: Buffer): number {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
        crc = CRC32_TABLE[(crc ^ buf[i]!) & 0xff]! ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date: Date): { dosTime: number; dosDate: number } {
    const year = Math.max(1980, date.getFullYear());
    const dosTime =
        (date.getHours() << 11) |
        (date.getMinutes() << 5) |
        Math.floor(date.getSeconds() / 2);
    const dosDate =
        ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
    return { dosTime, dosDate };
}

/**
 * Builds a standard uncompressed (STORE) ZIP archive in memory.
 */
export function createZipBuffer(entries: ZipEntry[]): Buffer {
    const now = dosDateTime(new Date());
    const localParts: Buffer[] = [];
    const centralParts: Buffer[] = [];
    let offset = 0;

    for (const entry of entries) {
        const nameBuf = Buffer.from(entry.name, "utf8");
        const dataBuf = entry.data;
        const crc = crc32(dataBuf);

        // Local file header (30 bytes + filename)
        const localHeader = Buffer.alloc(30);
        localHeader.writeUInt32LE(0x04034b50, 0); // signature
        localHeader.writeUInt16LE(20, 4); // version needed
        localHeader.writeUInt16LE(0, 6); // flags
        localHeader.writeUInt16LE(0, 8); // compression (0 = STORE)
        localHeader.writeUInt16LE(now.dosTime, 10);
        localHeader.writeUInt16LE(now.dosDate, 12);
        localHeader.writeUInt32LE(crc, 14);
        localHeader.writeUInt32LE(dataBuf.length, 18); // compressed size
        localHeader.writeUInt32LE(dataBuf.length, 22); // uncompressed size
        localHeader.writeUInt16LE(nameBuf.length, 26);
        localHeader.writeUInt16LE(0, 28); // extra len

        localParts.push(localHeader, nameBuf, dataBuf);

        // Central directory header (46 bytes + filename)
        const centralHeader = Buffer.alloc(46);
        centralHeader.writeUInt32LE(0x02014b50, 0); // signature
        centralHeader.writeUInt16LE(20, 4); // version made by
        centralHeader.writeUInt16LE(20, 6); // version needed
        centralHeader.writeUInt16LE(0, 8); // flags
        centralHeader.writeUInt16LE(0, 10); // compression (0 = STORE)
        centralHeader.writeUInt16LE(now.dosTime, 12);
        centralHeader.writeUInt16LE(now.dosDate, 14);
        centralHeader.writeUInt32LE(crc, 16);
        centralHeader.writeUInt32LE(dataBuf.length, 20);
        centralHeader.writeUInt32LE(dataBuf.length, 24);
        centralHeader.writeUInt16LE(nameBuf.length, 28);
        centralHeader.writeUInt16LE(0, 30); // extra len
        centralHeader.writeUInt16LE(0, 32); // comment len
        centralHeader.writeUInt16LE(0, 34); // disk number
        centralHeader.writeUInt16LE(0, 36); // internal attrs
        centralHeader.writeUInt32LE(0, 38); // external attrs
        centralHeader.writeUInt32LE(offset, 42); // local header offset

        centralParts.push(centralHeader, nameBuf);
        offset += localHeader.length + nameBuf.length + dataBuf.length;
    }

    const centralDirBuf = Buffer.concat(centralParts);
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0); // EOCD signature
    eocd.writeUInt16LE(0, 4); // disk number
    eocd.writeUInt16LE(0, 6); // disk with central dir
    eocd.writeUInt16LE(entries.length, 8); // entries on this disk
    eocd.writeUInt16LE(entries.length, 10); // total entries
    eocd.writeUInt32LE(centralDirBuf.length, 12);
    eocd.writeUInt32LE(offset, 16);
    eocd.writeUInt16LE(0, 20); // comment length

    return Buffer.concat([...localParts, centralDirBuf, eocd]);
}

export function generateAgencyMastersZip(payload: {
    agency: Record<string, any>;
    gates: Record<string, any>[];
    vehicles: Record<string, any>[];
    users: Record<string, any>[];
}): Buffer {
    const entries: ZipEntry[] = [
        { name: "Agency.txt", data: buildAgencyMaster(payload.agency) },
        { name: "Gate.txt", data: buildGatesMaster(payload.gates) },
        { name: "Vehicle.txt", data: buildVehiclesMaster(payload.vehicles) },
        { name: "User.txt", data: buildUsersMaster(payload.users) },
        { name: "GPRS.txt", data: buildGprsMaster(payload.agency) },
        { name: "Settings.txt", data: buildSettingsMaster() },
    ];
    return createZipBuffer(entries);
}
