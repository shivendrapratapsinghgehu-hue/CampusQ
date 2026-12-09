
import { useState } from "react";
import { api } from "../lib/api";
import { Bot, Send, User, Sparkles } from "lucide-react";

type Message = {
    role: "user" | "assistant";
    content: string;
};

export default function Assistant() {
    const [messages, setMessages] = useState<Message[]>([
        {
            role: "assistant",
            content:
                "Hello! I am CampusQ AI Assistant. Ask me anything about campus queues, tokens, waiting time or campus services."
        }
    ]);

    const [question, setQuestion] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const sendMessage = async () => {
        const text = question.trim();

        if (!text || busy) return;

        const updatedMessages: Message[] = [
            ...messages,
            { role: "user", content: text }
        ];

        setMessages(updatedMessages);
        setQuestion("");
        setError("");
        setBusy(true);

        try {
            const history = messages.map(msg => ({
                role: msg.role,
                content: msg.content
            }));

            const response = await api.post("/ai/chat", {
                message: text,
                history
            });

            const answer = response.data?.data?.reply;

            if (!answer || typeof answer !== "string") {
                throw new Error("AI returned an empty response.");
            }

            setMessages(prev => [
                ...prev,
                { role: "assistant", content: answer }
            ]);
        } catch (e: any) {
            setError(
                e.response?.data?.message ||
                e.message ||
                "Unable to connect to AI Assistant."
            );
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="max-w-4xl mx-auto">
            <div className="mb-7">
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center">
                        <Bot size={27} className="text-blue-600" />
                    </div>
                    <div>
                        <h1 className="text-3xl font-bold text-navy">
                            CampusQ AI Assistant
                        </h1>
                        <p className="muted text-sm mt-1">
                            Your smart campus service assistant
                        </p>
                    </div>
                </div>
            </div>

            <div className="panel p-5 min-h-[450px] flex flex-col">
                <div className="flex items-center gap-2 border-b pb-4 mb-5">
                    <Sparkles size={18} className="text-blue-600" />
                    <span className="font-semibold text-navy">AI Chat</span>
                    <span className="ml-auto text-xs text-emerald-600">
            ● Assistant
          </span>
                </div>

                <div className="flex-1 space-y-5">
                    {messages.map((msg, index) => (
                        <div
                            key={index}
                            className={`flex gap-3 ${
                                msg.role === "user" ? "justify-end" : "justify-start"
                            }`}
                        >
                            {msg.role === "assistant" && (
                                <div className="w-9 h-9 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
                                    <Bot size={19} className="text-blue-600" />
                                </div>
                            )}

                            <div
                                className={`max-w-[80%] rounded-2xl p-4 text-sm whitespace-pre-wrap ${
                                    msg.role === "user"
                                        ? "bg-blue-600 text-white"
                                        : "bg-slate-100 text-slate-800"
                                }`}
                            >
                                {msg.content}
                            </div>

                            {msg.role === "user" && (
                                <div className="w-9 h-9 rounded-full bg-slate-200 flex items-center justify-center shrink-0">
                                    <User size={19} className="text-slate-700" />
                                </div>
                            )}
                        </div>
                    ))}

                    {busy && (
                        <div className="flex items-center gap-3">
                            <Bot size={22} className="text-blue-600" />
                            <div className="bg-slate-100 rounded-xl p-4 text-sm text-slate-500">
                                AI is thinking...
                            </div>
                        </div>
                    )}
                </div>

                {error && (
                    <div className="text-sm text-red-700 bg-red-50 p-3 rounded-lg mt-4">
                        {error}
                    </div>
                )}

                <div className="flex gap-2 mt-6 border-t pt-4">
                    <input
                        className="field flex-1"
                        placeholder="Ask about tokens, queues or campus services..."
                        value={question}
                        onChange={e => setQuestion(e.target.value)}
                        onKeyDown={e => {
                            if (e.key === "Enter" && !e.shiftKey) {
                                e.preventDefault();
                                void sendMessage();
                            }
                        }}
                        disabled={busy}
                    />

                    <button
                        className="btn btn-primary"
                        onClick={() => void sendMessage()}
                        disabled={busy || !question.trim()}
                    >
                        <Send size={17} />
                        Send
                    </button>
                </div>
            </div>
        </div>
    );
}
