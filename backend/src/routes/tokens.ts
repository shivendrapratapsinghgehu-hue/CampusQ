
import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";

import {
    queues,
    tokens,
    history,
    createId
} from "../store";

import { authenticate } from "../middleware/auth";
import { getQueueStats } from "../services/queue";

const r = Router();

r.use(authenticate);

// Convert route parameter into string
function getId(value: unknown): string {
    if (Array.isArray(value)) {
        return String(value[0] ?? "");
    }

    return typeof value === "string" ? value : "";
}

// JOIN QUEUE
r.post(
    "/join",
    (req: Request, res: Response, next: NextFunction) => {
        try {
            const { queue_id } = z.object({
                queue_id: z.string().uuid()
            }).parse(req.body);

            const queue = queues.find(q => q.id === queue_id);

            if (!queue) {
                return res.status(404).json({
                    success: false,
                    message: "Queue not found"
                });
            }

            if (queue.status !== "OPEN") {
                return res.status(409).json({
                    success: false,
                    message: "This queue is currently closed"
                });
            }

            const userId = req.user!.id;

            const existing = tokens.find(
                t =>
                    t.queue_id === queue_id &&
                    t.user_id === userId &&
                    (t.status === "WAITING" || t.status === "CALLED")
            );

            if (existing) {
                return res.status(409).json({
                    success: false,
                    message: "You already have an active token in this queue"
                });
            }

            const queueTokens = tokens.filter(
                t => t.queue_id === queue_id
            );

            const sequence = queueTokens.length > 0
                ? Math.max(...queueTokens.map(t => Number(t.sequence) || 0)) + 1
                : 1;

            const now = new Date().toISOString();

            const token = {
                id: createId(),
                queue_id,
                user_id: userId,
                sequence,
                status: "WAITING",
                issued_at: now,
                created_at: now,
                cancelled_at: null
            };

            tokens.push(token);

            history.push({
                id: createId(),
                queue_id,
                token_id: token.id,
                action: "JOINED",
                created_at: now
            });

            return res.status(201).json({
                success: true,
                message: "Token issued",
                data: {
                    ...token,
                    queue: {
                        name: queue.name
                    }
                }
            });
        } catch (error) {
            return next(error);
        }
    }
);

// MY TOKENS WITH ADAPTIVE WAIT-TIME PREDICTION
r.get(
    "/my-token",
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const userId = req.user!.id;

            const userTokens = tokens
                .filter(t => t.user_id === userId)
                .sort(
                    (a, b) =>
                        new Date(b.created_at).getTime() -
                        new Date(a.created_at).getTime()
                )
                .slice(0, 50);

            const data = await Promise.all(
                userTokens.map(async (t) => {
                    const queue = queues.find(q => q.id === t.queue_id);

                    const ahead = tokens.filter(
                        other =>
                            other.queue_id === t.queue_id &&
                            other.status === "WAITING" &&
                            other.sequence < t.sequence
                    ).length;

                    const position = t.status === "WAITING"
                        ? ahead + 1
                        : t.status === "CALLED"
                            ? 1
                            : 0;

                    const stats = await getQueueStats(t.queue_id);

                    let estimatedWait = 0;

                    if (t.status === "WAITING") {
                        estimatedWait = Math.ceil(
                            stats.current_remaining_minutes +
                            ahead * stats.average_service_minutes
                        );
                    } else if (t.status === "CALLED") {
                        estimatedWait = Math.ceil(
                            stats.current_remaining_minutes
                        );
                    }

                    return {
                        ...t,
                        queue: {
                            name: queue?.name || "Unknown Queue"
                        },
                        position,
                        estimated_wait_minutes: estimatedWait,
                        average_service_minutes: stats.average_service_minutes,
                        current_remaining_minutes: stats.current_remaining_minutes,
                        samples_used: stats.samples_used
                    };
                })
            );

            return res.json({
                success: true,
                data
            });
        } catch (error) {
            return next(error);
        }
    }
);

// GET SINGLE TOKEN
r.get(
    "/:id",
    (req: Request, res: Response, next: NextFunction) => {
        try {
            const id = getId(req.params.id);

            const token = tokens.find(
                t =>
                    t.id === id &&
                    t.user_id === req.user!.id
            );

            if (!token) {
                return res.status(404).json({
                    success: false,
                    message: "Token not found"
                });
            }

            const queue = queues.find(q => q.id === token.queue_id);

            return res.json({
                success: true,
                data: {
                    ...token,
                    queue: {
                        name: queue?.name || "Unknown Queue"
                    }
                }
            });
        } catch (error) {
            return next(error);
        }
    }
);

// CANCEL TOKEN
r.patch(
    "/:id/cancel",
    (req: Request, res: Response, next: NextFunction) => {
        try {
            const id = getId(req.params.id);

            const token = tokens.find(
                t =>
                    t.id === id &&
                    t.user_id === req.user!.id
            );

            if (!token || token.status !== "WAITING") {
                return res.status(409).json({
                    success: false,
                    message: "Token cannot be cancelled. It may already be called or inactive."
                });
            }

            token.status = "CANCELLED";
            token.cancelled_at = new Date().toISOString();

            history.push({
                id: createId(),
                queue_id: token.queue_id,
                token_id: token.id,
                action: "CANCELLED",
                created_at: new Date().toISOString()
            });

            return res.json({
                success: true,
                message: "Token cancelled",
                data: token
            });
        } catch (error) {
            return next(error);
        }
    }
);

// TOKEN POSITION
r.get(
    "/:id/position",
    (req: Request, res: Response, next: NextFunction) => {
        try {
            const id = getId(req.params.id);

            const token = tokens.find(
                t =>
                    t.id === id &&
                    t.user_id === req.user!.id
            );

            if (!token) {
                return res.status(404).json({
                    success: false,
                    message: "Token not found"
                });
            }

            const count = tokens.filter(
                t =>
                    t.queue_id === token.queue_id &&
                    t.status === "WAITING" &&
                    t.sequence < token.sequence
            ).length;

            const position = token.status === "WAITING"
                ? count + 1
                : token.status === "CALLED"
                    ? 1
                    : 0;

            return res.json({
                success: true,
                data: {
                    position,
                    people_ahead: count
                }
            });
        } catch (error) {
            return next(error);
        }
    }
);

// ADAPTIVE ESTIMATED WAITING TIME
r.get(
    "/:id/estimated-time",
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const id = getId(req.params.id);

            const token = tokens.find(
                t =>
                    t.id === id &&
                    t.user_id === req.user!.id
            );

            if (!token) {
                return res.status(404).json({
                    success: false,
                    message: "Token not found"
                });
            }

            const count = tokens.filter(
                t =>
                    t.queue_id === token.queue_id &&
                    t.status === "WAITING" &&
                    t.sequence < token.sequence
            ).length;

            const stats = await getQueueStats(token.queue_id);

            let estimatedWait = 0;

            if (token.status === "WAITING") {
                estimatedWait = Math.ceil(
                    stats.current_remaining_minutes +
                    count * stats.average_service_minutes
                );
            } else if (token.status === "CALLED") {
                estimatedWait = Math.ceil(
                    stats.current_remaining_minutes
                );
            }

            return res.json({
                success: true,
                data: {
                    estimated_wait_minutes: estimatedWait,
                    average_service_minutes: stats.average_service_minutes,
                    current_remaining_minutes: stats.current_remaining_minutes,
                    samples_used: stats.samples_used
                }
            });
        } catch (error) {
            return next(error);
        }
    }
);

export default r;
