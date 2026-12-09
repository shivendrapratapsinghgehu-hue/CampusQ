
import { Router, Request, Response } from "express";
import { z } from "zod";
import {
    randomBytes,
    randomUUID,
    scryptSync,
    timingSafeEqual
} from "crypto";

import { users, sessions, createId } from "../store";

const router = Router();

function hashPassword(password: string, salt: string) {
    return scryptSync(password, salt, 64).toString("hex");
}

function verifyPassword(password: string, salt: string, hash: string) {
    const actual = Buffer.from(hashPassword(password, salt), "hex");
    const expected = Buffer.from(hash, "hex");

    return actual.length === expected.length &&
        timingSafeEqual(actual, expected);
}

// REGISTER
router.post("/register", (req: Request, res: Response) => {
    try {
        const input = z.object({
            full_name: z.string().trim().min(2).max(100),
            email: z.string().trim().email().transform(v => v.toLowerCase()),
            password: z.string().min(8).max(100),
            student_id: z.string().optional()
        }).parse(req.body);

        const existing = users.find(
            u => u.email === input.email
        );

        if (existing) {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }

        const salt = randomBytes(16).toString("hex");
        const password_hash = hashPassword(input.password, salt);

        const user = {
            id: createId(),
            full_name: input.full_name,
            email: input.email,
            password_hash,
            salt,
            student_id: input.student_id || null,
            role: "VISITOR",
            created_at: new Date().toISOString()
        };

        users.push(user);

        const token = randomUUID();
        sessions.set(token, user.id);

        return res.status(201).json({
            success: true,
            message: "Registration successful",
            data: {
                token,
                user: {
                    id: user.id,
                    full_name: user.full_name,
                    email: user.email,
                    role: user.role
                }
            }
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: "Invalid registration details",
            error
        });
    }
});

// LOGIN
router.post("/login", (req: Request, res: Response) => {
    try {
        const input = z.object({
            email: z.string().email().transform(v => v.toLowerCase()),
            password: z.string().min(1)
        }).parse(req.body);

        const user = users.find(u => u.email === input.email);

        if (
            !user ||
            !verifyPassword(input.password, user.salt, user.password_hash)
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const token = randomUUID();
        sessions.set(token, user.id);

        return res.json({
            success: true,
            message: "Login successful",
            data: {
                token,
                user: {
                    id: user.id,
                    full_name: user.full_name,
                    email: user.email,
                    role: user.role
                }
            }
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: "Invalid login details"
        });
    }
});

// CURRENT USER
router.get("/me", (req: Request, res: Response) => {
    const header = req.headers.authorization;
    const token = header?.startsWith("Bearer ")
        ? header.slice(7)
        : "";

    const userId = sessions.get(token);
    const user = users.find(u => u.id === userId);

    if (!user) {
        return res.status(401).json({
            success: false,
            message: "Session invalid or expired"
        });
    }

    return res.json({
        success: true,
        data: {
            id: user.id,
            full_name: user.full_name,
            email: user.email,
            role: user.role
        }
    });
});

// LOGOUT
router.post("/logout", (req: Request, res: Response) => {
    const header = req.headers.authorization;
    const token = header?.startsWith("Bearer ")
        ? header.slice(7)
        : "";

    sessions.delete(token);

    return res.json({
        success: true,
        message: "Logged out successfully"
    });
});

export default router;
