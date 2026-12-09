
import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";

import {
    queues,
    tokens,
    createId
} from "../store";

import {
    authenticate,
    allow
} from "../middleware/auth";

import { getQueueStats } from "../services/queue";

const r = Router();

// Convert route parameter into a normal string
function getId(value: unknown): string {
    if (Array.isArray(value)) {
        return String(value[0] ?? "");
    }

    return typeof value === "string" ? value : "";
}

const schema = z.object({
    name: z.string().min(2).max(100),
    description: z.string().max(500).optional(),
    status: z.enum(["OPEN", "CLOSED"]).optional()
});

// GET ALL QUEUES
r.get("/", async (_req: Request, res: Response, next: NextFunction) => {
    try {
        const rows = await Promise.all(
            queues.map(async (q) => ({
                ...q,
                ...await getQueueStats(q.id)
            }))
        );

        return res.json({
            success: true,
            data: rows
        });
    } catch (error) {
        return next(error);
    }
});

// GET SINGLE QUEUE
r.get("/:id", async (req: Request, res: Response, next: NextFunction) => {
    try {
        const id = getId(req.params.id);
        const queue = queues.find(q => q.id === id);

        if (!queue) {
            return res.status(404).json({
                success: false,
                message: "Queue not found"
            });
        }

        return res.json({
            success: true,
            data: {
                ...queue,
                ...await getQueueStats(id)
            }
        });
    } catch (error) {
        return next(error);
    }
});

// CREATE QUEUE
r.post(
    "/",
    authenticate,
    allow("ADMIN"),
    (req: Request, res: Response, next: NextFunction) => {
        try {
            const input = schema.parse(req.body);

            const queue = {
                id: createId(),
                ...input,
                status: input.status || "OPEN",
                day: new Date().toISOString().slice(0, 10),
                created_at: new Date().toISOString()
            };

            queues.push(queue);

            return res.status(201).json({
                success: true,
                message: "Queue created",
                data: queue
            });
        } catch (error) {
            return next(error);
        }
    }
);

// UPDATE QUEUE
r.put(
    "/:id",
    authenticate,
    allow("ADMIN"),
    (req: Request, res: Response, next: NextFunction) => {
        try {
            const id = getId(req.params.id);
            const input = schema.partial().parse(req.body);

            const queue = queues.find(q => q.id === id);

            if (!queue) {
                return res.status(404).json({
                    success: false,
                    message: "Queue not found"
                });
            }

            Object.assign(queue, input);

            return res.json({
                success: true,
                message: "Queue updated",
                data: queue
            });
        } catch (error) {
            return next(error);
        }
    }
);

// DELETE QUEUE
r.delete(
    "/:id",
    authenticate,
    allow("ADMIN"),
    (req: Request, res: Response, next: NextFunction) => {
        try {
            const id = getId(req.params.id);
            const index = queues.findIndex(q => q.id === id);

            if (index === -1) {
                return res.status(404).json({
                    success: false,
                    message: "Queue not found"
                });
            }

            const active = tokens.some(
                t =>
                    t.queue_id === id &&
                    (t.status === "WAITING" || t.status === "CALLED")
            );

            if (active) {
                return res.status(409).json({
                    success: false,
                    message: "Queue has active tokens. Close it instead of deleting."
                });
            }

            queues.splice(index, 1);

            return res.json({
                success: true,
                message: "Queue deleted",
                data: { id }
            });
        } catch (error) {
            return next(error);
        }
    }
);

// QUEUE STATISTICS
r.get(
    "/:id/statistics",
    authenticate,
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const id = getId(req.params.id);
            const queue = queues.find(q => q.id === id);

            if (!queue) {
                return res.status(404).json({
                    success: false,
                    message: "Queue not found"
                });
            }

            const stats = await getQueueStats(id);
            const today = new Date().toISOString().slice(0, 10);

            const count = tokens.filter(
                t =>
                    t.queue_id === id &&
                    typeof t.created_at === "string" &&
                    t.created_at.slice(0, 10) === today
            ).length;

            return res.json({
                success: true,
                data: {
                    ...stats,
                    tokens_today: count
                }
            });
        } catch (error) {
            return next(error);
        }
    }
);

// WAITING LIST
r.get(
    "/:id/waiting-list",
    authenticate,
    allow("STAFF", "ADMIN"),
    (req: Request, res: Response, next: NextFunction) => {
        try {
            const id = getId(req.params.id);

            const data = tokens
                .filter(
                    t =>
                        t.queue_id === id &&
                        (t.status === "WAITING" || t.status === "CALLED")
                )
                .sort((a, b) => a.sequence - b.sequence)
                .map(t => ({
                    id: t.id,
                    sequence: t.sequence,
                    status: t.status,
                    issued_at: t.issued_at
                }));

            return res.json({
                success: true,
                data
            });
        } catch (error) {
            return next(error);
        }
    }
);

export default r;
