import cors from "cors";
import express from "express";
import prisma from "./config/prisma.js";
import { createAuthRouter } from "./routes/auth.js";
import roadmapRouter from "./routes/roadmap.js";
import progressRouter from "./routes/progress.js";

const app = express()

// Middlewares
app.use(cors())
app.use(express.json())
app.use("/api/auth", createAuthRouter(prisma));
app.use("/api/roadmaps", roadmapRouter);
app.use("/api/progress", progressRouter);

// database test
app.get("/test-db", async (req, res) => {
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
    console.error(error);

    res.status(500).json({
      success: false,
      message: "Database connection failed",
    });
  }
});

// home route
app.get('/',(req,res)=>{
    res.json({
        message:"RestartLife API is running",
    })
})

export default app;