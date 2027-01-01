
import cors from "cors";
import express from "express";
import "dotenv/config";
import prisma from "./config/prisma.js";
import { createAuthRouter } from "./routes/auth.js";
import roadmapRouter from "./routes/roadmap.js";
import progressRouter from "./routes/progress.js";
import protect from "./middleware/authMiddleware.js";
import usersRouter from "./routes/users.js";

const app = express();

app.locals.prisma = prisma;

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

// Global middlewares
app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);

app.use(express.json({ limit: "10kb" }));

// Home route
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "RecreateLife API is running",
  });
});

// Authentication routes
app.use("/api/auth", createAuthRouter(prisma));

// Protected routes
app.use("/api/users", protect, usersRouter);
app.use("/api/roadmaps", protect, roadmapRouter);
app.use("/api/progress", protect, progressRouter);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// Global error handler
app.use((error, req, res, next) => {
  const statusCode = error.statusCode || error.status || 500;

  console.error("Global Error:", {
    message: error.message,
    statusCode,
    method: req.method,
    path: req.originalUrl,
  });

  if (
    error instanceof SyntaxError &&
    error.status === 400 &&
    "body" in error
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON request body",
    });
  }

  if (error.type === "entity.too.large") {
    return res.status(413).json({
      success: false,
      message: "Request body is too large",
    });
  }

  const message =
    statusCode >= 500
      ? "Internal server error"
      : error.message || "Something went wrong";

  return res.status(statusCode).json({
    success: false,
    message,
  });
});

export default app;
