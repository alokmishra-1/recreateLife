import { Router } from "express";
import prisma from "../config/prisma.js";

const router = Router();

// MARK TOPIC AS COMPLETED
router.post("/topics/:topicId/complete", async (req, res) => {
  try {
    const topicId = Number(req.params.topicId);

    // Temporary: testing ke liye userId
    const userId = Number(req.body.userId);

    if (!Number.isInteger(topicId) || topicId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid topic ID",
      });
    }

    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const topic = await prisma.topic.findUnique({
      where: { id: topicId },
    });

    if (!topic) {
      return res.status(404).json({
        success: false,
        message: "Topic not found",
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const progress = await prisma.userProgress.upsert({
      where: {
        userId_topicId: {
          userId,
          topicId,
        },
      },
      update: {
        completed: true,
        completedAt: new Date(),
      },
      create: {
        userId,
        topicId,
        completed: true,
        completedAt: new Date(),
      },
    });

    res.status(200).json({
      success: true,
      message: "Topic marked as completed",
      progress,
    });
  } catch (error) {
    console.error("Complete topic error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to complete topic",
    });
  }
});

// MARK TOPIC AS INCOMPLETE
router.patch("/topics/:topicId/incomplete", async (req, res) => {
  try {
    const topicId = Number(req.params.topicId);
    const userId = Number(req.body.userId);

    if (!Number.isInteger(topicId) || topicId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid topic ID",
      });
    }

    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const existingProgress = await prisma.userProgress.findUnique({
      where: {
        userId_topicId: {
          userId,
          topicId,
        },
      },
    });

    if (!existingProgress) {
      return res.status(404).json({
        success: false,
        message: "Progress record not found",
      });
    }

    const progress = await prisma.userProgress.update({
      where: {
        userId_topicId: {
          userId,
          topicId,
        },
      },
      data: {
        completed: false,
        completedAt: null,
      },
    });

    res.status(200).json({
      success: true,
      message: "Topic marked as incomplete",
      progress,
    });
  } catch (error) {
    console.error("Incomplete topic error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update topic progress",
    });
  }
});

// GET USER PROGRESS
router.get("/users/:userId", async (req, res) => {
  try {
    const userId = Number(req.params.userId);

    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const progress = await prisma.userProgress.findMany({
      where: { userId },
      include: {
        topic: {
          include: {
            chapter: {
              include: {
                subject: true,
              },
            },
          },
        },
      },
      orderBy: {
        updatedAt: "desc",
      },
    });

    const completedCount = progress.filter(
      (item) => item.completed
    ).length;

    res.status(200).json({
      success: true,
      totalTopicsTracked: progress.length,
      completedTopics: completedCount,
      incompleteTopics: progress.length - completedCount,
      progress,
    });
  } catch (error) {
    console.error("Get user progress error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch user progress",
    });
  }
});

// GET OVERALL PROGRESS
router.get("/users/:userId/summary", async (req, res) => {
  try {
    const userId = Number(req.params.userId);

    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const totalTopics = await prisma.topic.count();

    const completedTopics = await prisma.userProgress.count({
      where: {
        userId,
        completed: true,
      },
    });

    const incompleteTopics = totalTopics - completedTopics;

    const percentage =
      totalTopics === 0
        ? 0
        : Math.round((completedTopics / totalTopics) * 100);

    res.status(200).json({
      success: true,
      summary: {
        totalTopics,
        completedTopics,
        incompleteTopics,
        percentage,
      },
    });
  } catch (error) {
    console.error("Progress summary error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to calculate progress summary",
    });
  }
});

export default router;