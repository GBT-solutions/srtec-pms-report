import { createContext, useState, useEffect, useMemo } from "react";
import axios from "axios";
import apiService from "./apiService";

const Context = createContext();

const SUPERADMIN_USER_TYPE = 7;

const ContextProvider = ({ children }) => {
    const [loading, setLoading] = useState(true);
    const [user, setUser] = useState(null);
    const [gates, setGates] = useState([]);
    const [computers, setComputers] = useState([]);
    const [users, setUsers] = useState([]);
    const [vehicles, setVehicles] = useState([]);
    const [agency, setAgency] = useState({});
    const [agencies, setAgencies] = useState([]);
    const [selectedAgencyId, setSelectedAgencyIdState] = useState(() => {
        return localStorage.getItem("selectedAgencyId") || "all";
    });
    const [rowsPerPageMap, setRowsPerPageMap] = useState(() => {
        const saved = localStorage.getItem("rowsPerPageMap");
        return saved ? JSON.parse(saved) : {};
    });
    const [machineID, setMachineID] = useState({
        uuid: null,
        isNetworkError: false,
    });
    const [darkMode, setDarkMode] = useState(() => {
        const saved = localStorage.getItem("darkMode");
        return saved ? JSON.parse(saved) : false;
    });

    useEffect(() => {
        if (darkMode) {
            document.documentElement.classList.add("dark");
        } else {
            document.documentElement.classList.remove("dark");
        }
        localStorage.setItem("darkMode", JSON.stringify(darkMode));
    }, [darkMode]);

    const isSuperAdmin = Number(user?.User_Type) === SUPERADMIN_USER_TYPE;

    const setSelectedAgencyId = (value) => {
        const nextValue = value === null || value === undefined || value === "" ? "all" : String(value);
        setSelectedAgencyIdState(nextValue);
        localStorage.setItem("selectedAgencyId", nextValue);
    };

    const activeAgencyId = isSuperAdmin
        ? selectedAgencyId
        : user?.Agency_ID || 1;

    const showAgencyColumn = isSuperAdmin && selectedAgencyId === "all";

    const filteredGates = useMemo(() => {
        if (!isSuperAdmin || selectedAgencyId === "all") return gates;
        return gates.filter((g) => String(g.Agency_ID) === String(selectedAgencyId));
    }, [gates, isSuperAdmin, selectedAgencyId]);

    const filteredComputers = useMemo(() => {
        if (!isSuperAdmin || selectedAgencyId === "all") return computers;
        return computers.filter((c) => String(c.Agency_ID) === String(selectedAgencyId));
    }, [computers, isSuperAdmin, selectedAgencyId]);

    const filteredUsers = useMemo(() => {
        if (!isSuperAdmin || selectedAgencyId === "all") return users;
        return users.filter((u) => String(u.Agency_ID) === String(selectedAgencyId));
    }, [users, isSuperAdmin, selectedAgencyId]);

    const filteredVehicles = useMemo(() => {
        if (!isSuperAdmin || selectedAgencyId === "all") return vehicles;
        return vehicles.filter((v) => String(v.Agency_ID) === String(selectedAgencyId));
    }, [vehicles, isSuperAdmin, selectedAgencyId]);

    const activeAgency = useMemo(() => {
        if (!isSuperAdmin) return agency;
        if (selectedAgencyId === "all") {
            return { Agency_ID: "all", Agency_Name: "All Agencies" };
        }
        return (
            agencies.find((a) => String(a.Agency_ID) === String(selectedAgencyId)) || {
                Agency_ID: selectedAgencyId,
                Agency_Name: "Agency",
            }
        );
    }, [isSuperAdmin, agency, agencies, selectedAgencyId]);

    const setRowsPerPage = (pageKey, value) => {
        const newMap = { ...rowsPerPageMap, [pageKey]: value };
        setRowsPerPageMap(newMap);
        localStorage.setItem("rowsPerPageMap", JSON.stringify(newMap));
    };
    const verifyUser = async () => {
        try {
            const res = await apiService.get("/users/verify");
            if (res.success) {
                const data = res.data;
                const vehicles = data.vehicles.sort(
                    (a, b) => a.Vehicle_Order_Index - b.Vehicle_Order_Index
                );
                setGates(data.gates || []);
                setComputers(data.computers || []);
                setUsers(data.users || []);
                setVehicles(vehicles);
                setAgency(data.agency);
                setAgencies(data.agencies || []);

                delete data.gates;
                delete data.computers;
                delete data.users;
                delete data.vehicles;
                delete data.agency;
                delete data.agencies;

                setUser(data);
            } else {
                setUser(null);
            }
        } catch (error) {
            console.error("Verification failed:", error);
            setUser(null);
        } finally {
            setLoading(false);
        }
    };
    const getMachineID = async () => {
        let mId = localStorage.getItem("machineID");
        if (mId) {
            setMachineID({
                uuid: mId,
                isNetworkError: false,
            });
        } else {
            try {
                const res = await axios.get("http://localhost:9876/api/uuid");
                const id = res.data?.uuid;
                if (id) {
                    localStorage.setItem("machineID", id);
                    setMachineID({
                        uuid: id,
                        isNetworkError: false,
                    });
                }
            } catch (error) {
                setMachineID({
                    uuid: null,
                    isNetworkError: true,
                });
            }
        }
    };

    useEffect(() => {
        verifyUser();
        getMachineID();
    }, []);

    const value = {
        loading,
        setLoading,
        user,
        setUser,
        isSuperAdmin,
        gates: filteredGates,
        setGates,
        computers: filteredComputers,
        setComputers,
        users: filteredUsers,
        setUsers,
        vehicles: filteredVehicles,
        setVehicles,
        agency: activeAgency,
        setAgency,
        agencies,
        setAgencies,
        selectedAgencyId,
        setSelectedAgencyId,
        activeAgencyId,
        showAgencyColumn,
        rowsPerPageMap,
        setRowsPerPage,
        machineID,
        setMachineID,
        getMachineID,
        darkMode,
        setDarkMode,
    };

    return <Context.Provider value={value}>{children}</Context.Provider>;
};

export default ContextProvider;

export { Context };
