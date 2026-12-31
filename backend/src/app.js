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

// ==============================
// Global Middlewares
// ==============================

app.use(cors());
app.use(express.json());
app.use("/api/users", protect, usersRouter);


// ==============================
// Authentication Routes
// ==============================

app.use("/api/auth", createAuthRouter(prisma));

// ==============================
// Protected Routes
// ==============================

app.use("/api/roadmaps", protect, roadmapRouter);
app.use("/api/progress", protect, progressRouter);

app.locals.prisma = prisma;

// ==============================
// Database Test Route
// ==============================


app.get("/test-db", async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
      },
    });

    res.status(200).json({
      success: true,
      message: "Database connected successfully!",
      users,
    });
  } catch (error) {
    next(error);
  }
});

// ==============================
// Home Route
// ==============================

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "RestartLife API is running",
  });
});

// ==============================
// 404 Not Found Handler
// ==============================

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// ==============================
// Global Error Handler
// ==============================

app.use((error, req, res, next) => {
  console.error("Global Error:", error);

  // Invalid JSON request body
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

  const statusCode = error.statusCode || error.status || 500;

  const message =
    statusCode >= 500
      ? "Internal server error"
      : error.message || "Something went wrong";

  res.status(statusCode).json({
    success: false,
    message,
  });
});

export default app;
