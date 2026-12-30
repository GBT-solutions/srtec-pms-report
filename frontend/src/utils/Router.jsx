import { lazy, Suspense } from "react";
import { Routes, Route } from "react-router";
import ProtectedRoute from "./ProtectedRoute";
import Layout from "../components/Layout";

// Lazy load page components for code splitting
const Login = lazy(() => import("../pages/Login"));
const Dashboard = lazy(() => import("../pages/Dashboard"));
const TransactionDetails = lazy(() => import("../pages/TransactionDetails"));
const TransactionInfo = lazy(() => import("../pages/TransactionInfo"));
const ExitPending = lazy(() => import("../pages/ExitPending"));
const GateWiseCollection = lazy(() => import("../pages/GateWiseCollection"));
const ComputerStatus = lazy(() => import("../pages/ComputerStatus"));
const GateStatus = lazy(() => import("../pages/GateStatus"));
const GateUser = lazy(() => import("../pages/GateUser"));
const ComputerUser = lazy(() => import("../pages/ComputerUser"));
const GateWiseSummary = lazy(() => import("../pages/GateWiseSummary"));
const NotFound = lazy(() => import("../pages/NotFound"));
const ManualOpens = lazy(() => import("../pages/ManualOpens"));
const AgencyRegistration = lazy(
    () => import("../pages/registration/AgencyRegistration")
);
const ComputerRegistration = lazy(
    () => import("../pages/registration/ComputerRegistration")
);
const GateRegistration = lazy(
    () => import("../pages/registration/GateRegistration")
);
const VehicleRegistration = lazy(
    () => import("../pages/registration/VehicleRegistration")
);
const UserRegistration = lazy(
    () => import("../pages/registration/UserRegistration")
);

// Page fallback loader
const PageLoader = () => (
    <div className="flex h-64 w-full items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
    </div>
);

const Router = () => {
    return (
        <Suspense fallback={<PageLoader />}>
            <Routes>
                <Route path="/" element={<Login />} />

                <Route
                    element={
                        <ProtectedRoute>
                            <Layout />
                        </ProtectedRoute>
                    }
                >
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route
                        path="/reports/transaction-details"
                        element={<TransactionDetails />}
                    />
                    <Route
                        path="/reports/transaction-info"
                        element={<TransactionInfo />}
                    />
                    <Route path="/reports/manual-opens" element={<ManualOpens />} />
                    <Route path="/reports/exit-pending" element={<ExitPending />} />
                    <Route
                        path="/reports/gate-collection-details"
                        element={<GateWiseCollection />}
                    />
                    <Route
                        path="/reports/gate-collection-summary"
                        element={<GateWiseSummary />}
                    />

                    <Route path="/reports/gate-user" element={<GateUser />} />
                    <Route
                        path="/reports/computer-user"
                        element={<ComputerUser />}
                    />
                    <Route
                        path="/reports/computer-status"
                        element={<ComputerStatus />}
                    />
                    <Route path="/reports/gate-status" element={<GateStatus />} />
                    <Route
                        path="/registration/agency"
                        element={<AgencyRegistration />}
                    />
                    <Route
                        path="/registration/computer"
                        element={<ComputerRegistration />}
                    />
                    <Route
                        path="/registration/gate"
                        element={<GateRegistration />}
                    />
                    <Route
                        path="/registration/vehicle"
                        element={<VehicleRegistration />}
                    />
                    <Route
                        path="/registration/user"
                        element={<UserRegistration />}
                    />
                </Route>

                <Route path="*" element={<NotFound />} />
            </Routes>
        </Suspense>
    );
};

export default Router;
