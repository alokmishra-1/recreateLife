
import { Router } from "express";
import prisma from "../config/prisma.js";

const router = Router();

// ========================================
// MARK TOPIC AS COMPLETED
// ========================================
router.post("/topics/:topicId/complete", async (req, res) => {
  try {
    const topicId = Number(req.params.topicId);
    const userId = req.user.id;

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
      select: { id: true },
    });

    if (!topic) {
      return res.status(404).json({
        success: false,
        message: "Topic not found",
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

    return res.status(200).json({
      success: true,
      message: "Topic marked as completed",
      progress,
    });
  } catch (error) {
    console.error("Complete topic error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to complete topic",
    });
  }
});

// ========================================
// MARK TOPIC AS INCOMPLETE
// ========================================
router.patch("/topics/:topicId/incomplete", async (req, res) => {
  try {
    const topicId = Number(req.params.topicId);
    const userId = req.user.id;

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

    return res.status(200).json({
      success: true,
      message: "Topic marked as incomplete",
      progress,
    });
  } catch (error) {
    console.error("Incomplete topic error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update topic progress",
    });
  }
});

// ========================================
// GET USER PROGRESS
// ========================================
router.get("/me", async (req, res) => {
  try {
    const userId = req.user.id;

    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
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

    const completedTopics = progress.filter(
      (item) => item.completed
    ).length;

    return res.status(200).json({
      success: true,
      totalTopicsTracked: progress.length,
      completedTopics,
      incompleteTopics: progress.length - completedTopics,
      progress,
    });
  } catch (error) {
    console.error("Get user progress error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch user progress",
    });
  }
});

// ========================================
// GET OVERALL PROGRESS SUMMARY
// ========================================
router.get("/me/summary", async (req, res) => {
  try {
    const userId = req.user.id;

    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const [totalTopics, completedTopics] = await Promise.all([
      prisma.topic.count(),

      prisma.userProgress.count({
        where: {
          userId,
          completed: true,
        },
      }),
    ]);

    const incompleteTopics = Math.max(
      totalTopics - completedTopics,
      0
    );

    const percentage =
      totalTopics === 0
        ? 0
        : Math.round((completedTopics / totalTopics) * 100);

    return res.status(200).json({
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

    return res.status(500).json({
      success: false,
      message: "Failed to calculate progress summary",
    });
  }
});

// ========================================
// GET ROADMAP-WISE PROGRESS
// ========================================
router.get("/roadmaps/:roadmapId", async (req, res) => {
  try {
    const roadmapId = Number(req.params.roadmapId);
    const userId = req.user.id;

    if (!Number.isInteger(roadmapId) || roadmapId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid roadmap ID",
      });
    }

    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const roadmap = await prisma.roadmap.findUnique({
      where: { id: roadmapId },
      select: {
        id: true,
        title: true,
        description: true,
      },
    });

    if (!roadmap) {
      return res.status(404).json({
        success: false,
        message: "Roadmap not found",
      });
    }

    const topicFilter = {
      chapter: {
        subject: {
          roadmapId,
        },
      },
    };

    const [totalTopics, completedTopics] = await Promise.all([
      prisma.topic.count({
        where: topicFilter,
      }),

      prisma.userProgress.count({
        where: {
          userId,
          completed: true,
          topic: topicFilter,
        },
      }),
    ]);

    const incompleteTopics = totalTopics - completedTopics;

    const percentage =
      totalTopics === 0
        ? 0
        : Math.round((completedTopics / totalTopics) * 100);

    return res.status(200).json({
      success: true,
      roadmap,
      summary: {
        totalTopics,
        completedTopics,
        incompleteTopics,
        percentage,
      },
    });
  } catch (error) {
    console.error("Roadmap progress error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to calculate roadmap progress",
    });
  }
});

export default router;
