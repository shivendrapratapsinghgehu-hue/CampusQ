
import { Navigate, Route, Routes } from "react-router-dom";

import { AuthProvider, useAuth } from "./context/AuthContext";
import Layout from "./components/Layout";

import Landing from "./pages/Landing";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import JoinQueue from "./pages/JoinQueue";
import MyToken from "./pages/MyToken";
import LiveBoard from "./pages/LiveBoard";
import Counter from "./pages/Counter";
import Admin from "./pages/Admin";
import Assistant from "./pages/Assistant";

function Guard({
                   children,
                   roles
               }: {
    children: JSX.Element;
    roles?: string[];
}) {
    const { session, loading, role } = useAuth();

    if (loading) {
        return (
            <div className="min-h-screen grid place-items-center text-slate-500">
                Loading your workspace…
            </div>
        );
    }

    if (!session) {
        return <Navigate to="/login" replace />;
    }

    if (roles && (!role || !roles.includes(role))) {
        return <Navigate to="/dashboard" replace />;
    }

    return children;
}

// ROLE-BASED DASHBOARD REDIRECT
function RoleDashboard() {
    const { role } = useAuth();

    if (role === "STAFF") {
        return <Navigate to="/counter" replace />;
    }

    if (role === "ADMIN") {
        return <Navigate to="/admin" replace />;
    }

    return <Dashboard />;
}

export default function App() {
    return (
        <Routes>
            {/* Public pages */}
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Auth mode="login" />} />
            <Route path="/register" element={<Auth mode="register" />} />

            {/* Protected pages */}
            <Route
                element={
                    <Guard>
                        <Layout />
                    </Guard>
                }
            >
                <Route path="/dashboard" element={<RoleDashboard />} />

                {/* Visitor pages */}
                <Route
                    path="/join"
                    element={
                        <Guard roles={["VISITOR"]}>
                            <JoinQueue />
                        </Guard>
                    }
                />

                <Route
                    path="/my-token"
                    element={
                        <Guard roles={["VISITOR"]}>
                            <MyToken />
                        </Guard>
                    }
                />

                <Route path="/live-board" element={<LiveBoard />} />

                <Route
                    path="/assistant"
                    element={
                        <Guard roles={["VISITOR"]}>
                            <Assistant />
                        </Guard>
                    }
                />

                {/* Staff and Admin */}
                <Route
                    path="/counter"
                    element={
                        <Guard roles={["STAFF", "ADMIN"]}>
                            <Counter />
                        </Guard>
                    }
                />

                {/* Admin only */}
                <Route
                    path="/admin"
                    element={
                        <Guard roles={["ADMIN"]}>
                            <Admin />
                        </Guard>
                    }
                />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
}
