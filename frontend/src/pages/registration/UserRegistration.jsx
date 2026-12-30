import { useState, useEffect, useCallback, useContext, useRef } from "react";
import { Plus, Users, Pencil, Search, X } from "lucide-react";
import PaginationTable from "../../components/PaginationTable";
import apiService from "../../utils/apiService";
import { Context } from "../../utils/Context";
import toaster from "../../utils/toaster";
import AgencyFormSelect from "../../components/AgencyFormSelect";
import {
    bufferToBase64Image,
    formatDate,
} from "../../utils/helperFunctions";
import {
    MAX_USER_IMAGE_BYTES,
    MAX_ID_PROOF_IMAGE_BYTES,
    validateUserForm,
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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "../../components/ui/select";

const initialForm = {
    User_Type: "",
    User_Name: "",
    User_LoginID: "",
    User_Password: "",
    User_Mobile_No: "",
    User_Address: "",
    User_ID_Proof_No: "",
    User_DoB: "",
    User_Joining_Date: "",
    User_Image: null,
    User_ID_Proof_Image: null,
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

const UserRegistration = () => {
    const { user, rowsPerPageMap, setRowsPerPage, activeAgencyId, showAgencyColumn, isSuperAdmin } = useContext(Context);
    const rowsPerPage = rowsPerPageMap["UserRegistration"] || 10;
    const [currentPage, setCurrentPage] = useState(1);
    const [data, setData] = useState([]);
    const [userTypes, setUserTypes] = useState([]);
    const [tableData, setTableData] = useState([]);
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState({ table: false, submit: false });
    const [sortConfig, setSortConfig] = useState({
        key: "User_ID",
        direction: "asc",
    });
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [form, setForm] = useState(initialForm);
    const [userImageDirty, setUserImageDirty] = useState(false);
    const [idProofImageDirty, setIdProofImageDirty] = useState(false);
    const [searchInput, setSearchInput] = useState("");
    const [searchQuery, setSearchQuery] = useState("");
    const [roleFilter, setRoleFilter] = useState("all");
    const userImageRef = useRef(null);
    const idProofImageRef = useRef(null);

    useEffect(() => {
        const timer = setTimeout(() => {
            setSearchQuery(searchInput.trim());
            setCurrentPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchInput]);

    const fetchUsers = useCallback(async () => {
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
            if (roleFilter !== "all") {
                params.userType = roleFilter;
            }
            const response = await apiService.get("/registration/users", {
                params,
            });
            if (response?.success) {
                setData(response.data.data);
                setTotalPages(response.data.pagination.totalPages);
            }
        } catch (error) {
            console.error("Error fetching users:", error);
            toaster("error", "Failed to fetch users");
        } finally {
            setLoading((prev) => ({ ...prev, table: false }));
        }
    }, [
        currentPage,
        activeAgencyId,
        rowsPerPage,
        sortConfig,
        searchQuery,
        roleFilter,
    ]);

    const fetchUserTypes = useCallback(async () => {
        try {
            const response = await apiService.get("/registration/user-types");
            if (response?.success && Array.isArray(response.data)) {
                setUserTypes(response.data);
            }
        } catch (error) {
            console.error("Error fetching user types:", error);
        }
    }, []);

    useEffect(() => {
        fetchUsers();
    }, [fetchUsers]);

    useEffect(() => {
        fetchUserTypes();
    }, [fetchUserTypes]);

    const columns = [
        ...(showAgencyColumn ? [{ key: "Agency_ID", header: "AGENCY ID" }] : []),
        { key: "SrNo", header: "SR.", isShortable: false },
        { key: "User_ID", header: "ID", isShortable: true },
        { key: "User_Image_Col", header: "PHOTO", isShortable: false },
        { key: "User_Name", header: "NAME", isShortable: true },
        { key: "User_LoginID", header: "LOGIN ID", isShortable: true },
        { key: "User_Rights", header: "ROLE", isShortable: true },
        { key: "User_Mobile_No", header: "MOBILE", isShortable: true },
        { key: "User_ID_Proof_No", header: "ID PROOF", isShortable: false },
        {
            key: "User_Joining_Date",
            header: "JOINING DATE",
            isShortable: true,
        },
        { key: "Status", header: "STATUS", isShortable: true },
        { key: "EditCol", header: "EDIT", isShortable: false },
    ];

    const resetFormState = () => {
        setEditingId(null);
        setForm(initialForm);
        setUserImageDirty(false);
        setIdProofImageDirty(false);
    };

    const handleOpenAdd = () => {
        resetFormState();
        setForm({
            ...initialForm,
            Agency_ID: activeAgencyId === "all" ? "" : String(activeAgencyId),
        });
        setIsAddOpen(true);
    };

    const handleOpenEdit = useCallback((u) => {
        const userImgSrc = u.User_Image
            ? bufferToBase64Image(u.User_Image)
            : null;
        const idProofSrc = u.User_ID_Proof_Image
            ? bufferToBase64Image(u.User_ID_Proof_Image)
            : null;
        setEditingId(u.User_ID);
        setForm({
            Agency_ID: u.Agency_ID != null ? String(u.Agency_ID) : "",
            User_Type: u.User_Type != null ? String(u.User_Type) : "",
            User_Name: u.User_Name || "",
            User_LoginID: u.User_LoginID || "",
            User_Password: "",
            User_Mobile_No: u.User_Mobile_No || "",
            User_Address: u.User_Address || "",
            User_ID_Proof_No: u.User_ID_Proof_No || "",
            User_DoB: toDateInputValue(u.User_DoB),
            User_Joining_Date: toDateInputValue(u.User_Joining_Date),
            User_Image: userImgSrc,
            User_ID_Proof_Image: idProofSrc,
            IsActive: Boolean(u.IsActive),
        });
        setUserImageDirty(false);
        setIdProofImageDirty(false);
        setIsAddOpen(true);
    }, []);

    useEffect(() => {
        const rows = data.map((d, i) => {
            const imgSrc = d.User_Image
                ? bufferToBase64Image(d.User_Image)
                : null;
            return {
                ...d,
                SrNo: rowsPerPage * (currentPage - 1) + (i + 1),
                User_Image_Col: imgSrc ? (
                    <img
                        src={imgSrc}
                        alt={d.User_Name}
                        className="h-7 w-7 object-cover mx-auto rounded-full border"
                    />
                ) : (
                    <span className="text-muted-foreground text-xs">--</span>
                ),
                User_Joining_Date: d.User_Joining_Date
                    ? formatDate(d.User_Joining_Date)
                    : "--",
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
                        title="Edit user"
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

    const handleImageSelect = (field, setDirty, maxBytes, label) => (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > maxBytes) {
            toaster(
                "error",
                `${label} size must not exceed ${maxBytes / 1024} KB`
            );
            e.target.value = "";
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            setForm((prev) => ({ ...prev, [field]: reader.result }));
            setDirty(true);
        };
        reader.readAsDataURL(file);
        e.target.value = "";
    };

    const handleImageRemove = (field, setDirty) => {
        setForm((prev) => ({ ...prev, [field]: null }));
        setDirty(true);
    };

    const handleDialogOpenChange = (open) => {
        setIsAddOpen(open);
        if (!open) {
            resetFormState();
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const validationError = validateUserForm(form, Boolean(editingId));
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
            User_Type: Number(form.User_Type),
            Agency_ID: isSuperAdmin
                ? Number(form.Agency_ID)
                : Number(activeAgencyId) || 1,
        };

        if (editingId) {
            if (!form.User_Password.trim()) {
                delete payload.User_Password;
            }
            if (!userImageDirty) {
                delete payload.User_Image;
            }
            if (!idProofImageDirty) {
                delete payload.User_ID_Proof_Image;
            }
        }

        setLoading((prev) => ({ ...prev, submit: true }));
        try {
            const response = editingId
                ? await apiService.put(
                      `/registration/users/${editingId}`,
                      payload
                  )
                : await apiService.post("/registration/users", payload);
            if (response?.success) {
                toaster(
                    "success",
                    editingId
                        ? "User updated successfully"
                        : "User registered successfully"
                );
                setIsAddOpen(false);
                resetFormState();
                fetchUsers();
            } else {
                toaster("error", response?.message || "Failed to save user");
            }
        } catch (error) {
            console.error("Error saving user:", error);
            toaster(
                "error",
                error?.response?.data?.message || "Failed to save user"
            );
        } finally {
            setLoading((prev) => ({ ...prev, submit: false }));
        }
    };

    return (
        <div className="p-2 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3 px-2 pt-2">
                <div className="flex items-center gap-2">
                    <Users className="h-5 w-5 text-primary" />
                    <h2 className="text-lg font-bold text-foreground">
                        User Registration
                    </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                    <div className="relative flex-1 sm:w-64">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                        <Input
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            placeholder="Search name, login, mobile..."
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
                        value={roleFilter}
                        onValueChange={(value) => {
                            setRoleFilter(value);
                            setCurrentPage(1);
                        }}
                    >
                        <SelectTrigger className="h-9 w-[150px]">
                            <SelectValue placeholder="All Roles" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Roles</SelectItem>
                            {userTypes.map((ut) => (
                                <SelectItem
                                    key={ut.User_Type}
                                    value={String(ut.User_Type)}
                                >
                                    {ut.User_Rights}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <Button
                        onClick={handleOpenAdd}
                        size="sm"
                        className="gap-1.5 h-9 shrink-0"
                    >
                        <Plus className="h-4 w-4" />
                        Add User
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
                        setRowsPerPage("UserRegistration", val);
                        setCurrentPage(1);
                    }}
                />
            )}

            <Dialog open={isAddOpen} onOpenChange={handleDialogOpenChange}>
                <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>
                            {editingId ? "Edit User" : "Add User"}
                        </DialogTitle>
                        <DialogDescription>
                            {editingId
                                ? "Update user details, images, or status."
                                : "Enter user details to register a new account."}
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <AgencyFormSelect
                            value={form.Agency_ID}
                            onChange={(val) =>
                                setForm((prev) => ({ ...prev, Agency_ID: val }))
                            }
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <label className="text-xs font-medium text-foreground">
                                    User Type *
                                </label>
                                <Select
                                    value={form.User_Type}
                                    onValueChange={(value) =>
                                        setForm((prev) => ({
                                            ...prev,
                                            User_Type: value,
                                        }))
                                    }
                                >
                                    <SelectTrigger className="w-full h-9">
                                        <SelectValue placeholder="Select user type" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {userTypes.map((ut) => (
                                            <SelectItem
                                                key={ut.User_Type}
                                                value={String(ut.User_Type)}
                                            >
                                                {ut.User_Rights}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-medium text-foreground">
                                    Full Name (1-25 chars) *
                                </label>
                                <Input
                                    name="User_Name"
                                    value={form.User_Name}
                                    onChange={handleChange}
                                    minLength={1}
                                    maxLength={25}
                                    placeholder="Enter full name"
                                    className="h-9"
                                    required
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-medium text-foreground">
                                    Login ID (1-10 chars) *
                                </label>
                                <Input
                                    name="User_LoginID"
                                    value={form.User_LoginID}
                                    onChange={handleChange}
                                    minLength={1}
                                    maxLength={10}
                                    placeholder="Enter login ID"
                                    className="h-9"
                                    required
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-medium text-foreground">
                                    {editingId
                                        ? "Password (max 10 chars)"
                                        : "Password (1-10 chars) *"}
                                </label>
                                <Input
                                    type="password"
                                    name="User_Password"
                                    value={form.User_Password}
                                    onChange={handleChange}
                                    minLength={editingId ? undefined : 1}
                                    maxLength={10}
                                    placeholder={
                                        editingId
                                            ? "Leave blank to keep current"
                                            : "Enter password"
                                    }
                                    className="h-9"
                                    required={!editingId}
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-medium text-foreground">
                                    Mobile No (max 10 chars)
                                </label>
                                <Input
                                    name="User_Mobile_No"
                                    value={form.User_Mobile_No}
                                    onChange={handleChange}
                                    maxLength={10}
                                    placeholder="10 digit mobile no"
                                    className="h-9"
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-medium text-foreground">
                                    ID Proof No (max 25 chars)
                                </label>
                                <Input
                                    name="User_ID_Proof_No"
                                    value={form.User_ID_Proof_No}
                                    onChange={handleChange}
                                    maxLength={25}
                                    placeholder="Enter ID proof number"
                                    className="h-9"
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-medium text-foreground">
                                    Date of Birth
                                </label>
                                <Input
                                    type="date"
                                    name="User_DoB"
                                    value={form.User_DoB}
                                    onChange={handleChange}
                                    className="h-9"
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-medium text-foreground">
                                    Joining Date
                                </label>
                                <Input
                                    type="date"
                                    name="User_Joining_Date"
                                    value={form.User_Joining_Date}
                                    onChange={handleChange}
                                    className="h-9"
                                />
                            </div>
                            <div className="space-y-1 sm:col-span-2">
                                <label className="text-xs font-medium text-foreground">
                                    Address (max 100 chars)
                                </label>
                                <Input
                                    name="User_Address"
                                    value={form.User_Address}
                                    onChange={handleChange}
                                    maxLength={100}
                                    placeholder="Enter address"
                                    className="h-9"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="rounded-lg border p-3 space-y-2.5 bg-muted/10">
                                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    User Image (Max 20 KB)
                                </h4>
                                <div className="flex flex-wrap items-center gap-3">
                                    <div className="h-20 w-24 border rounded-md bg-background flex items-center justify-center overflow-hidden shrink-0">
                                        {form.User_Image ? (
                                            <img
                                                src={form.User_Image}
                                                alt="User"
                                                className="max-h-full max-w-full object-contain"
                                            />
                                        ) : (
                                            <span className="text-[11px] text-muted-foreground">
                                                No Image
                                            </span>
                                        )}
                                    </div>
                                    <input
                                        ref={userImageRef}
                                        type="file"
                                        accept="image/*"
                                        onChange={handleImageSelect(
                                            "User_Image",
                                            setUserImageDirty,
                                            MAX_USER_IMAGE_BYTES,
                                            "User image"
                                        )}
                                        className="hidden"
                                    />
                                    <div className="flex flex-col gap-1.5">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            className="h-8 w-20"
                                            onClick={() =>
                                                userImageRef.current?.click()
                                            }
                                        >
                                            Select
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            className="h-8 w-20"
                                            onClick={() =>
                                                handleImageRemove(
                                                    "User_Image",
                                                    setUserImageDirty
                                                )
                                            }
                                            disabled={!form.User_Image}
                                        >
                                            Remove
                                        </Button>
                                    </div>
                                </div>
                            </div>

                            <div className="rounded-lg border p-3 space-y-2.5 bg-muted/10">
                                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    ID Proof Image (Max 100 KB)
                                </h4>
                                <div className="flex flex-wrap items-center gap-3">
                                    <div className="h-20 w-24 border rounded-md bg-background flex items-center justify-center overflow-hidden shrink-0">
                                        {form.User_ID_Proof_Image ? (
                                            <img
                                                src={form.User_ID_Proof_Image}
                                                alt="ID Proof"
                                                className="max-h-full max-w-full object-contain"
                                            />
                                        ) : (
                                            <span className="text-[11px] text-muted-foreground">
                                                No Image
                                            </span>
                                        )}
                                    </div>
                                    <input
                                        ref={idProofImageRef}
                                        type="file"
                                        accept="image/*"
                                        onChange={handleImageSelect(
                                            "User_ID_Proof_Image",
                                            setIdProofImageDirty,
                                            MAX_ID_PROOF_IMAGE_BYTES,
                                            "ID proof image"
                                        )}
                                        className="hidden"
                                    />
                                    <div className="flex flex-col gap-1.5">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            className="h-8 w-20"
                                            onClick={() =>
                                                idProofImageRef.current?.click()
                                            }
                                        >
                                            Select
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            className="h-8 w-20"
                                            onClick={() =>
                                                handleImageRemove(
                                                    "User_ID_Proof_Image",
                                                    setIdProofImageDirty
                                                )
                                            }
                                            disabled={!form.User_ID_Proof_Image}
                                        >
                                            Remove
                                        </Button>
                                    </div>
                                </div>
                            </div>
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
                                      ? "Update User"
                                      : "Save User"}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default UserRegistration;
