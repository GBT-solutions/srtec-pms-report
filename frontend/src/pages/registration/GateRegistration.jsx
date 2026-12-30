import { useState, useEffect, useCallback, useContext } from "react";
import { Plus, DoorOpen, Pencil, Search, X } from "lucide-react";
import PaginationTable from "../../components/PaginationTable";
import apiService from "../../utils/apiService";
import { Context } from "../../utils/Context";
import toaster from "../../utils/toaster";
import AgencyFormSelect from "../../components/AgencyFormSelect";
import { formatTimestamp } from "../../utils/helperFunctions";
import { validateGateForm } from "../../utils/registrationValidation";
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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "../../components/ui/select";

const initialForm = {
    Gate_Code: "",
    Gate_Name: "",
    Gate_SN: "",
    Gate_Direction: "0",
    IsActive: true,
};

const getDirectionLabel = (dir) => {
    if (Number(dir) === 0) return "Entry";
    if (Number(dir) === 1) return "Exit";
    if (Number(dir) === 2) return "Entry + Exit";
    return String(dir ?? "--");
};

const GateRegistration = () => {
    const { user, rowsPerPageMap, setRowsPerPage, activeAgencyId, showAgencyColumn, isSuperAdmin } = useContext(Context);
    const rowsPerPage = rowsPerPageMap["GateRegistration"] || 10;
    const [currentPage, setCurrentPage] = useState(1);
    const [data, setData] = useState([]);
    const [tableData, setTableData] = useState([]);
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState({ table: false, submit: false });
    const [sortConfig, setSortConfig] = useState({
        key: "Gate_ID",
        direction: "asc",
    });
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [form, setForm] = useState(initialForm);
    const [searchInput, setSearchInput] = useState("");
    const [searchQuery, setSearchQuery] = useState("");
    const [directionFilter, setDirectionFilter] = useState("all");

    useEffect(() => {
        const timer = setTimeout(() => {
            setSearchQuery(searchInput.trim());
            setCurrentPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchInput]);

    const fetchGates = useCallback(async () => {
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
            if (directionFilter !== "all") {
                params.direction = directionFilter;
            }
            const response = await apiService.get("/registration/gates", {
                params,
            });
            if (response?.success) {
                setData(response.data.data);
                setTotalPages(response.data.pagination.totalPages);
            }
        } catch (error) {
            console.error("Error fetching gates:", error);
            toaster("error", "Failed to fetch gates");
        } finally {
            setLoading((prev) => ({ ...prev, table: false }));
        }
    }, [
        currentPage,
        activeAgencyId,
        rowsPerPage,
        sortConfig,
        searchQuery,
        directionFilter,
    ]);

    useEffect(() => {
        fetchGates();
    }, [fetchGates]);

    const columns = [
        ...(showAgencyColumn ? [{ key: "Agency_ID", header: "AGENCY ID" }] : []),
        { key: "SrNo", header: "SR.", isShortable: false },
        { key: "Gate_ID", header: "ID", isShortable: true },
        { key: "Gate_Code", header: "CODE", isShortable: true },
        { key: "Gate_Name", header: "GATE NAME", isShortable: true },
        { key: "Gate_SN", header: "GATE S/N", isShortable: true },
        { key: "Direction_Label", header: "DIRECTION", isShortable: true },
        { key: "SQL_MDTM", header: "UPDATED AT", isShortable: true },
        { key: "Status", header: "STATUS", isShortable: true },
        { key: "EditCol", header: "EDIT", isShortable: false },
    ];

    const handleOpenAdd = () => {
        setEditingId(null);
        setForm({
            ...initialForm,
            Agency_ID: activeAgencyId === "all" ? "" : String(activeAgencyId),
        });
        setIsAddOpen(true);
    };

    const handleOpenEdit = useCallback((gate) => {
        setEditingId(gate.Gate_ID);
        setForm({
            Agency_ID: gate.Agency_ID != null ? String(gate.Agency_ID) : "",
            Gate_Code: gate.Gate_Code || "",
            Gate_Name: gate.Gate_Name || "",
            Gate_SN: gate.Gate_SN || "",
            Gate_Direction: String(gate.Gate_Direction ?? 0),
            IsActive: Boolean(gate.IsActive),
        });
        setIsAddOpen(true);
    }, []);

    useEffect(() => {
        const rows = data.map((d, i) => ({
            ...d,
            SrNo: rowsPerPage * (currentPage - 1) + (i + 1),
            Direction_Label: getDirectionLabel(d.Gate_Direction),
            SQL_MDTM: d.SQL_MDTM ? formatTimestamp(d.SQL_MDTM) : "--",
            Status: d.IsActive ? (
                <span className="text-green-600 font-semibold">ACTIVE</span>
            ) : (
                <span className="text-red-600 font-semibold">INACTIVE</span>
            ),
            EditCol: (
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 mx-auto"
                    title="Edit gate"
                    onClick={() => handleOpenEdit(d)}
                >
                    <Pencil className="h-3.5 w-3.5" />
                </Button>
            ),
        }));
        setTableData(rows);
    }, [data, rowsPerPage, currentPage, handleOpenEdit]);

    const handleSort = (columnKey, order) => {
        const sortMap = { Direction_Label: "Gate_Direction" };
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

    const handleSubmit = async (e) => {
        e.preventDefault();
        const validationError = validateGateForm(form);
        if (validationError) {
            toaster("error", validationError);
            return;
        }

        if (isSuperAdmin && !form.Agency_ID) {
            toaster("error", "Please select an agency");
            return;
        }

        setLoading((prev) => ({ ...prev, submit: true }));
        try {
            const payload = {
                ...form,
                Gate_Direction: Number(form.Gate_Direction),
                Agency_ID: isSuperAdmin
                    ? Number(form.Agency_ID)
                    : Number(activeAgencyId) || 1,
            };
            const response = editingId
                ? await apiService.put(
                      `/registration/gates/${editingId}`,
                      payload
                  )
                : await apiService.post("/registration/gates", payload);
            if (response?.success) {
                toaster(
                    "success",
                    editingId
                        ? "Gate updated successfully"
                        : "Gate registered successfully"
                );
                setIsAddOpen(false);
                setEditingId(null);
                setForm(initialForm);
                fetchGates();
            } else {
                toaster("error", response?.message || "Failed to save gate");
            }
        } catch (error) {
            console.error("Error saving gate:", error);
            toaster(
                "error",
                error?.response?.data?.message || "Failed to save gate"
            );
        } finally {
            setLoading((prev) => ({ ...prev, submit: false }));
        }
    };

    const handleDialogOpenChange = (open) => {
        setIsAddOpen(open);
        if (!open) {
            setEditingId(null);
            setForm(initialForm);
        }
    };

    return (
        <div className="p-2 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3 px-2 pt-2">
                <div className="flex items-center gap-2">
                    <DoorOpen className="h-5 w-5 text-primary" />
                    <h2 className="text-lg font-bold text-foreground">
                        Gate Registration
                    </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                    <div className="relative flex-1 sm:w-64">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                        <Input
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            placeholder="Search by code, name or S/N..."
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
                    <Select
                        value={directionFilter}
                        onValueChange={(value) => {
                            setDirectionFilter(value);
                            setCurrentPage(1);
                        }}
                    >
                        <SelectTrigger className="h-9 w-[140px]">
                            <SelectValue placeholder="Direction" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All</SelectItem>
                            <SelectItem value="0">Entry</SelectItem>
                            <SelectItem value="1">Exit</SelectItem>
                            <SelectItem value="2">Entry + Exit</SelectItem>
                        </SelectContent>
                    </Select>
                    <Button
                        onClick={handleOpenAdd}
                        size="sm"
                        className="gap-1.5 h-9 shrink-0"
                    >
                        <Plus className="h-4 w-4" />
                        Add Gate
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
                        setRowsPerPage("GateRegistration", val);
                        setCurrentPage(1);
                    }}
                />
            )}

            <Dialog open={isAddOpen} onOpenChange={handleDialogOpenChange}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {editingId ? "Edit Gate" : "Add Gate"}
                        </DialogTitle>
                        <DialogDescription>
                            {editingId
                                ? "Update the gate details or status."
                                : "Enter gate details to register a new gate."}
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <AgencyFormSelect
                            value={form.Agency_ID}
                            onChange={(val) =>
                                setForm((prev) => ({ ...prev, Agency_ID: val }))
                            }
                        />
                        <div className="space-y-1">
                            <label className="text-xs font-medium text-foreground">
                                Gate Code (1-3 chars) *
                            </label>
                            <Input
                                name="Gate_Code"
                                value={form.Gate_Code}
                                onChange={handleChange}
                                minLength={1}
                                maxLength={3}
                                placeholder="e.g. G1"
                                className="h-9"
                                required
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs font-medium text-foreground">
                                Gate Name (1-25 chars) *
                            </label>
                            <Input
                                name="Gate_Name"
                                value={form.Gate_Name}
                                onChange={handleChange}
                                minLength={1}
                                maxLength={25}
                                placeholder="e.g. Main Entry Gate"
                                className="h-9"
                                required
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs font-medium text-foreground">
                                Gate S/N (1-15 chars) *
                            </label>
                            <Input
                                name="Gate_SN"
                                value={form.Gate_SN}
                                onChange={handleChange}
                                minLength={1}
                                maxLength={15}
                                placeholder="Enter gate serial number"
                                className="h-9"
                                required
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs font-medium text-foreground">
                                Direction
                            </label>
                            <Select
                                value={form.Gate_Direction}
                                onValueChange={(value) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        Gate_Direction: value,
                                    }))
                                }
                            >
                                <SelectTrigger className="w-full h-9">
                                    <SelectValue placeholder="Select direction" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="0">Entry</SelectItem>
                                    <SelectItem value="1">Exit</SelectItem>
                                    <SelectItem value="2">
                                        Entry + Exit
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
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
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => handleDialogOpenChange(false)}
                            >
                                Cancel
                            </Button>
                            <Button type="submit" disabled={loading.submit}>
                                {loading.submit
                                    ? "Saving..."
                                    : editingId
                                      ? "Update Gate"
                                      : "Save Gate"}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default GateRegistration;
