
import { Request, Response, NextFunction } from "express";
import { users, sessions } from "../store";

declare global {
    namespace Express {
        interface Request {
            user?: {
                id: string;
                email: string;
                role: string;
            };
        }
    }
}

export function authenticate(
    req: Request,
    res: Response,
    next: NextFunction
) {
    const header = req.headers.authorization;

    if (!header || !header.startsWith("Bearer ")) {
        return res.status(401).json({
            success: false,
            message: "Authentication required"
        });
    }

    const token = header.slice(7);
    const userId = sessions.get(token);

    if (!userId) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired session"
        });
    }

    const user = users.find((u) => u.id === userId);

    if (!user) {
        sessions.delete(token);

        return res.status(401).json({
            success: false,
            message: "User not found"
        });
    }

    req.user = {
        id: user.id,
        email: user.email,
        role: user.role
    };

    next();
}

export function allow(...roles: string[]) {
    return (
        req: Request,
        res: Response,
        next: NextFunction
    ) => {
        if (!req.user || !roles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "You do not have permission"
            });
        }

        next();
    };
}
