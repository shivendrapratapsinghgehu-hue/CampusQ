
import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const API_URL = "http://localhost:4000";

export default function Auth({
                                 mode
                             }: {
    mode: "login" | "register";
}) {
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [studentId, setStudentId] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const nav = useNavigate();
    const { refreshProfile } = useAuth();

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        setError("");
        setBusy(true);

        try {
            const endpoint = mode === "register"
                ? "/api/auth/register"
                : "/api/auth/login";

            const body = mode === "register"
                ? {
                    full_name: name,
                    email,
                    password,
                    student_id: studentId
                }
                : {
                    email,
                    password
                };

            const response = await fetch(`${API_URL}${endpoint}`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(body)
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.message || "Authentication failed"
                );
            }

            const token = result.data?.token;

            if (!token) {
                throw new Error("Backend did not return an authentication token");
            }

            localStorage.setItem("campusq_token", token);

            await refreshProfile();

            nav("/dashboard");

        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Authentication failed"
            );
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="min-h-screen grid md:grid-cols-2 bg-white">

            <div className="hidden md:flex bg-navy text-white p-12 flex-col justify-between">
                <div className="font-bold text-2xl">CampusQ</div>

                <div>
                    <div className="text-4xl font-bold leading-tight">
                        Campus services.
                        <br />
                        A smarter way to wait.
                    </div>

                    <p className="text-slate-300 mt-5">
                        One place to join queues and follow your turn.
                    </p>
                </div>

                <div className="text-xs text-slate-400">
                    Digital Queue Management System
                </div>
            </div>

            <div className="p-6 flex items-center justify-center">
                <form
                    onSubmit={submit}
                    className="w-full max-w-md"
                >
                    <Link to="/" className="text-blue-600 text-sm">
                        ← Back to home
                    </Link>

                    <h1 className="text-3xl font-bold text-navy mt-8">
                        {mode === "login"
                            ? "Welcome back"
                            : "Create your account"}
                    </h1>

                    <p className="text-slate-500 mt-2">
                        {mode === "login"
                            ? "Sign in to continue to CampusQ."
                            : "Register as a campus visitor or student."}
                    </p>

                    {mode === "register" && (
                        <>
                            <label className="block text-sm font-semibold mt-6 mb-2">
                                Full name
                            </label>

                            <input
                                className="field"
                                value={name}
                                onChange={e => setName(e.target.value)}
                                required
                                minLength={2}
                            />

                            <label className="block text-sm font-semibold mt-4 mb-2">
                                Student ID (optional)
                            </label>

                            <input
                                className="field"
                                value={studentId}
                                onChange={e => setStudentId(e.target.value)}
                            />
                        </>
                    )}

                    <label className="block text-sm font-semibold mt-6 mb-2">
                        Email
                    </label>

                    <input
                        className="field"
                        type="email"
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        required
                    />

                    <label className="block text-sm font-semibold mt-4 mb-2">
                        Password
                    </label>

                    <input
                        className="field"
                        type="password"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        required
                        minLength={8}
                    />

                    {error && (
                        <div className="mt-4 text-sm text-red-700 bg-red-50 p-3 rounded-lg">
                            {error}
                        </div>
                    )}

                    <button
                        disabled={busy}
                        className="btn btn-primary w-full mt-6"
                    >
                        {busy
                            ? "Please wait…"
                            : mode === "login"
                                ? "Sign in"
                                : "Create account"}
                    </button>

                    <p className="text-sm text-slate-500 mt-6 text-center">
                        {mode === "login"
                            ? "Don't have an account? "
                            : "Already registered? "}

                        <Link
                            className="text-blue-600 font-semibold"
                            to={mode === "login" ? "/register" : "/login"}
                        >
                            {mode === "login" ? "Register" : "Log in"}
                        </Link>
                    </p>
                </form>
            </div>
        </div>
    );
}
