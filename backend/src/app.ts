
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";

import auth from "./routes/auth";
import queues from "./routes/queues";
import tokens from "./routes/tokens";
import staff from "./routes/staff";
import admin from "./routes/admin";
import live from "./routes/live";
import ai from "./routes/ai";

import { notFound, errors } from "./middleware/errors";
import { createDemoData } from "./store";

const app = express();

// Initialize temporary in-memory queue data
createDemoData();

// Security
app.use(helmet());

app.use(
    cors({
        origin: (
            process.env.FRONTEND_URL || "http://localhost:5173"
        ).split(","),
        credentials: true
    })
);

app.use(express.json({ limit: "20kb" }));

// General API rate limit
app.use(
    "/api",
    rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 300,
        standardHeaders: true,
        legacyHeaders: false
    })
);

// Health check
app.get("/health", (_req, res) => {
    res.json({
        success: true,
        message: "CampusQ API is running"
    });
});

// API routes
app.use("/api/auth", auth);
app.use("/api/queues", queues);
app.use("/api/tokens", tokens);
app.use("/api/staff", staff);
app.use("/api/admin", admin);
app.use("/api/live-board", live);

app.use(
    "/api/ai",
    rateLimit({
        windowMs: 60 * 1000,
        limit: 15
    }),
    ai
);

// Error handling
app.use(notFound);
app.use(errors);

export default app;
