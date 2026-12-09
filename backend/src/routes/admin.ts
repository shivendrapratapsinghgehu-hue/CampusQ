
import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";

import {
    users,
    tokens,
    queues,
    staff,
    counters,
    assignments,
    createId
} from "../store";

import {
    authenticate,
    allow
} from "../middleware/auth";

const r = Router();

r.use(authenticate, allow("ADMIN"));

// Convert route parameter into string
function getId(value: unknown): string {
    if (Array.isArray(value)) {
        return String(value[0] ?? "");
    }

    return typeof value === "string" ? value : "";
}

// ADMIN DASHBOARD
r.get(
    "/dashboard",
    (_req: Request, res: Response, next: NextFunction) => {
        try {
            const data = {
                users: users.length,
                tokens: tokens.length,
                waiting: tokens.filter(t => t.status === "WAITING").length,
                completed: tokens.filter(t => t.status === "COMPLETED").length
            };

            return res.json({
                success: true,
                data
            });
        } catch (error) {
            return next(error);
        }
    }
);

// GET ALL USERS WITH PAGINATION
r.get(
    "/users",
    (req: Request, res: Response, next: NextFunction) => {
        try {
            const page = Math.max(1, Number(req.query.page) || 1);
            const size = Math.min(
                100,
                Math.max(1, Number(req.query.limit) || 25)
            );

            const sortedUsers = [...users]
                .sort(
                    (a, b) =>
                        new Date(b.created_at).getTime() -
                        new Date(a.created_at).getTime()
                );

            const start = (page - 1) * size;

            const data = sortedUsers
                .slice(start, start + size)
                .map(u => ({
                    id: u.id,
                    email: u.email,
                    full_name: u.full_name,
                    role: u.role,
                    student_id: u.student_id,
                    created_at: u.created_at
                }));

            return res.json({
                success: true,
                data,
                pagination: {
                    page,
                    limit: size,
                    total: users.length
                }
            });
        } catch (error) {
            return next(error);
        }
    }
);

// CREATE STAFF
r.post(
    "/staff",
    (req: Request, res: Response, next: NextFunction) => {
        try {
            const input = z.object({
                user_id: z.string().uuid(),
                employee_id: z.string().min(1),
                department: z.string().min(1)
            }).parse(req.body);

            const user = users.find(u => u.id === input.user_id);

            if (!user) {
                return res.status(404).json({
                    success: false,
                    message: "User not found"
                });
            }

            if (staff.some(s => s.user_id === input.user_id)) {
                return res.status(409).json({
                    success: false,
                    message: "Staff record already exists"
                });
            }

            const staffMember = {
                id: createId(),
                user_id: input.user_id,
                employee_id: input.employee_id,
                department: input.department,
                is_active: true,
                created_at: new Date().toISOString()
            };

            staff.push(staffMember);
            user.role = "STAFF";

            return res.status(201).json({
                success: true,
                data: staffMember
            });
        } catch (error) {
            return next(error);
        }
    }
);

// UPDATE STAFF
r.put(
    "/staff/:id",
    (req: Request, res: Response, next: NextFunction) => {
        try {
            const id = getId(req.params.id);

            const input = z.object({
                employee_id: z.string().optional(),
                department: z.string().optional(),
                is_active: z.boolean().optional()
            }).parse(req.body);

            const staffMember = staff.find(s => s.id === id);

            if (!staffMember) {
                return res.status(404).json({
                    success: false,
                    message: "Staff member not found"
                });
            }

            Object.assign(staffMember, input);

            return res.json({
                success: true,
                data: staffMember
            });
        } catch (error) {
            return next(error);
        }
    }
);

// DEACTIVATE STAFF
r.delete(
    "/staff/:id",
    (req: Request, res: Response, next: NextFunction) => {
        try {
            const id = getId(req.params.id);

            const staffMember = staff.find(s => s.id === id);

            if (!staffMember) {
                return res.status(404).json({
                    success: false,
                    message: "Staff member not found"
                });
            }

            staffMember.is_active = false;

            return res.json({
                success: true,
                data: staffMember
            });
        } catch (error) {
            return next(error);
        }
    }
);

// ASSIGN STAFF TO QUEUE AND COUNTER
r.post(
    "/assign-staff",
    (req: Request, res: Response, next: NextFunction) => {
        try {
            const input = z.object({
                queue_id: z.string().uuid(),
                staff_id: z.string().uuid(),
                counter_id: z.string().uuid()
            }).parse(req.body);

            const queue = queues.find(q => q.id === input.queue_id);
            const staffMember = staff.find(s => s.id === input.staff_id);
            const counter = counters.find(c => c.id === input.counter_id);

            if (!queue || !staffMember || !counter) {
                return res.status(404).json({
                    success: false,
                    message: "Queue, staff member or counter not found"
                });
            }

            if (!staffMember.is_active) {
                return res.status(409).json({
                    success: false,
                    message: "Cannot assign inactive staff"
                });
            }

            let assignment = assignments.find(
                a =>
                    a.queue_id === input.queue_id &&
                    a.staff_id === input.staff_id &&
                    a.counter_id === input.counter_id
            );

            if (!assignment) {
                assignment = {
                    id: createId(),
                    ...input,
                    created_at: new Date().toISOString()
                };

                assignments.push(assignment);
            }

            return res.status(201).json({
                success: true,
                data: assignment
            });
        } catch (error) {
            return next(error);
        }
    }
);

// GET ALL ASSIGNMENTS
r.get(
    "/assignments",
    (_req: Request, res: Response, next: NextFunction) => {
        try {
            const data = assignments.map(a => {
                const queue = queues.find(q => q.id === a.queue_id);
                const staffMember = staff.find(s => s.id === a.staff_id);
                const counter = counters.find(c => c.id === a.counter_id);

                return {
                    ...a,
                    queue: queue ? { name: queue.name } : null,
                    staff: staffMember
                        ? {
                            employee_id: staffMember.employee_id,
                            department: staffMember.department
                        }
                        : null,
                    counter: counter
                        ? { counter_name: counter.counter_name }
                        : null
                };
            });

            return res.json({
                success: true,
                data
            });
        } catch (error) {
            return next(error);
        }
    }
);

// REPORTS
r.get(
    "/reports",
    (req: Request, res: Response, next: NextFunction) => {
        try {
            const from = String(
                req.query.from ||
                new Date(new Date().setHours(0, 0, 0, 0)).toISOString()
            );

            const to = String(
                req.query.to || new Date().toISOString()
            );

            const fromDate = new Date(from).getTime();
            const toDate = new Date(to).getTime();

            if (
                !Number.isFinite(fromDate) ||
                !Number.isFinite(toDate) ||
                fromDate > toDate
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid report date range"
                });
            }

            const records = tokens
                .filter(t => {
                    const created = new Date(t.created_at).getTime();

                    return created >= fromDate && created <= toDate;
                })
                .map(t => {
                    const queue = queues.find(q => q.id === t.queue_id);

                    return {
                        status: t.status,
                        issued_at: t.issued_at,
                        completed_at: t.completed_at,
                        queue: {
                            name: queue?.name || "Unknown Queue"
                        }
                    };
                });

            const summary = {
                total: records.length,
                completed: records.filter(t => t.status === "COMPLETED").length,
                cancelled: records.filter(t => t.status === "CANCELLED").length,
                waiting: records.filter(t => t.status === "WAITING").length
            };

            return res.json({
                success: true,
                data: {
                    summary,
                    records
                }
            });
        } catch (error) {
            return next(error);
        }
    }
);

// QUEUE ANALYTICS
r.get(
    "/analytics",
    (_req: Request, res: Response, next: NextFunction) => {
        try {
            const data = queues.map(q => {
                const queueTokens = tokens.filter(
                    t => t.queue_id === q.id
                );

                return {
                    id: q.id,
                    name: q.name,
                    total_tokens: queueTokens.length,
                    completed: queueTokens.filter(
                        t => t.status === "COMPLETED"
                    ).length
                };
            });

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
