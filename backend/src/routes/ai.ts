
import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { GoogleGenerativeAI } from "@google/generative-ai";

import {
    queues,
    tokens
} from "../store";

const r = Router();

// AI CHAT
r.post(
    "/chat",
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const input = z.object({
                message: z.string().trim().min(1).max(2000),
                history: z.array(
                    z.object({
                        role: z.string(),
                        content: z.string().max(2000)
                    })
                ).max(10).optional()
            }).parse(req.body);

            const { message, history = [] } = input;

            // Check Gemini API key
            if (!process.env.GEMINI_API_KEY) {
                return res.status(503).json({
                    success: false,
                    message: "AI assistant is not configured. Please contact the administrator."
                });
            }

            // Get current open queues from memory
            const openQueues = queues
                .filter(q => q.status === "OPEN")
                .map(q => ({
                    name: q.name,
                    description: q.description || "",
                    status: q.status
                }));

            // Campus context for Gemini
            const context = JSON.stringify({
                open_queues: openQueues
            });

            // Initialize Gemini
            const gen = new GoogleGenerativeAI(
                process.env.GEMINI_API_KEY
            );

            const model = gen.getGenerativeModel({
                model: process.env.GEMINI_MODEL || "gemini-2.0-flash",

                systemInstruction: `
You are CampusQ, a helpful campus queue assistant.

Use only this live campus context for campus-specific facts:
${context}

Rules:
1. Do not invent campus policies, documents, fees or service availability.
2. If information is missing, clearly say that you do not have that information.
3. Direct users to campus administration for unverified information.
4. You may explain how a digital queue system generally works.
5. Give clear, simple and helpful answers.
`
            });

            // Prepare valid conversation history
            const chatHistory = history
                .filter(
                    x =>
                        ["user", "assistant"].includes(x.role) &&
                        x.content.trim().length > 0
                )
                .map(x => ({
                    role: x.role === "assistant" ? "model" : "user",
                    parts: [{ text: x.content }]
                }));

            // Gemini history must start with user
            const firstUserIndex = chatHistory.findIndex(
                x => x.role === "user"
            );

            const validHistory = firstUserIndex >= 0
                ? chatHistory.slice(firstUserIndex)
                : [];

            const chat = model.startChat({
                history: validHistory
            });

            // Send message to Gemini
            const result = await chat.sendMessage(message);

            return res.json({
                success: true,
                data: {
                    reply: result.response.text()
                }
            });

        } catch (error) {
            return next(error);
        }
    }
);

// SERVICE RECOMMENDATION
r.get(
    "/service-recommendation",
    (req: Request, res: Response, next: NextFunction) => {
        try {
            const query = String(
                req.query.query || ""
            ).toLowerCase().trim();

            const matches = queues
                .filter(
                    q =>
                        q.status === "OPEN" &&
                        (
                            !query ||
                            `${q.name} ${q.description || ""}`
                                .toLowerCase()
                                .includes(query)
                        )
                )
                .map(q => ({
                    id: q.id,
                    name: q.name,
                    description: q.description || "",
                    status: q.status
                }));

            return res.json({
                success: true,
                data: matches
            });

        } catch (error) {
            return next(error);
        }
    }
);

// QUEUE SUGGESTION
r.get(
    "/queue-suggestion",
    (
        _req: Request,
        res: Response,
        next: NextFunction
    ) => {
        try {
            const suggestions = queues
                .filter(q => q.status === "OPEN")
                .map(q => {
                    const waitingCount = tokens.filter(
                        t =>
                            t.queue_id === q.id &&
                            t.status === "WAITING"
                    ).length;

                    return {
                        id: q.id,
                        name: q.name,
                        status: q.status,
                        waiting_count: waitingCount
                    };
                })
                .sort(
                    (a, b) => a.waiting_count - b.waiting_count
                );

            return res.json({
                success: true,
                data: suggestions
            });

        } catch (error) {
            return next(error);
        }
    }
);

export default r;
