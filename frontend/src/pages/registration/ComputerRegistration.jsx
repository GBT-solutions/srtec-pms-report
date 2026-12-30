import { useState, useEffect, useCallback, useContext } from "react";
import { Plus, Monitor, Pencil, Search, X } from "lucide-react";
import PaginationTable from "../../components/PaginationTable";
import apiService from "../../utils/apiService";
import { Context } from "../../utils/Context";
import toaster from "../../utils/toaster";
import AgencyFormSelect from "../../components/AgencyFormSelect";
import { formatTimestamp } from "../../utils/helperFunctions";
import { validateComputerForm } from "../../utils/registrationValidation";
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
    Computer_Code: "",
    Computer_SN: "",
    IsActive: true,
};

const ComputerRegistration = () => {
    const { user, rowsPerPageMap, setRowsPerPage, activeAgencyId, showAgencyColumn, isSuperAdmin } = useContext(Context);
    const rowsPerPage = rowsPerPageMap["ComputerRegistration"] || 10;
    const [currentPage, setCurrentPage] = useState(1);
    const [data, setData] = useState([]);
    const [tableData, setTableData] = useState([]);
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState({ table: false, submit: false });
    const [sortConfig, setSortConfig] = useState({
        key: "Computer_ID",
        direction: "asc",
    });
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [form, setForm] = useState(initialForm);
    const [searchInput, setSearchInput] = useState("");
    const [searchQuery, setSearchQuery] = useState("");

    useEffect(() => {
        const timer = setTimeout(() => {
            setSearchQuery(searchInput.trim());
            setCurrentPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchInput]);

    const fetchComputers = useCallback(async () => {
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
            const response = await apiService.get("/registration/computers", {
                params,
            });
            if (response?.success) {
                setData(response.data.data);
                setTotalPages(response.data.pagination.totalPages);
            }
        } catch (error) {
            console.error("Error fetching computers:", error);
            toaster("error", "Failed to fetch computers");
        } finally {
            setLoading((prev) => ({ ...prev, table: false }));
        }
    }, [currentPage, activeAgencyId, rowsPerPage, sortConfig, searchQuery]);

    useEffect(() => {
        fetchComputers();
    }, [fetchComputers]);

    const columns = [
        ...(showAgencyColumn ? [{ key: "Agency_ID", header: "AGENCY ID" }] : []),
        { key: "SrNo", header: "SR.", isShortable: false },
        { key: "Computer_ID", header: "ID", isShortable: true },
        { key: "Computer_Code", header: "COMPUTER CODE", isShortable: true },
        { key: "Computer_SN", header: "COMPUTER S/N", isShortable: true },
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

    const handleOpenEdit = useCallback((computer) => {
        setEditingId(computer.Computer_ID);
        setForm({
            Agency_ID: computer.Agency_ID != null ? String(computer.Agency_ID) : "",
            Computer_Code: computer.Computer_Code || "",
            Computer_SN: computer.Computer_SN || "",
            IsActive: Boolean(computer.IsActive),
        });
        setIsAddOpen(true);
    }, []);

    useEffect(() => {
        const rows = data.map((d, i) => ({
            ...d,
            SrNo: rowsPerPage * (currentPage - 1) + (i + 1),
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
                    title="Edit computer"
                    onClick={() => handleOpenEdit(d)}
                >
                    <Pencil className="h-3.5 w-3.5" />
                </Button>
            ),
        }));
        setTableData(rows);
    }, [data, rowsPerPage, currentPage, handleOpenEdit]);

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

    const handleSubmit = async (e) => {
        e.preventDefault();
        const validationError = validateComputerForm(form);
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
                Agency_ID: isSuperAdmin
                    ? Number(form.Agency_ID)
                    : Number(activeAgencyId) || 1,
            };
            const response = editingId
                ? await apiService.put(
                      `/registration/computers/${editingId}`,
                      payload
                  )
                : await apiService.post("/registration/computers", payload);
            if (response?.success) {
                toaster(
                    "success",
                    editingId
                        ? "Computer updated successfully"
                        : "Computer registered successfully"
                );
                setIsAddOpen(false);
                setEditingId(null);
                setForm(initialForm);
                fetchComputers();
            } else {
                toaster(
                    "error",
                    response?.message || "Failed to save computer"
                );
            }
        } catch (error) {
            console.error("Error saving computer:", error);
            toaster(
                "error",
                error?.response?.data?.message || "Failed to save computer"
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
                    <Monitor className="h-5 w-5 text-primary" />
                    <h2 className="text-lg font-bold text-foreground">
                        Computer Registration
                    </h2>
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                    <div className="relative flex-1 sm:w-64">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                        <Input
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            placeholder="Search by code or S/N..."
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
                        Add Computer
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
                        setRowsPerPage("ComputerRegistration", val);
                        setCurrentPage(1);
                    }}
                />
            )}

            <Dialog open={isAddOpen} onOpenChange={handleDialogOpenChange}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {editingId ? "Edit Computer" : "Add Computer"}
                        </DialogTitle>
                        <DialogDescription>
                            {editingId
                                ? "Update the computer code, serial number, or status."
                                : "Enter the computer code and serial number to register."}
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
                                Computer Code (1-7 chars) *
                            </label>
                            <Input
                                name="Computer_Code"
                                value={form.Computer_Code}
                                onChange={handleChange}
                                minLength={1}
                                maxLength={7}
                                placeholder="e.g. PC01"
                                className="h-9"
                                required
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs font-medium text-foreground">
                                Computer S/N (UUID) (1-36 chars) *
                            </label>
                            <Input
                                name="Computer_SN"
                                value={form.Computer_SN}
                                onChange={handleChange}
                                minLength={1}
                                maxLength={36}
                                placeholder="Enter computer serial / UUID"
                                className="h-9"
                                required
                            />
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
                                      ? "Update Computer"
                                      : "Save Computer"}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default ComputerRegistration;
