
import { useEffect, useState } from "react";
import { api } from "../lib/api";

export default function LiveBoard() {
    const [data, setData] = useState<any[]>([]);
    const [error, setError] = useState("");

    const load = async () => {
        try {
            const response = await api.get("/live-board");
            setData(response.data.data || []);
            setError("");
        } catch (e: any) {
            setError(
                e.response?.data?.message || "Live board unavailable."
            );
        }
    };

    useEffect(() => {
        void load();

        const id = setInterval(() => {
            void load();
        }, 5000);

        return () => clearInterval(id);
    }, []);

    return (
        <>
            <div className="flex justify-between items-end mb-7">
                <div>
                    <h1 className="text-3xl font-bold text-navy">
                        Live queue board
                    </h1>
                    <p className="muted mt-2">
                        Current service status across campus.
                    </p>
                </div>

                <span className="status status-COMPLETED">
          ● LIVE
        </span>
            </div>

            {error && (
                <p className="text-red-700">{error}</p>
            )}

            {!data.length ? (
                <div className="panel p-10 text-center muted">
                    No queue information to display.
                </div>
            ) : (
                <div className="grid md:grid-cols-2 gap-5">
                    {data.map((q) => (
                        <div className="panel p-6" key={q.id}>
                            <div className="font-bold text-xl text-navy">
                                {q.name}
                            </div>

                            <div className="grid grid-cols-2 gap-3 mt-5">
                                <div className="bg-blue-50 rounded-xl p-4">
                                    <div className="text-xs text-blue-700">
                                        NOW SERVING
                                    </div>

                                    <div className="text-3xl font-black text-blue-700 mt-2">
                                        {q.current_token ?? "—"}
                                    </div>

                                    <div className="text-xs text-blue-700 mt-1">
                                        {q.counter_name || "Counter not assigned"}
                                    </div>
                                </div>

                                <div className="bg-slate-50 rounded-xl p-4">
                                    <div className="text-xs muted">
                                        WAITING
                                    </div>

                                    <div className="text-3xl font-black mt-2">
                                        {q.waiting_count}
                                    </div>
                                </div>
                            </div>

                            <div className="mt-5 text-sm muted">
                                Next tokens
                            </div>

                            <div className="flex gap-2 mt-2 flex-wrap">
                                {(q.next_tokens || []).map((n: string) => (
                                    <span
                                        key={n}
                                        className="px-3 py-2 rounded-lg bg-slate-100 font-bold"
                                    >
                    {n}
                  </span>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </>
    );
}
