import { useState, useEffect, useCallback, useContext, useRef } from "react";
import { Plus, Car, X, Pencil, Search } from "lucide-react";
import PaginationTable from "../../components/PaginationTable";
import apiService from "../../utils/apiService";
import { Context } from "../../utils/Context";
import toaster from "../../utils/toaster";
import AgencyFormSelect from "../../components/AgencyFormSelect";
import {
    bufferToBase64Image,
    formatTimeUTC,
} from "../../utils/helperFunctions";
import {
    MAX_VEHICLE_ICON_BYTES,
    validateVehicleForm,
} from "../../utils/registrationValidation";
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
    Vehicle_Code: "",
    Vehicle_Type: "",
    Vehicle_Order_Index: "",
    Free_Time: 0,
    First_Slot_Time: 0,
    First_Slot_Charge: 0,
    Second_Slot_Time: 0,
    Second_Slot_Charge: 0,
    Vehicle_Number_Ask: false,
    Mobile_No_Ask: false,
    Transporter_Name_Ask: false,
    Remark_Ask: false,
    Topup_Bit: false,
    Topup_Time: 0,
    Topup_Charge: 0,
    Night_Bit: false,
    Night_Time: "00:00",
    Night_Charge: 0,
    Vehicle_Icon: null,
    IsActive: true,
};

const EnableDisableRadio = ({ label, name, value, onChange }) => (
    <div className="flex items-center justify-between gap-3 rounded-md border bg-background px-3 py-2">
        <span className="text-xs font-medium text-foreground">{label}</span>
        <div className="flex items-center gap-3 shrink-0">
            <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                <input
                    type="radio"
                    name={name}
                    checked={value === true}
                    onChange={() => onChange(name, true)}
                    className="h-3.5 w-3.5 accent-primary"
                />
                Enable
            </label>
            <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                <input
                    type="radio"
                    name={name}
                    checked={value === false}
                    onChange={() => onChange(name, false)}
                    className="h-3.5 w-3.5 accent-primary"
                />
                Disable
            </label>
        </div>
    </div>
);

const VehicleRegistration = () => {
    const { user, rowsPerPageMap, setRowsPerPage, activeAgencyId, showAgencyColumn, isSuperAdmin } = useContext(Context);
    const rowsPerPage = rowsPerPageMap["VehicleRegistration"] || 10;
    const [currentPage, setCurrentPage] = useState(1);
    const [data, setData] = useState([]);
    const [tableData, setTableData] = useState([]);
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState({ table: false, submit: false });
    const [sortConfig, setSortConfig] = useState({
        key: "Vehicle_Order_Index",
        direction: "asc",
    });
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [form, setForm] = useState(initialForm);
    const [iconDirty, setIconDirty] = useState(false);
    const [searchInput, setSearchInput] = useState("");
    const [searchQuery, setSearchQuery] = useState("");
    const fileInputRef = useRef(null);

    useEffect(() => {
        const timer = setTimeout(() => {
            setSearchQuery(searchInput.trim());
            setCurrentPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchInput]);

    const fetchVehicles = useCallback(async () => {
        setLoading((prev) => ({ ...prev, table: true }));
        try {
            const params = {
                page: currentPage,
                limit: rowsPerPage,
                agencyId: activeAgencyId,
                sortBy: sortConfig.key,
                sortOrder: sortConfig.direction,
            };
            if (searchQuery) {
                params.search = searchQuery;
            }
            const response = await apiService.get("/registration/vehicles", {
                params,
            });
            if (response?.success) {
                setData(response.data.data);
                setTotalPages(response.data.pagination.totalPages);
            }
        } catch (error) {
            console.error("Error fetching vehicles:", error);
            toaster("error", "Failed to fetch vehicles");
        } finally {
            setLoading((prev) => ({ ...prev, table: false }));
        }
    }, [currentPage, activeAgencyId, rowsPerPage, sortConfig, searchQuery]);

    useEffect(() => {
        fetchVehicles();
    }, [fetchVehicles]);

    const columns = [
        ...(showAgencyColumn ? [{ key: "Agency_ID", header: "AGENCY ID" }] : []),
        { key: "SrNo", header: "Sr.", isShortable: false },
        { key: "Vehicle_Code", header: "Code", isShortable: true },
        { key: "Vehicle_Type", header: "Vehicle Type", isShortable: true },
        { key: "Vehicle_Order_Index", header: "Order", isShortable: true },
        { key: "Free_Time", header: "Free Time", isShortable: true },
        { key: "First_Slot_Time", header: "1'st Time", isShortable: true },
        { key: "First_Slot_Charge", header: "1'st Charge", isShortable: true },
        { key: "Second_Slot_Time", header: "2'nd Time", isShortable: true },
        {
            key: "Second_Slot_Charge",
            header: "2'nd Charge",
            isShortable: true,
        },
        { key: "Topup_Time", header: "Top Time", isShortable: true },
        { key: "Topup_Charge", header: "Top Charge", isShortable: true },
        { key: "Night_Time_Label", header: "Night Time", isShortable: true },
        { key: "Night_Charge", header: "Night Charge", isShortable: true },
        { key: "Vehicle_Icon_Col", header: "Vehicle Icon", isShortable: false },
        { key: "Status_Col", header: "Status", isShortable: true },
        { key: "EditCol", header: "Edit", isShortable: false },
    ];

    const handleOpenAdd = () => {
        setEditingId(null);
        setForm({
            ...initialForm,
            Agency_ID: activeAgencyId === "all" ? "" : String(activeAgencyId),
        });
        setIconDirty(false);
        setIsAddOpen(true);
    };

    const handleOpenEdit = useCallback((vehicle) => {
        const iconUrl = vehicle.Vehicle_Icon
            ? bufferToBase64Image(vehicle.Vehicle_Icon)
            : null;
        const formattedTime = vehicle.Night_Time
            ? formatTimeUTC(vehicle.Night_Time).slice(0, 5)
            : "00:00";

        setEditingId(vehicle.Vehicle_ID);
        setForm({
            Agency_ID: vehicle.Agency_ID != null ? String(vehicle.Agency_ID) : "",
            Vehicle_Code: vehicle.Vehicle_Code || "",
            Vehicle_Type: vehicle.Vehicle_Type || "",
            Vehicle_Order_Index: vehicle.Vehicle_Order_Index ?? "",
            Free_Time: vehicle.Free_Time ?? 0,
            First_Slot_Time: vehicle.First_Slot_Time ?? 0,
            First_Slot_Charge: vehicle.First_Slot_Charge ?? 0,
            Second_Slot_Time: vehicle.Second_Slot_Time ?? 0,
            Second_Slot_Charge: vehicle.Second_Slot_Charge ?? 0,
            Vehicle_Number_Ask: Boolean(vehicle.Vehicle_Number_Ask),
            Mobile_No_Ask: Boolean(vehicle.Mobile_No_Ask),
            Transporter_Name_Ask: Boolean(vehicle.Transporter_Name_Ask),
            Remark_Ask: Boolean(vehicle.Remark_Ask),
            Topup_Bit: Boolean(vehicle.Topup_Bit),
            Topup_Time: vehicle.Topup_Time ?? 0,
            Topup_Charge: vehicle.Topup_Charge ?? 0,
            Night_Bit: Boolean(vehicle.Night_Bit),
            Night_Time: formattedTime === "--" ? "00:00" : formattedTime,
            Night_Charge: vehicle.Night_Charge ?? 0,
            Vehicle_Icon: iconUrl,
            IsActive: Boolean(vehicle.IsActive),
        });
        setIconDirty(false);
        setIsAddOpen(true);
    }, []);

    useEffect(() => {
        const rows = data.map((d, i) => {
            const iconSrc = d.Vehicle_Icon
                ? bufferToBase64Image(d.Vehicle_Icon)
                : null;
            return {
                ...d,
                SrNo: rowsPerPage * (currentPage - 1) + (i + 1),
                Night_Time_Label: d.Night_Time
                    ? formatTimeUTC(d.Night_Time)
                    : "00:00:00",
                Vehicle_Icon_Col: iconSrc ? (
                    <img
                        src={iconSrc}
                        alt={d.Vehicle_Type}
                        className="h-6 w-6 object-contain mx-auto rounded"
                    />
                ) : (
                    <span className="inline-flex items-center justify-center h-5 w-5 rounded border border-red-300 bg-red-50 text-red-600">
                        <X className="h-3.5 w-3.5" />
                    </span>
                ),
                Status_Col: (
                    <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                            d.IsActive
                                ? "bg-green-100 text-green-700"
                                : "bg-red-100 text-red-700"
                        }`}
                    >
                        {d.IsActive ? "Active" : "Inactive"}
                    </span>
                ),
                EditCol: (
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 mx-auto"
                        title="Edit vehicle"
                        onClick={() => handleOpenEdit(d)}
                    >
                        <Pencil className="h-3.5 w-3.5" />
                    </Button>
                ),
            };
        });
        setTableData(rows);
    }, [data, rowsPerPage, currentPage, handleOpenEdit]);

    const handleSort = (columnKey, order) => {
        const sortMap = { Night_Time_Label: "Night_Time", Status_Col: "IsActive" };
        setSortConfig({
            key: sortMap[columnKey] || columnKey,
            direction: order,
        });
        setCurrentPage(1);
    };

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setForm((prev) => ({
            ...prev,
            [name]: type === "checkbox" ? checked : value,
        }));
    };

    const handleRadioChange = (name, boolValue) => {
        setForm((prev) => ({
            ...prev,
            [name]: boolValue,
            ...(name === "Topup_Bit" && !boolValue
                ? { Topup_Time: 0, Topup_Charge: 0 }
                : {}),
            ...(name === "Night_Bit" && !boolValue
                ? { Night_Time: "00:00", Night_Charge: 0 }
                : {}),
        }));
    };

    const handleIconSelect = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > MAX_VEHICLE_ICON_BYTES) {
            toaster("error", "Vehicle icon size must not exceed 20 KB");
            e.target.value = "";
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            setForm((prev) => ({ ...prev, Vehicle_Icon: reader.result }));
            setIconDirty(true);
        };
        reader.readAsDataURL(file);
        e.target.value = "";
    };

    const handleIconRemove = () => {
        setForm((prev) => ({ ...prev, Vehicle_Icon: null }));
        setIconDirty(true);
    };

    const handleReset = () => {
        setForm(initialForm);
        setEditingId(null);
        setIconDirty(false);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const validationError = validateVehicleForm(form);
        if (validationError) {
            toaster("error", validationError);
            return;
        }

        if (isSuperAdmin && !form.Agency_ID) {
            toaster("error", "Please select an agency");
            return;
        }

        const payload = {
            ...form,
            Vehicle_Order_Index: Number(form.Vehicle_Order_Index) || 1,
            Free_Time: Number(form.Free_Time) || 0,
            First_Slot_Time: Number(form.First_Slot_Time) || 0,
            First_Slot_Charge: Number(form.First_Slot_Charge) || 0,
            Second_Slot_Time: Number(form.Second_Slot_Time) || 0,
            Second_Slot_Charge: Number(form.Second_Slot_Charge) || 0,
            Topup_Time: form.Topup_Bit ? Number(form.Topup_Time) || 0 : 0,
            Topup_Charge: form.Topup_Bit ? Number(form.Topup_Charge) || 0 : 0,
            Night_Time: form.Night_Bit ? form.Night_Time || "00:00" : "00:00",
            Night_Charge: form.Night_Bit ? Number(form.Night_Charge) || 0 : 0,
            Agency_ID: isSuperAdmin
                ? Number(form.Agency_ID)
                : Number(activeAgencyId) || 1,
        };

        if (editingId && !iconDirty) {
            delete payload.Vehicle_Icon;
        }

        setLoading((prev) => ({ ...prev, submit: true }));
        try {
            const response = editingId
                ? await apiService.put(
                      `/registration/vehicles/${editingId}`,
                      payload
                  )
                : await apiService.post("/registration/vehicles", payload);

            if (response?.success) {
                toaster(
                    "success",
                    editingId
                        ? "Vehicle updated successfully"
                        : "Vehicle registered successfully"
                );
                setIsAddOpen(false);
                handleReset();
                fetchVehicles();
            } else {
                toaster(
                    "error",
                    response?.message || "Failed to save vehicle"
                );
            }
        } catch (error) {
            console.error("Error saving vehicle:", error);
            toaster(
                "error",
                error?.response?.data?.message || "Failed to save vehicle"
            );
        } finally {
            setLoading((prev) => ({ ...prev, submit: false }));
        }
    };

    return (
        <div className="p-2 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3 px-2 pt-2">
                <div className="flex items-center gap-2">
                    <Car className="h-5 w-5 text-primary" />
                    <h2 className="text-lg font-bold text-foreground">
                        Vehicle Master
                    </h2>
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                    <div className="relative flex-1 sm:w-64">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                        <Input
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            placeholder="Search by code or type..."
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
                    <Button
                        onClick={handleOpenAdd}
                        size="sm"
                        className="gap-1.5 h-9 shrink-0"
                    >
                        <Plus className="h-4 w-4" />
                        Add Vehicle
                    </Button>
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
                        setRowsPerPage("VehicleRegistration", val);
                        setCurrentPage(1);
                    }}
                />
            )}

            <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
                <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>
                            {editingId ? "Edit Vehicle" : "Add Vehicle"}
                        </DialogTitle>
                        <DialogDescription>
                            Configure vehicle details, ask options, slot rates,
                            top-up, night mode, and icon.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmit} className="space-y-4 pt-1">
                        <div className="rounded-lg border p-4 space-y-3 bg-muted/10">
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                Basic Information
                            </h4>
                            <AgencyFormSelect
                                value={form.Agency_ID}
                                onChange={(val) =>
                                    setForm((prev) => ({ ...prev, Agency_ID: val }))
                                }
                            />
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="flex flex-col gap-1.5">
                                    <label className="text-xs font-medium text-foreground">
                                        Code (1-3 chars) *
                                    </label>
                                    <Input
                                        name="Vehicle_Code"
                                        value={form.Vehicle_Code}
                                        onChange={handleChange}
                                        minLength={1}
                                        maxLength={3}
                                        placeholder="e.g. V1"
                                        className="h-9"
                                        required
                                    />
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <label className="text-xs font-medium text-foreground">
                                        Vehicle Type (1-25 chars) *
                                    </label>
                                    <Input
                                        name="Vehicle_Type"
                                        value={form.Vehicle_Type}
                                        onChange={handleChange}
                                        minLength={1}
                                        maxLength={25}
                                        placeholder="e.g. BIKE"
                                        className="h-9"
                                        required
                                    />
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <label className="text-xs font-medium text-foreground">
                                        Order Index (1-255)
                                    </label>
                                    <Input
                                        type="number"
                                        name="Vehicle_Order_Index"
                                        value={form.Vehicle_Order_Index}
                                        onChange={handleChange}
                                        min={1}
                                        max={255}
                                        placeholder="1"
                                        className="h-9"
                                    />
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <label className="text-xs font-medium text-foreground">
                                        First Free Time (0-255 Min)
                                    </label>
                                    <Input
                                        type="number"
                                        name="Free_Time"
                                        value={form.Free_Time}
                                        onChange={handleChange}
                                        min={0}
                                        max={255}
                                        className="h-9"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="rounded-lg border p-4 space-y-3 bg-muted/10">
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                Ask Options
                            </h4>
                            <div className="grid grid-cols-1 gap-3">
                                <EnableDisableRadio
                                    label="Vehicle No. Ask"
                                    name="Vehicle_Number_Ask"
                                    value={form.Vehicle_Number_Ask}
                                    onChange={handleRadioChange}
                                />
                                <EnableDisableRadio
                                    label="Mobile No. Ask"
                                    name="Mobile_No_Ask"
                                    value={form.Mobile_No_Ask}
                                    onChange={handleRadioChange}
                                />
                                <EnableDisableRadio
                                    label="Transporter Name Ask"
                                    name="Transporter_Name_Ask"
                                    value={form.Transporter_Name_Ask}
                                    onChange={handleRadioChange}
                                />
                                <EnableDisableRadio
                                    label="Remark Ask"
                                    name="Remark_Ask"
                                    value={form.Remark_Ask}
                                    onChange={handleRadioChange}
                                />
                            </div>
                        </div>

                        <div className="rounded-lg border p-4 space-y-3 bg-muted/10">
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                Slot Charges
                            </h4>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="flex flex-col gap-1.5">
                                    <label className="text-xs font-medium text-foreground">
                                        First Slot Time (0-32767 Min)
                                    </label>
                                    <Input
                                        type="number"
                                        name="First_Slot_Time"
                                        value={form.First_Slot_Time}
                                        onChange={handleChange}
                                        min={0}
                                        max={32767}
                                        className="h-9"
                                    />
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <label className="text-xs font-medium text-foreground">
                                        First Slot Charge (0-32767 Rs.)
                                    </label>
                                    <Input
                                        type="number"
                                        name="First_Slot_Charge"
                                        value={form.First_Slot_Charge}
                                        onChange={handleChange}
                                        min={0}
                                        max={32767}
                                        className="h-9"
                                    />
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <label className="text-xs font-medium text-foreground">
                                        Second Slot Time (0-32767 Min)
                                    </label>
                                    <Input
                                        type="number"
                                        name="Second_Slot_Time"
                                        value={form.Second_Slot_Time}
                                        onChange={handleChange}
                                        min={0}
                                        max={32767}
                                        className="h-9"
                                    />
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <label className="text-xs font-medium text-foreground">
                                        Second Slot Charge (0-32767 Rs.)
                                    </label>
                                    <Input
                                        type="number"
                                        name="Second_Slot_Charge"
                                        value={form.Second_Slot_Charge}
                                        onChange={handleChange}
                                        min={0}
                                        max={32767}
                                        className="h-9"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="rounded-lg border p-4 space-y-3 bg-muted/10">
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                Top-Up Mode
                            </h4>
                            <EnableDisableRadio
                                label="Top-Up Mode"
                                name="Topup_Bit"
                                value={form.Topup_Bit}
                                onChange={handleRadioChange}
                            />
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="flex flex-col gap-1.5">
                                    <label className="text-xs font-medium text-foreground">
                                        Top-Up Time (0-32767 Hours)
                                    </label>
                                    <Input
                                        type="number"
                                        name="Topup_Time"
                                        value={form.Topup_Time}
                                        onChange={handleChange}
                                        min={0}
                                        max={32767}
                                        disabled={!form.Topup_Bit}
                                        className="h-9"
                                    />
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <label className="text-xs font-medium text-foreground">
                                        Top-Up Charge (0-32767 Rs.)
                                    </label>
                                    <Input
                                        type="number"
                                        name="Topup_Charge"
                                        value={form.Topup_Charge}
                                        onChange={handleChange}
                                        min={0}
                                        max={32767}
                                        disabled={!form.Topup_Bit}
                                        className="h-9"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="rounded-lg border p-4 space-y-3 bg-muted/10">
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                Night Mode
                            </h4>
                            <EnableDisableRadio
                                label="Night Mode"
                                name="Night_Bit"
                                value={form.Night_Bit}
                                onChange={handleRadioChange}
                            />
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="flex flex-col gap-1.5">
                                    <label className="text-xs font-medium text-foreground">
                                        Night Time (00:00-23:59)
                                    </label>
                                    <Input
                                        type="time"
                                        name="Night_Time"
                                        value={form.Night_Time}
                                        onChange={handleChange}
                                        disabled={!form.Night_Bit}
                                        className="h-9"
                                    />
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <label className="text-xs font-medium text-foreground">
                                        Night Charge (0-32767 Rs.)
                                    </label>
                                    <Input
                                        type="number"
                                        name="Night_Charge"
                                        value={form.Night_Charge}
                                        onChange={handleChange}
                                        min={0}
                                        max={32767}
                                        disabled={!form.Night_Bit}
                                        className="h-9"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="rounded-lg border p-4 space-y-3 bg-muted/10">
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                Vehicle Icon (Max 20 KB)
                            </h4>
                            <div className="flex flex-wrap items-center gap-4">
                                <div className="h-20 w-28 border rounded-md bg-background flex items-center justify-center overflow-hidden shrink-0">
                                    {form.Vehicle_Icon ? (
                                        <img
                                            src={form.Vehicle_Icon}
                                            alt="Vehicle Icon"
                                            className="max-h-full max-w-full object-contain"
                                        />
                                    ) : (
                                        <span className="text-[11px] text-muted-foreground">
                                            No Icon
                                        </span>
                                    )}
                                </div>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/*"
                                    onChange={handleIconSelect}
                                    className="hidden"
                                />
                                <div className="flex items-center gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className="h-9 w-24"
                                        onClick={() =>
                                            fileInputRef.current?.click()
                                        }
                                    >
                                        Select
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className="h-9 w-24"
                                        onClick={handleIconRemove}
                                        disabled={!form.Vehicle_Icon}
                                    >
                                        Remove
                                    </Button>
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t">
                            <label className="flex items-center gap-2 text-sm cursor-pointer">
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
                                    onClick={handleReset}
                                    className="h-9 w-24"
                                >
                                    Reset
                                </Button>
                                <Button
                                    type="submit"
                                    disabled={loading.submit}
                                    className="h-9 w-24"
                                >
                                    {loading.submit ? "Saving..." : "Save"}
                                </Button>
                            </DialogFooter>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default VehicleRegistration;
