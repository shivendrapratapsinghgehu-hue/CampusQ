
import { useEffect, useState } from "react";
import { api } from "../lib/api";

type T = {
    id: string;
    sequence: number;
    status: string;
    issued_at: string;
    queue?: {
        name: string;
    };
    position?: number;
    estimated_wait_minutes?: number;
    average_service_minutes?: number;
    current_remaining_minutes?: number;
    samples_used?: number;
};

export default function MyToken() {
    const [tokens, setTokens] = useState<T[]>([]);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState("");

    const load = async () => {
        try {
            const response = await api.get("/tokens/my-token");
            setTokens(response.data.data || []);
            setError("");
        } catch (e: any) {
            setError(
                e.response?.data?.message || "Could not load your tokens."
            );
        }
    };

    useEffect(() => {
        void load();

        const interval = setInterval(() => {
            void load();
        }, 5000);

        return () => clearInterval(interval);
    }, []);

    const cancel = async (id: string) => {
        setBusy(id);
        setError("");

        try {
            await api.patch(`/tokens/${id}/cancel`);
            await load();
        } catch (e: any) {
            setError(
                e.response?.data?.message || "Cancellation failed."
            );
        } finally {
            setBusy("");
        }
    };

    return (
        <>
            <h1 className="text-3xl font-bold text-navy">
                My tokens
            </h1>

            <p className="muted mt-2 mb-7">
                Track your current and previous queue visits.
            </p>

            {error && (
                <p className="text-red-700 mb-4">{error}</p>
            )}

            {!tokens.length ? (
                <div className="panel p-10 text-center">
                    <b>No tokens yet</b>
                    <p className="muted text-sm mt-2">
                        Join a queue to see your token here.
                    </p>
                </div>
            ) : (
                <div className="space-y-4">
                    {tokens.map((t) => (
                        <div
                            className="panel p-5 flex flex-wrap justify-between items-center gap-4"
                            key={t.id}
                        >
                            <div>
                                <div className="text-sm muted">
                                    {t.queue?.name || "Campus queue"}
                                </div>

                                <div className="text-3xl font-black text-navy mt-1">
                                    #{t.sequence}
                                </div>

                                <div className="text-xs muted mt-1">
                                    Issued {new Date(t.issued_at).toLocaleString()}
                                </div>
                            </div>

                            <div>
                <span className={`status status-${t.status}`}>
                  {t.status}
                </span>

                                <div className="text-sm muted mt-3">
                                    {t.position
                                        ? `${t.position} position`
                                        : "Position unavailable"}
                                    {" · "}
                                    {t.estimated_wait_minutes ?? 0} min est.
                                </div>
                            </div>

                            {t.status === "WAITING" && (
                                <button
                                    className="btn btn-secondary"
                                    disabled={busy === t.id}
                                    onClick={() => cancel(t.id)}
                                >
                                    {busy === t.id
                                        ? "Cancelling…"
                                        : "Cancel token"}
                                </button>
                            )}

                            {t.status === "WAITING" || t.status === "CALLED" ? (
                                <div className="w-full mt-3 rounded-xl border border-blue-200 bg-blue-50 p-5">
                                    <div className="flex items-center gap-2 mb-3">
                                        <span className="text-xl">✨</span>
                                        <h3 className="font-bold text-navy">
                                            Smart Wait-Time Prediction
                                        </h3>
                                    </div>

                                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                        <div>
                                            <p className="text-xs text-slate-500">
                                                Estimated Wait
                                            </p>
                                            <p className="text-2xl font-black text-navy">
                                                {t.estimated_wait_minutes ?? 0} min
                                            </p>
                                        </div>

                                        <div>
                                            <p className="text-xs text-slate-500">
                                                Average Service
                                            </p>
                                            <p className="text-2xl font-black text-navy">
                                                {t.average_service_minutes ?? 5} min
                                            </p>
                                        </div>

                                        <div>
                                            <p className="text-xs text-slate-500">
                                                Current Service Remaining
                                            </p>
                                            <p className="text-2xl font-black text-navy">
                                                {t.current_remaining_minutes ?? 0} min
                                            </p>
                                        </div>
                                    </div>

                                    <div className="mt-4 pt-3 border-t border-blue-200 flex flex-wrap justify-between gap-2">
                                        <p className="text-xs text-slate-600">
                                            Based on {t.samples_used ?? 0} completed services
                                        </p>

                                        <p className="text-xs font-semibold text-blue-700">
                                            {t.samples_used
                                                ? "Adaptive historical estimate"
                                                : "Initial estimate · 5 min fallback"}
                                        </p>
                                    </div>
                                </div>
                            ) : null}
                        </div>
                    ))}
                </div>
            )}
        </>
    );
}
