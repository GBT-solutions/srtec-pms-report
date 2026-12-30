import { useState, useEffect, useCallback, useContext } from "react";
import { Plus, Building2, Pencil, Search, X, Download } from "lucide-react";
import PaginationTable from "../../components/PaginationTable";
import apiService from "../../utils/apiService";
import { Context } from "../../utils/Context";
import toaster from "../../utils/toaster";
import { formatDate, formatTimestamp } from "../../utils/helperFunctions";
import { validateAgencyForm } from "../../utils/registrationValidation";
import { Spinner } from "../../components/ui/spinner";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from "../../components/ui/dialog";

const initialForm = {
    Agency_Name: "",
    Agency_Address: "",
    Agency_Phone_No: "",
    Agency_Fax_No: "",
    Agency_Email: "",
    Agency_Website: "",
    SMTP_Email: "",
    SMTP_Password: "",
    SMTP_Host: "",
    SMTP_Port: 0,
    CIN_No: "",
    PAN_No: "",
    License_Key: "",
    License_Validity: "",
    Desktop_App_Version: 1.0,
    V3_App_Version: 1.0,
    Registration_Date: "",
    Receipt_Header_1: "",
    Receipt_Header_2: "",
    Receipt_Header_3: "",
    Receipt_Header_4: "",
    Receipt_Footer_1: "",
    Receipt_Footer_2: "",
    Receipt_Footer_3: "",
    Receipt_Footer_4: "",
    GST_No: "",
    C_GST: 0,
    S_GST: 0,
    Working_Mode: true,
    Offline_Data_Limit: 0,
    GPRS_IP_Address: "",
    GPRS_Port: "",
    GPRS_APN: "",
    Ticket_Type: 0,
    Entry_Print: true,
    Search_Bit: false,
    Vehicle_No_Format_Bit: false,
    IsActive: true,
};

const toDateInputValue = (value) => {
    if (!value) return "";
    const str = String(value);
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
        return str.slice(0, 10);
    }
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return "";
    return parsed.toISOString().slice(0, 10);
};

const SectionCard = ({ title, children }) => (
    <div className="rounded-lg border p-3.5 space-y-2.5 bg-muted/10">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b pb-1.5">
            {title}
        </h4>
        {children}
    </div>
);

const FieldLabel = ({ children, limit, required }) => (
    <label className="text-xs font-medium text-foreground flex items-center justify-between gap-1">
        <span>
            {children}
            {required && " *"}
        </span>
        {limit && (
            <span className="text-[10px] font-normal text-muted-foreground shrink-0">
                ({limit})
            </span>
        )}
    </label>
);

const RadioRow = ({ label, name, value, options, onChange, disabled = false }) => (
    <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-md border bg-background px-2.5 py-1.5 ${
            disabled ? "opacity-60" : ""
        }`}
    >
        <span className="text-xs font-medium text-foreground">{label}</span>
        <div className="flex items-center gap-3 shrink-0">
            {options.map((opt) => (
                <label
                    key={String(opt.value)}
                    className={`flex items-center gap-1 text-xs ${
                        disabled ? "cursor-not-allowed" : "cursor-pointer"
                    }`}
                >
                    <input
                        type="radio"
                        name={name}
                        checked={value === opt.value}
                        disabled={disabled}
                        onChange={() => !disabled && onChange(name, opt.value)}
                        className="h-3.5 w-3.5 accent-primary disabled:cursor-not-allowed"
                    />
                    {opt.label}
                </label>
            ))}
        </div>
    </div>
);

const AGENCY_EDIT_USER_TYPES = [1, 2, 6]; // Agency Admin, Agency Supervisor, Agency Manager

const AgencyRegistration = () => {
    const { user, isSuperAdmin, rowsPerPageMap, setRowsPerPage } = useContext(Context);
    const canEditAgency =
        isSuperAdmin || AGENCY_EDIT_USER_TYPES.includes(Number(user?.User_Type));
    const canAddAgency = isSuperAdmin;
    const rowsPerPage = rowsPerPageMap["AgencyRegistration"] || 10;
    const [currentPage, setCurrentPage] = useState(1);
    const [data, setData] = useState([]);
    const [tableData, setTableData] = useState([]);
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState({ table: false, submit: false });
    const [sortConfig, setSortConfig] = useState({
        key: "Agency_ID",
        direction: "asc",
    });
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [modifiedMeta, setModifiedMeta] = useState({ by: "", at: "" });
    const [form, setForm] = useState(initialForm);
    const [searchInput, setSearchInput] = useState("");
    const [searchQuery, setSearchQuery] = useState("");
    const [downloadingId, setDownloadingId] = useState(null);

    useEffect(() => {
        const timer = setTimeout(() => {
            setSearchQuery(searchInput.trim());
            setCurrentPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchInput]);

    const fetchAgencies = useCallback(async () => {
        setLoading((prev) => ({ ...prev, table: true }));
        try {
            const params = {
                page: currentPage,
                limit: rowsPerPage,
                sortBy: sortConfig.key,
                sortOrder: sortConfig.direction,
            };
            if (searchQuery) {
                params.search = searchQuery;
            }
            const response = await apiService.get("/registration/agencies", {
                params,
            });
            if (response?.success) {
                setData(response.data.data);
                setTotalPages(response.data.pagination.totalPages);
            }
        } catch (error) {
            console.error("Error fetching agencies:", error);
            toaster("error", "Failed to fetch agencies");
        } finally {
            setLoading((prev) => ({ ...prev, table: false }));
        }
    }, [currentPage, rowsPerPage, sortConfig, searchQuery]);

    useEffect(() => {
        fetchAgencies();
    }, [fetchAgencies]);

    const columns = [
        { key: "SrNo", header: "SR.", isShortable: false },
        { key: "Agency_ID", header: "ID", isShortable: true },
        { key: "Agency_Name", header: "AGENCY NAME", isShortable: true },
        { key: "Agency_Phone_No", header: "PHONE", isShortable: true },
        { key: "Agency_Email", header: "EMAIL", isShortable: true },
        { key: "Agency_Address", header: "ADDRESS", isShortable: false },
        { key: "GST_No", header: "GST NO", isShortable: false },
        {
            key: "Registration_Date",
            header: "REG. DATE",
            isShortable: true,
        },
        {
            key: "License_Validity",
            header: "LICENSE VALIDITY",
            isShortable: true,
        },
        { key: "Status", header: "STATUS", isShortable: true },
        { key: "MastersCol", header: "MASTERS", isShortable: false },
        ...(canEditAgency ? [{ key: "EditCol", header: "EDIT", isShortable: false }] : []),
    ];

    const resetFormState = () => {
        setEditingId(null);
        setModifiedMeta({ by: "", at: "" });
        setForm(initialForm);
    };

    const handleOpenAdd = () => {
        resetFormState();
        setIsAddOpen(true);
    };

    const handleOpenEdit = useCallback((a) => {
        setEditingId(a.Agency_ID);
        setModifiedMeta({
            by: a.Modified_By_Name || (a.SQL_MUID ? `User #${a.SQL_MUID}` : "--"),
            at: a.SQL_MDTM ? formatTimestamp(a.SQL_MDTM) : "--",
        });
        setForm({
            Agency_Name: a.Agency_Name || "",
            Agency_Address: a.Agency_Address || "",
            Agency_Phone_No: a.Agency_Phone_No || "",
            Agency_Fax_No: a.Agency_Fax_No || "",
            Agency_Email: a.Agency_Email || "",
            Agency_Website: a.Agency_Website || "",
            SMTP_Email: a.SMTP_Email || "",
            SMTP_Password: "",
            SMTP_Host: a.SMTP_Host || "",
            SMTP_Port: a.SMTP_Port ?? 0,
            CIN_No: a.CIN_No || "",
            PAN_No: a.PAN_No || "",
            License_Key: a.License_Key || "",
            License_Validity: toDateInputValue(a.License_Validity),
            Desktop_App_Version: a.Desktop_App_Version ?? 1.0,
            V3_App_Version: a.V3_App_Version ?? 1.0,
            Registration_Date: toDateInputValue(a.Registration_Date),
            Receipt_Header_1: a.Receipt_Header_1 || "",
            Receipt_Header_2: a.Receipt_Header_2 || "",
            Receipt_Header_3: a.Receipt_Header_3 || "",
            Receipt_Header_4: a.Receipt_Header_4 || "",
            Receipt_Footer_1: a.Receipt_Footer_1 || "",
            Receipt_Footer_2: a.Receipt_Footer_2 || "",
            Receipt_Footer_3: a.Receipt_Footer_3 || "",
            Receipt_Footer_4: a.Receipt_Footer_4 || "",
            GST_No: a.GST_No || "",
            C_GST: a.C_GST ?? 0,
            S_GST: a.S_GST ?? 0,
            Working_Mode: Boolean(a.Working_Mode),
            Offline_Data_Limit: a.Offline_Data_Limit ?? 0,
            GPRS_IP_Address: a.GPRS_IP_Address || "",
            GPRS_Port: a.GPRS_Port ?? "",
            GPRS_APN: a.GPRS_APN || "",
            Ticket_Type: Number(a.Ticket_Type ?? 0),
            Entry_Print: Boolean(a.Entry_Print),
            Search_Bit: Boolean(a.Search_Bit),
            Vehicle_No_Format_Bit: Boolean(a.Vehicle_No_Format_Bit),
            IsActive: Boolean(a.IsActive),
        });
        setIsAddOpen(true);
    }, []);

    const handleDownloadMasters = useCallback(async (agencyRow) => {
        setDownloadingId(agencyRow.Agency_ID);
        try {
            const safeName = String(
                agencyRow.Agency_Name || `Agency_${agencyRow.Agency_ID}`
            )
                .replace(/[^a-zA-Z0-9_-]+/g, "_")
                .replace(/^_+|_+$/g, "");
            const fileName = `${safeName || `Agency_${agencyRow.Agency_ID}`}_Masters.zip`;
            await apiService.downloadFile(
                `/registration/agencies/${agencyRow.Agency_ID}/masters`,
                fileName
            );
            toaster("success", "Master files downloaded successfully");
        } catch (error) {
            console.error("Error downloading master files:", error);
            toaster("error", "Failed to download master files");
        } finally {
            setDownloadingId(null);
        }
    }, []);

    useEffect(() => {
        const rows = data.map((d, i) => ({
            ...d,
            SrNo: rowsPerPage * (currentPage - 1) + (i + 1),
            Registration_Date: d.Registration_Date
                ? formatDate(d.Registration_Date)
                : "--",
            License_Validity: d.License_Validity
                ? formatDate(d.License_Validity)
                : "--",
            Status: d.IsActive ? (
                <span className="text-green-600 font-semibold">ACTIVE</span>
            ) : (
                <span className="text-red-600 font-semibold">INACTIVE</span>
            ),
            MastersCol: (
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 mx-auto"
                    title="Download master files (ZIP)"
                    disabled={downloadingId === d.Agency_ID}
                    onClick={() => handleDownloadMasters(d)}
                >
                    {downloadingId === d.Agency_ID ? (
                        <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                    ) : (
                        <Download className="h-3.5 w-3.5" />
                    )}
                </Button>
            ),
            EditCol: (
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 mx-auto"
                    title="Edit agency"
                    onClick={() => handleOpenEdit(d)}
                >
                    <Pencil className="h-3.5 w-3.5" />
                </Button>
            ),
        }));
        setTableData(rows);
    }, [data, rowsPerPage, currentPage, handleOpenEdit, handleDownloadMasters, downloadingId]);

    const handleSort = (columnKey, order) => {
        setSortConfig({ key: columnKey, direction: order });
        setCurrentPage(1);
    };

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setForm((prev) => ({
            ...prev,
            [name]: type === "checkbox" ? checked : value,
        }));
    };

    const handleRadioChange = (name, value) => {
        setForm((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const handleDialogOpenChange = (open) => {
        setIsAddOpen(open);
        if (!open) {
            resetFormState();
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const validationError = validateAgencyForm(form);
        if (validationError) {
            toaster("error", validationError);
            return;
        }

        const payload = {
            ...form,
            Desktop_App_Version: Number(form.Desktop_App_Version) || 0,
            V3_App_Version: Number(form.V3_App_Version) || 0,
            Offline_Data_Limit: form.Working_Mode
                ? 0
                : Number(form.Offline_Data_Limit) || 0,
            GPRS_Port: form.GPRS_Port === "" ? null : Number(form.GPRS_Port),
            SMTP_Port: Number(form.SMTP_Port) || 0,
            C_GST: Number(form.C_GST) || 0,
            S_GST: Number(form.S_GST) || 0,
            Ticket_Type: Number(form.Ticket_Type),
        };

        if (editingId && !form.SMTP_Password) {
            delete payload.SMTP_Password;
        }

        setLoading((prev) => ({ ...prev, submit: true }));
        try {
            const response = editingId
                ? await apiService.put(
                      `/registration/agencies/${editingId}`,
                      payload
                  )
                : await apiService.post("/registration/agencies", payload);
            if (response?.success) {
                toaster(
                    "success",
                    editingId
                        ? "Agency updated successfully"
                        : "Agency registered successfully"
                );
                setIsAddOpen(false);
                resetFormState();
                fetchAgencies();
            } else {
                toaster("error", response?.message || "Failed to save agency");
            }
        } catch (error) {
            console.error("Error saving agency:", error);
            toaster(
                "error",
                error?.response?.data?.message || "Failed to save agency"
            );
        } finally {
            setLoading((prev) => ({ ...prev, submit: false }));
        }
    };

    return (
        <div className="p-2 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3 px-2 pt-2">
                <div className="flex items-center gap-2">
                    <Building2 className="h-5 w-5 text-primary" />
                    <h2 className="text-lg font-bold text-foreground">
                        Agency Registration
                    </h2>
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                    {isSuperAdmin && (
                        <div className="relative flex-1 sm:w-64">
                            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                            <Input
                                value={searchInput}
                                onChange={(e) => setSearchInput(e.target.value)}
                                placeholder="Search name, phone, email, GST..."
                                className="h-9 pl-8 pr-8"
                            />
                            {searchInput && (
                                <button
                                    type="button"
                                    onClick={() => setSearchInput("")}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                    aria-label="Clear search"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            )}
                        </div>
                    )}
                    {canAddAgency && (
                        <Button
                            onClick={handleOpenAdd}
                            size="sm"
                            className="gap-1.5 h-9 shrink-0"
                        >
                            <Plus className="h-4 w-4" />
                            Add Agency
                        </Button>
                    )}
                </div>
            </div>

            {loading.table ? (
                <div className="flex items-center justify-center py-12">
                    <Spinner className="size-6" />
                </div>
            ) : (
                <PaginationTable
                    position="top"
                    columns={columns}
                    data={tableData}
                    currentPage={currentPage}
                    totalPages={totalPages}
                    onSort={handleSort}
                    onPageChange={setCurrentPage}
                    rowsPerPage={rowsPerPage}
                    onRowsPerPageChange={(val) => {
                        setRowsPerPage("AgencyRegistration", val);
                        setCurrentPage(1);
                    }}
                />
            )}

            <Dialog open={isAddOpen} onOpenChange={handleDialogOpenChange}>
                <DialogContent
                    unbounded
                    className="w-[min(920px,calc(100vw-1.5rem))] max-h-[92vh] flex flex-col gap-0 p-0 overflow-hidden"
                >
                    <DialogHeader className="px-4 sm:px-6 pt-5 pb-3 border-b shrink-0">
                        <DialogTitle>
                            {editingId ? "Edit Agency" : "Add Agency"}
                        </DialogTitle>
                        <DialogDescription>
                            {editingId
                                ? "Update agency details, license, receipt headers/footers, and settings."
                                : "Enter the details to register a new agency."}
                        </DialogDescription>
                    </DialogHeader>

                    <form
                        onSubmit={handleSubmit}
                        className="flex flex-col flex-1 min-h-0"
                    >
                        <div className="overflow-y-auto px-4 sm:px-6 py-4 flex-1 space-y-4">
                            {/* 1. Agency & Contact Info */}
                            <SectionCard title="Agency & Contact Information">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                    <div className="space-y-1 sm:col-span-2">
                                        <FieldLabel limit="1-50 chars" required>
                                            Agency Name
                                        </FieldLabel>
                                        <Input
                                            name="Agency_Name"
                                            value={form.Agency_Name}
                                            onChange={handleChange}
                                            minLength={1}
                                            maxLength={50}
                                            placeholder="Enter agency name"
                                            className="h-9"
                                            required
                                        />
                                    </div>
                                    <div className="space-y-1 sm:col-span-2">
                                        <FieldLabel
                                            limit="1-150 chars"
                                            required
                                        >
                                            Address
                                        </FieldLabel>
                                        <textarea
                                            name="Agency_Address"
                                            value={form.Agency_Address}
                                            onChange={handleChange}
                                            minLength={1}
                                            maxLength={150}
                                            rows={2}
                                            placeholder="Enter full address"
                                            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                            required
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <FieldLabel limit="1-25 chars" required>
                                            Phone No.
                                        </FieldLabel>
                                        <Input
                                            name="Agency_Phone_No"
                                            value={form.Agency_Phone_No}
                                            onChange={handleChange}
                                            minLength={1}
                                            maxLength={25}
                                            placeholder="Enter phone number"
                                            className="h-9"
                                            required
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <FieldLabel limit="max 25 chars">
                                            Fax No.
                                        </FieldLabel>
                                        <Input
                                            name="Agency_Fax_No"
                                            value={form.Agency_Fax_No}
                                            onChange={handleChange}
                                            maxLength={25}
                                            placeholder="Enter fax number"
                                            className="h-9"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <FieldLabel limit="1-40 chars" required>
                                            Email
                                        </FieldLabel>
                                        <Input
                                            name="Agency_Email"
                                            value={form.Agency_Email}
                                            onChange={handleChange}
                                            minLength={1}
                                            maxLength={40}
                                            placeholder="Enter email address"
                                            className="h-9"
                                            required
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <FieldLabel limit="max 40 chars">
                                            Website
                                        </FieldLabel>
                                        <Input
                                            name="Agency_Website"
                                            value={form.Agency_Website}
                                            onChange={handleChange}
                                            maxLength={40}
                                            placeholder="https://example.com"
                                            className="h-9"
                                        />
                                    </div>
                                </div>
                            </SectionCard>

                            {/* 2. License & Version Info */}
                            <SectionCard title="License & App Versions">
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                                    <div className="space-y-1 sm:col-span-2 lg:col-span-4">
                                        <FieldLabel limit={isSuperAdmin ? "36 chars UUID" : "Superadmin only"}>
                                            License Key
                                        </FieldLabel>
                                        <Input
                                            name="License_Key"
                                            value={form.License_Key}
                                            onChange={handleChange}
                                            maxLength={36}
                                            disabled={!isSuperAdmin}
                                            placeholder="Auto-generated if empty"
                                            className="h-9 font-mono text-xs"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <FieldLabel limit={!isSuperAdmin ? "Superadmin only" : undefined}>
                                            License Validity
                                        </FieldLabel>
                                        <Input
                                            type="date"
                                            name="License_Validity"
                                            value={form.License_Validity}
                                            onChange={handleChange}
                                            disabled={!isSuperAdmin}
                                            className="h-9"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <FieldLabel limit={!isSuperAdmin ? "Superadmin only" : undefined}>
                                            Registration Date
                                        </FieldLabel>
                                        <Input
                                            type="date"
                                            name="Registration_Date"
                                            value={form.Registration_Date}
                                            onChange={handleChange}
                                            disabled={!isSuperAdmin}
                                            className="h-9"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <FieldLabel limit={isSuperAdmin ? "0-99.99" : "Superadmin only"}>
                                            Desktop App Ver.
                                        </FieldLabel>
                                        <Input
                                            type="number"
                                            step="0.01"
                                            name="Desktop_App_Version"
                                            value={form.Desktop_App_Version}
                                            onChange={handleChange}
                                            disabled={!isSuperAdmin}
                                            min={0}
                                            max={99.99}
                                            className="h-9"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <FieldLabel limit={isSuperAdmin ? "0-99.99" : "Superadmin only"}>
                                            V3 HHT App Ver.
                                        </FieldLabel>
                                        <Input
                                            type="number"
                                            step="0.01"
                                            name="V3_App_Version"
                                            value={form.V3_App_Version}
                                            onChange={handleChange}
                                            disabled={!isSuperAdmin}
                                            min={0}
                                            max={99.99}
                                            className="h-9"
                                        />
                                    </div>
                                </div>
                                {editingId && (
                                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground rounded-md border bg-background px-3 py-2">
                                        <span>
                                            <span className="font-medium text-foreground">
                                                Modified By:
                                            </span>{" "}
                                            {modifiedMeta.by}
                                        </span>
                                        <span>{modifiedMeta.at}</span>
                                    </div>
                                )}
                            </SectionCard>

                            {/* 3. Receipt Header & Footer */}
                            <SectionCard title="Receipt Header & Footer">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="space-y-2.5">
                                        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                                            Headers
                                        </p>
                                        <div className="space-y-1">
                                            <FieldLabel limit="max 23 chars">
                                                Header 1
                                            </FieldLabel>
                                            <Input
                                                name="Receipt_Header_1"
                                                value={form.Receipt_Header_1}
                                                onChange={handleChange}
                                                maxLength={23}
                                                className="h-9"
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <FieldLabel limit="max 23 chars">
                                                Header 2
                                            </FieldLabel>
                                            <Input
                                                name="Receipt_Header_2"
                                                value={form.Receipt_Header_2}
                                                onChange={handleChange}
                                                maxLength={23}
                                                className="h-9"
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <FieldLabel limit="max 46 chars">
                                                Header 3
                                            </FieldLabel>
                                            <Input
                                                name="Receipt_Header_3"
                                                value={form.Receipt_Header_3}
                                                onChange={handleChange}
                                                maxLength={46}
                                                className="h-9"
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <FieldLabel limit="max 46 chars">
                                                Header 4
                                            </FieldLabel>
                                            <Input
                                                name="Receipt_Header_4"
                                                value={form.Receipt_Header_4}
                                                onChange={handleChange}
                                                maxLength={46}
                                                className="h-9"
                                            />
                                        </div>
                                    </div>
                                    <div className="space-y-2.5">
                                        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                                            Footers
                                        </p>
                                        <div className="space-y-1">
                                            <FieldLabel limit="max 23 chars">
                                                Footer 1
                                            </FieldLabel>
                                            <Input
                                                name="Receipt_Footer_1"
                                                value={form.Receipt_Footer_1}
                                                onChange={handleChange}
                                                maxLength={23}
                                                className="h-9"
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <FieldLabel limit="max 23 chars">
                                                Footer 2
                                            </FieldLabel>
                                            <Input
                                                name="Receipt_Footer_2"
                                                value={form.Receipt_Footer_2}
                                                onChange={handleChange}
                                                maxLength={23}
                                                className="h-9"
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <FieldLabel limit="max 46 chars">
                                                Footer 3
                                            </FieldLabel>
                                            <Input
                                                name="Receipt_Footer_3"
                                                value={form.Receipt_Footer_3}
                                                onChange={handleChange}
                                                maxLength={46}
                                                className="h-9"
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <FieldLabel limit="max 46 chars">
                                                Footer 4
                                            </FieldLabel>
                                            <Input
                                                name="Receipt_Footer_4"
                                                value={form.Receipt_Footer_4}
                                                onChange={handleChange}
                                                maxLength={46}
                                                className="h-9"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </SectionCard>

                            {/* 4. Accounts & GST Info */}
                            <SectionCard title="Accounts & GST Information">
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                                    <div className="space-y-1">
                                        <FieldLabel limit="max 15 chars">
                                            GST No.
                                        </FieldLabel>
                                        <Input
                                            name="GST_No"
                                            value={form.GST_No}
                                            onChange={handleChange}
                                            maxLength={15}
                                            placeholder="GST number"
                                            className="h-9"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <FieldLabel limit="0-99.99">
                                            C_GST (%)
                                        </FieldLabel>
                                        <Input
                                            type="number"
                                            step="0.01"
                                            name="C_GST"
                                            value={form.C_GST}
                                            onChange={handleChange}
                                            min={0}
                                            max={99.99}
                                            className="h-9"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <FieldLabel limit="0-99.99">
                                            S_GST (%)
                                        </FieldLabel>
                                        <Input
                                            type="number"
                                            step="0.01"
                                            name="S_GST"
                                            value={form.S_GST}
                                            onChange={handleChange}
                                            min={0}
                                            max={99.99}
                                            className="h-9"
                                        />
                                    </div>
                                    <div className="space-y-1 sm:col-span-2 lg:col-span-2">
                                        <FieldLabel limit="max 25 chars">
                                            CIN No.
                                        </FieldLabel>
                                        <Input
                                            name="CIN_No"
                                            value={form.CIN_No}
                                            onChange={handleChange}
                                            maxLength={25}
                                            placeholder="CIN number"
                                            className="h-9"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <FieldLabel limit="max 10 chars">
                                            PAN No.
                                        </FieldLabel>
                                        <Input
                                            name="PAN_No"
                                            value={form.PAN_No}
                                            onChange={handleChange}
                                            maxLength={10}
                                            placeholder="PAN number"
                                            className="h-9"
                                        />
                                    </div>
                                </div>
                            </SectionCard>

                            {/* 5. Auto-Email (SMTP) Info */}
                            <SectionCard title="Auto-Email (SMTP) Information">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                    <div className="space-y-1">
                                        <FieldLabel limit="max 40 chars">
                                            SMTP Email
                                        </FieldLabel>
                                        <Input
                                            name="SMTP_Email"
                                            value={form.SMTP_Email}
                                            onChange={handleChange}
                                            maxLength={40}
                                            placeholder="smtp@gmail.com"
                                            className="h-9"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <FieldLabel limit="max 25 chars">
                                            Password
                                        </FieldLabel>
                                        <Input
                                            type="password"
                                            name="SMTP_Password"
                                            value={form.SMTP_Password}
                                            onChange={handleChange}
                                            maxLength={25}
                                            placeholder={
                                                editingId
                                                    ? "Leave blank to keep current"
                                                    : "SMTP password"
                                            }
                                            className="h-9"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <FieldLabel limit="max 25 chars">
                                            SMTP Host
                                        </FieldLabel>
                                        <Input
                                            name="SMTP_Host"
                                            value={form.SMTP_Host}
                                            onChange={handleChange}
                                            maxLength={25}
                                            placeholder="smtp.gmail.com"
                                            className="h-9"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <FieldLabel limit="0-65535">
                                            SMTP Port
                                        </FieldLabel>
                                        <Input
                                            type="number"
                                            name="SMTP_Port"
                                            value={form.SMTP_Port}
                                            onChange={handleChange}
                                            min={0}
                                            max={65535}
                                            className="h-9"
                                        />
                                    </div>
                                </div>
                            </SectionCard>

                            {/* 6. Network & Operation Settings */}
                            <SectionCard title="Network & Settings">
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                                    <div className="space-y-1">
                                        <FieldLabel limit="max 15 chars">
                                            IP Address
                                        </FieldLabel>
                                        <Input
                                            name="GPRS_IP_Address"
                                            value={form.GPRS_IP_Address}
                                            onChange={handleChange}
                                            maxLength={15}
                                            placeholder="160.25.62.88"
                                            className="h-9"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <FieldLabel limit="0-65535">
                                            Port
                                        </FieldLabel>
                                        <Input
                                            type="number"
                                            name="GPRS_Port"
                                            value={form.GPRS_Port}
                                            onChange={handleChange}
                                            min={0}
                                            max={65535}
                                            placeholder="3010"
                                            className="h-9"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <FieldLabel limit="max 25 chars">
                                            GPRS APN
                                        </FieldLabel>
                                        <Input
                                            name="GPRS_APN"
                                            value={form.GPRS_APN}
                                            onChange={handleChange}
                                            maxLength={25}
                                            placeholder="www"
                                            className="h-9"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <FieldLabel limit="0-32767">
                                            Offline Data Limit
                                        </FieldLabel>
                                        <Input
                                            type="number"
                                            name="Offline_Data_Limit"
                                            value={form.Offline_Data_Limit}
                                            onChange={handleChange}
                                            min={0}
                                            max={32767}
                                            disabled={form.Working_Mode}
                                            className="h-9"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
                                    <RadioRow
                                        label="Working Mode"
                                        name="Working_Mode"
                                        value={form.Working_Mode}
                                        disabled={!isSuperAdmin}
                                        options={[
                                            { label: "Online", value: true },
                                            { label: "Offline", value: false },
                                        ]}
                                        onChange={handleRadioChange}
                                    />
                                    <RadioRow
                                        label="Ticket Type"
                                        name="Ticket_Type"
                                        value={Number(form.Ticket_Type)}
                                        options={[
                                            { label: "Card", value: 0 },
                                            { label: "QR", value: 1 },
                                            { label: "Both", value: 2 },
                                        ]}
                                        onChange={handleRadioChange}
                                    />
                                    <RadioRow
                                        label="Entry Print"
                                        name="Entry_Print"
                                        value={form.Entry_Print}
                                        disabled={!isSuperAdmin}
                                        options={[
                                            { label: "Enable", value: true },
                                            { label: "Disable", value: false },
                                        ]}
                                        onChange={handleRadioChange}
                                    />
                                    <RadioRow
                                        label="Search Trans."
                                        name="Search_Bit"
                                        value={form.Search_Bit}
                                        options={[
                                            { label: "Enable", value: true },
                                            { label: "Disable", value: false },
                                        ]}
                                        onChange={handleRadioChange}
                                    />
                                    <div className="md:col-span-2">
                                        <RadioRow
                                            label="Vehicle No. Format"
                                            name="Vehicle_No_Format_Bit"
                                            value={form.Vehicle_No_Format_Bit}
                                            options={[
                                                {
                                                    label: "Numeric",
                                                    value: true,
                                                },
                                                {
                                                    label: "AlphaNum",
                                                    value: false,
                                                },
                                            ]}
                                            onChange={handleRadioChange}
                                        />
                                    </div>
                                </div>
                            </SectionCard>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 sm:px-6 py-3 bg-muted/20 shrink-0">
                            <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                                <input
                                    type="checkbox"
                                    name="IsActive"
                                    checked={form.IsActive}
                                    onChange={handleChange}
                                    className="h-4 w-4 accent-primary"
                                />
                                Active
                            </label>
                            <DialogFooter className="sm:justify-end gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() =>
                                        handleDialogOpenChange(false)
                                    }
                                >
                                    Cancel
                                </Button>
                                <Button type="submit" disabled={loading.submit}>
                                    {loading.submit
                                        ? "Saving..."
                                        : editingId
                                          ? "Update Agency"
                                          : "Save Agency"}
                                </Button>
                            </DialogFooter>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default AgencyRegistration;
