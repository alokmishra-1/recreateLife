
import { Router } from "express";
import prisma from "../config/prisma.js";

const router = Router();

function isValidId(id) {
  return Number.isSafeInteger(id) && id > 0;
}

// MARK TOPIC AS COMPLETED
router.post("/topics/:topicId/complete", async (req, res, next) => {
  try {
    const topicId = Number(req.params.topicId);
    const userId = req.user.id;

    if (!isValidId(topicId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid topic ID",
      });
    }

    if (!isValidId(userId)) {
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

    const completedAt = new Date();

    const progress = await prisma.userProgress.upsert({
      where: {
        userId_topicId: {
          userId,
          topicId,
        },
      },
      update: {
        completed: true,
        completedAt,
      },
      create: {
        userId,
        topicId,
        completed: true,
        completedAt,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Topic marked as completed",
      progress,
    });
  } catch (error) {
    return next(error);
  }
});

// MARK TOPIC AS INCOMPLETE
router.patch("/topics/:topicId/incomplete", async (req, res, next) => {
  try {
    const topicId = Number(req.params.topicId);
    const userId = req.user.id;

    if (!isValidId(topicId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid topic ID",
      });
    }

    if (!isValidId(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const result = await prisma.userProgress.updateMany({
      where: {
        userId,
        topicId,
      },
      data: {
        completed: false,
        completedAt: null,
      },
    });

    if (result.count === 0) {
      return res.status(404).json({
        success: false,
        message: "Progress record not found",
      });
    }

    const progress = await prisma.userProgress.findUnique({
      where: {
        userId_topicId: {
          userId,
          topicId,
        },
      },
    });

    return res.status(200).json({
      success: true,
      message: "Topic marked as incomplete",
      progress,
    });
  } catch (error) {
    return next(error);
  }
});

// GET USER PROGRESS
router.get("/me", async (req, res, next) => {
  try {
    const userId = req.user.id;

    if (!isValidId(userId)) {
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
    return next(error);
  }
});

// GET OVERALL PROGRESS SUMMARY
router.get("/me/summary", async (req, res, next) => {
  try {
    const userId = req.user.id;

    if (!isValidId(userId)) {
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
    return next(error);
  }
});

// GET ROADMAP-WISE PROGRESS
router.get("/roadmaps/:roadmapId", async (req, res, next) => {
  try {
    const roadmapId = Number(req.params.roadmapId);
    const userId = req.user.id;

    if (!isValidId(roadmapId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid roadmap ID",
      });
    }

    if (!isValidId(userId)) {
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
      roadmap,
      summary: {
        totalTopics,
        completedTopics,
        incompleteTopics,
        percentage,
      },
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
