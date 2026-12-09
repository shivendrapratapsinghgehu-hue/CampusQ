
import { Router, Request, Response, NextFunction } from "express";

import {
    queues,
    tokens,
    staff,
    counters,
    assignments,
    history,
    createId
} from "../store";

import {
    authenticate,
    allow
} from "../middleware/auth";

const r = Router();

r.use(authenticate, allow("STAFF", "ADMIN"));

// Convert route parameter into string
function getId(value: unknown): string {
    if (Array.isArray(value)) {
        return String(value[0] ?? "");
    }

    return typeof value === "string" ? value : "";
}

// CHECK STAFF QUEUE ASSIGNMENT
function assigned(userId: string, queueId: string): boolean {
    const staffMember = staff.find(
        s => s.user_id === userId && s.is_active === true
    );

    if (!staffMember) return false;

    return assignments.some(
        a =>
            a.staff_id === staffMember.id &&
            a.queue_id === queueId
    );
}

// GET ASSIGNED QUEUES
r.get(
    "/assigned-queues",
    (req: Request, res: Response, next: NextFunction) => {
        try {
            if (req.user!.role === "ADMIN") {
                return res.json({
                    success: true,
                    data: queues
                });
            }

            const staffMember = staff.find(
                s => s.user_id === req.user!.id && s.is_active === true
            );

            if (!staffMember) {
                return res.json({
                    success: true,
                    data: []
                });
            }

            const data = assignments
                .filter(a => a.staff_id === staffMember.id)
                .map(a => {
                    const queue = queues.find(q => q.id === a.queue_id);

                    if (!queue) return null;

                    const counter = counters.find(
                        c => c.id === a.counter_id
                    );

                    return {
                        ...queue,
                        counter: counter
                            ? {
                                counter_name: counter.counter_name,
                                location: counter.location
                            }
                            : null
                    };
                })
                .filter(Boolean);

            return res.json({
                success: true,
                data
            });
        } catch (error) {
            return next(error);
        }
    }
);

// GET TOKENS OF A QUEUE
r.get(
    "/queue/:id/tokens",
    (req: Request, res: Response, next: NextFunction) => {
        try {
            const queueId = getId(req.params.id);

            if (
                req.user!.role !== "ADMIN" &&
                !assigned(req.user!.id, queueId)
            ) {
                return res.status(403).json({
                    success: false,
                    message: "This queue is not assigned to you"
                });
            }

            const data = tokens
                .filter(
                    t =>
                        t.queue_id === queueId &&
                        (t.status === "WAITING" || t.status === "CALLED")
                )
                .sort((a, b) => a.sequence - b.sequence)
                .map(t => ({
                    id: t.id,
                    sequence: t.sequence,
                    status: t.status,
                    issued_at: t.issued_at,
                    called_at: t.called_at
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

// COMMON STAFF ACTION HANDLER
function mutate(action: string) {
    return (req: Request, res: Response, next: NextFunction) => {
        try {
            const queueId = req.body.queue_id;
            const tokenId = req.body.token_id;

            if (
                typeof queueId !== "string" ||
                !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(queueId)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "A valid queue_id is required"
                });
            }

            if (
                req.user!.role !== "ADMIN" &&
                !assigned(req.user!.id, queueId)
            ) {
                return res.status(403).json({
                    success: false,
                    message: "This queue is not assigned to you"
                });
            }

            const queue = queues.find(q => q.id === queueId);

            if (!queue) {
                return res.status(404).json({
                    success: false,
                    message: "Queue not found"
                });
            }

            let token: any;

            // CALL NEXT WAITING TOKEN
            if (action === "CALL_NEXT") {
                token = tokens
                    .filter(
                        t =>
                            t.queue_id === queueId &&
                            t.status === "WAITING"
                    )
                    .sort((a, b) => a.sequence - b.sequence)[0];

                if (!token) {
                    return res.status(404).json({
                        success: false,
                        message: "No waiting tokens in this queue"
                    });
                }

                token.status = "CALLED";
                token.called_at = new Date().toISOString();
            } else {
                if (typeof tokenId !== "string") {
                    return res.status(400).json({
                        success: false,
                        message: "token_id is required"
                    });
                }

                token = tokens.find(
                    t =>
                        t.id === tokenId &&
                        t.queue_id === queueId
                );

                if (!token || token.status !== "CALLED") {
                    return res.status(409).json({
                        success: false,
                        message: "Token state changed or token is not eligible for this action"
                    });
                }

                if (action === "COMPLETE") {
                    token.status = "COMPLETED";
                    token.completed_at = new Date().toISOString();
                }

                if (action === "SKIP") {
                    token.status = "SKIPPED";
                    token.skipped_at = new Date().toISOString();
                }

                if (action === "RECALL") {
                    token.called_at = new Date().toISOString();
                }
            }

            history.push({
                id: createId(),
                queue_id: queueId,
                token_id: token.id,
                action,
                staff_id: null,
                created_at: new Date().toISOString()
            });

            return res.json({
                success: true,
                message: `Token ${action.toLowerCase().replace("_", " ")}`,
                data: token
            });
        } catch (error) {
            return next(error);
        }
    };
}

// STAFF ACTION ROUTES
r.post("/call-next", mutate("CALL_NEXT"));
r.post("/recall", mutate("RECALL"));
r.post("/complete", mutate("COMPLETE"));
r.post("/skip", mutate("SKIP"));

// STAFF STATISTICS
r.get(
    "/statistics",
    (_req: Request, res: Response, next: NextFunction) => {
        try {
            const today = new Date().toISOString().slice(0, 10);

            const completed = tokens.filter(
                t =>
                    t.status === "COMPLETED" &&
                    typeof t.created_at === "string" &&
                    t.created_at.slice(0, 10) === today
            ).length;

            return res.json({
                success: true,
                data: {
                    completed_today: completed
                }
            });
        } catch (error) {
            return next(error);
        }
    }
);

export default r;
