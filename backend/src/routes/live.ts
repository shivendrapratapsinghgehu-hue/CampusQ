
import { Router, Request, Response, NextFunction } from "express";

import {
    queues,
    tokens,
    assignments,
    counters
} from "../store";

const r = Router();

// Convert route parameter into string
function getId(value: unknown): string {
    if (Array.isArray(value)) {
        return String(value[0] ?? "");
    }

    return typeof value === "string" ? value : "";
}

// LIVE BOARD DATA
function board(queueId?: string) {
    const openQueues = queues.filter(
        q =>
            q.status === "OPEN" &&
            (!queueId || q.id === queueId)
    );

    return openQueues.map(q => {

        // Currently called token
        const called = tokens
            .filter(
                t =>
                    t.queue_id === q.id &&
                    t.status === "CALLED"
            )
            .sort(
                (a, b) =>
                    new Date(b.called_at || b.created_at).getTime() -
                    new Date(a.called_at || a.created_at).getTime()
            )[0];

        // Next 5 waiting tokens
        const waiting = tokens
            .filter(
                t =>
                    t.queue_id === q.id &&
                    t.status === "WAITING"
            )
            .sort(
                (a, b) => a.sequence - b.sequence
            );

        // Assigned counter
        const assignment = assignments.find(
            a => a.queue_id === q.id
        );

        const counter = assignment
            ? counters.find(c => c.id === assignment.counter_id)
            : null;

        return {
            ...q,
            current_token: called?.sequence ?? null,
            next_tokens: waiting
                .slice(0, 5)
                .map(t => t.sequence),
            waiting_count: waiting.length,
            counter_name: counter?.counter_name ?? null
        };
    });
}

// GET ALL OPEN QUEUES LIVE BOARD
r.get(
    "/",
    (
        _req: Request,
        res: Response,
        next: NextFunction
    ) => {
        try {
            return res.json({
                success: true,
                data: board()
            });
        } catch (error) {
            return next(error);
        }
    }
);

// GET SINGLE QUEUE LIVE BOARD
r.get(
    "/:queueId",
    (
        req: Request,
        res: Response,
        next: NextFunction
    ) => {
        try {
            const queueId = getId(req.params.queueId);

            return res.json({
                success: true,
                data: board(queueId)
            });
        } catch (error) {
            return next(error);
        }
    }
);

export default r;
