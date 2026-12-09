
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
    Activity,
    Bot,
    ClipboardList,
    LayoutDashboard,
    LogOut,
    Monitor,
    Ticket,
    Users
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Layout() {
    const { role } = useAuth();
    const nav = useNavigate();

    const visitorLinks = [
        ["/dashboard", "Dashboard", LayoutDashboard],
        ["/join", "Join Queue", Ticket],
        ["/my-token", "My Token", ClipboardList],
        ["/live-board", "Live Board", Monitor],
        ["/assistant", "AI Assistant", Bot]
    ] as const;

    const staffLinks = [
        ["/counter", "Counter Console", Activity],
        ["/live-board", "Live Board", Monitor]
    ] as const;

    const adminLinks = [
        ["/admin", "Admin Panel", Users],
        ["/counter", "Counter Console", Activity],
        ["/live-board", "Live Board", Monitor]
    ] as const;

    const links =
        role === "ADMIN"
            ? adminLinks
            : role === "STAFF"
                ? staffLinks
                : visitorLinks;

    const workspaceName =
        role === "ADMIN"
            ? "Admin Workspace"
            : role === "STAFF"
                ? "Staff Workspace"
                : "Student Workspace";

    const handleSignOut = () => {
        localStorage.removeItem("campusq_token");
        nav("/login");
        window.location.reload();
    };

    return (
        <div className="layout app-shell flex">
            <aside className="sidebar p-5 flex flex-col">
                <div className="flex items-center gap-3 mb-9">
                    <div className="w-10 h-10 rounded-xl bg-blue-500 grid place-items-center font-black text-white">
                        Q
                    </div>

                    <div>
                        <div className="font-bold text-white text-lg">
                            CampusQ
                        </div>
                        <div className="text-xs text-slate-400">
                            Digital Queue System
                        </div>
                    </div>
                </div>

                <div className="text-[10px] uppercase tracking-[.18em] text-slate-500 mb-3">
                    {workspaceName}
                </div>

                <nav className="space-y-1">
                    {links.map(([to, label, Icon]) => (
                        <NavLink
                            key={to}
                            to={to}
                            end
                            className={({ isActive }) =>
                                `nav-link ${isActive ? "active" : ""}`
                            }
                        >
                            <Icon size={17} />
                            {label}
                        </NavLink>
                    ))}
                </nav>

                <div className="mt-auto pt-6">
                    <button
                        className="nav-link w-full"
                        onClick={handleSignOut}
                    >
                        <LogOut size={17} />
                        Sign out
                    </button>

                    <div className="text-[11px] text-slate-500 mt-4">
                        CampusQ · Secure campus services
                    </div>
                </div>
            </aside>

            <main className="main-content flex-1 min-w-0 p-8">
                <Outlet />
            </main>
        </div>
    );
}
