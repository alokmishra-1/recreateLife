
import { Router } from "express";
import prisma from "../config/prisma.js";
import adminOnly from "../middleware/adminMiddleware.js";
import validateOptionalDescription from "../utils/validation.js";

const router = Router();

// ========================================
// GET ALL ROADMAPS
// ========================================
router.get("/", async (req, res) => {
  try {
    const roadmaps = await prisma.roadmap.findMany({
      orderBy: { createdAt: "desc" },
    });

    res.status(200).json({
      success: true,
      count: roadmaps.length,
      roadmaps,
    });
  } catch (error) {
    console.error("Fetch roadmaps error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch roadmaps",
    });
  }
});

// ========================================
// GET SINGLE ROADMAP WITH ALL CONTENT
// ========================================
router.get("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid roadmap ID",
      });
    }

    const roadmap = await prisma.roadmap.findUnique({
      where: { id },
      include: {
        subjects: {
          include: {
            chapters: {
              include: {
                topics: true,
              },
            },
          },
        },
      },
    });

    if (!roadmap) {
      return res.status(404).json({
        success: false,
        message: "Roadmap not found",
      });
    }

    res.status(200).json({
      success: true,
      roadmap,
    });
  } catch (error) {
    console.error("Fetch roadmap error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch roadmap",
    });
  }
});


// GET SUBJECTS BY ROADMAP ID

router.get("/:id/subjects", async (req, res) => {
  try {
    const roadmapId = Number(req.params.id);

    if (!Number.isInteger(roadmapId) || roadmapId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid roadmap ID",
      });
    }

    const roadmap = await prisma.roadmap.findUnique({
      where: { id: roadmapId },
      select: { id: true },
    });

    if (!roadmap) {
      return res.status(404).json({
        success: false,
        message: "Roadmap not found",
      });
    }

    const subjects = await prisma.subject.findMany({
      where: { roadmapId },
      orderBy: { createdAt: "asc" },
    });

    return res.status(200).json({
      success: true,
      count: subjects.length,
      subjects,
    });
  } catch (error) {
    console.error("Fetch subjects error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch subjects",
    });
  }
});


// GET CHAPTERS BY SUBJECT ID

router.get("/:id/subjects/:subjectId/chapters", async (req, res) => {
  try {
    const roadmapId = Number(req.params.id);
    const subjectId = Number(req.params.subjectId);

    if (
      !Number.isInteger(roadmapId) || roadmapId <= 0 ||
      !Number.isInteger(subjectId) || subjectId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid roadmap or subject ID",
      });
    }

    const subject = await prisma.subject.findFirst({
      where: {
        id: subjectId,
        roadmapId,
      },
      select: { id: true },
    });

    if (!subject) {
      return res.status(404).json({
        success: false,
        message: "Subject not found in this roadmap",
      });
    }

    const chapters = await prisma.chapter.findMany({
      where: {
        subjectId,
        subject: { roadmapId },
      },
      orderBy: { createdAt: "asc" },
    });

    return res.status(200).json({
      success: true,
      count: chapters.length,
      chapters,
    });
  } catch (error) {
    console.error("Fetch chapters error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch chapters",
    });
  }
});

// GET TOPICS BY CHAPTER ID

router.get(
  "/:id/subjects/:subjectId/chapters/:chapterId/topics",
  async (req, res) => {
    try {
      const roadmapId = Number(req.params.id);
      const subjectId = Number(req.params.subjectId);
      const chapterId = Number(req.params.chapterId);

      if (
        !Number.isInteger(roadmapId) || roadmapId <= 0 ||
        !Number.isInteger(subjectId) || subjectId <= 0 ||
        !Number.isInteger(chapterId) || chapterId <= 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid IDs",
        });
      }

      const chapter = await prisma.chapter.findFirst({
        where: {
          id: chapterId,
          subjectId,
          subject: { roadmapId },
        },
        select: { id: true },
      });

      if (!chapter) {
        return res.status(404).json({
          success: false,
          message: "Chapter not found in this roadmap",
        });
      }

      const topics = await prisma.topic.findMany({
        where: {
          chapterId,
          chapter: {
            subjectId,
            subject: { roadmapId },
          },
        },
        orderBy: { createdAt: "asc" },
      });

      return res.status(200).json({
        success: true,
        count: topics.length,
        topics,
      });
    } catch (error) {
      console.error("Fetch topics error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to fetch topics",
      });
    }
  }
);

// CREATE ROADMAP - ADMIN ONLY

router.post("/", adminOnly, async (req, res) => {
  try {
    const { title, description } = req.body;

    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "Roadmap title is required",
      });
    }

    const descriptionResult = validateOptionalDescription(description);

    if (!descriptionResult.valid) {
      return res.status(400).json({
        success: false,
        message: "Description must be a string",
      });
    }

    const roadmap = await prisma.roadmap.create({
      data: {
        title: title.trim(),
        description: descriptionResult.value,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Roadmap created successfully",
      roadmap,
    });
  } catch (error) {
    console.error("Create roadmap error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create roadmap",
    });
  }
});


// UPDATE ROADMAP - ADMIN ONLY

router.put("/:id", adminOnly, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { title, description } = req.body;

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid roadmap ID",
      });
    }

    if (
      title !== undefined &&
      (typeof title !== "string" || !title.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid roadmap title",
      });
    }

    if (title === undefined && description === undefined) {
      return res.status(400).json({
        success: false,
        message: "At least one field is required",
      });
    }

    const descriptionResult =
      description !== undefined
        ? validateOptionalDescription(description)
        : null;

    if (descriptionResult && !descriptionResult.valid) {
      return res.status(400).json({
        success: false,
        message: "Description must be a string",
      });
    }

    const existingRoadmap = await prisma.roadmap.findUnique({
      where: { id },
    });

    if (!existingRoadmap) {
      return res.status(404).json({
        success: false,
        message: "Roadmap not found",
      });
    }

    const roadmap = await prisma.roadmap.update({
      where: { id },
      data: {
        ...(title !== undefined && { title: title.trim() }),
        ...(description !== undefined && {
          description: descriptionResult.value,
        }),
      },
    });

    return res.status(200).json({
      success: true,
      message: "Roadmap updated successfully",
      roadmap,
    });
  } catch (error) {
    console.error("Update roadmap error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update roadmap",
    });
  }
});

// ========================================
// DELETE ROADMAP - ADMIN ONLY
// ========================================
router.delete("/:id", adminOnly, async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid roadmap ID",
      });
    }

    const existingRoadmap = await prisma.roadmap.findUnique({
      where: { id },
    });

    if (!existingRoadmap) {
      return res.status(404).json({
        success: false,
        message: "Roadmap not found",
      });
    }

    await prisma.roadmap.delete({
      where: { id },
    });

    res.status(200).json({
      success: true,
      message: "Roadmap deleted successfully",
    });
  } catch (error) {
    console.error("Delete roadmap error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete roadmap",
    });
  }
});

// CREATE SUBJECT - ADMIN ONLY

router.post("/:id/subjects", adminOnly, async (req, res) => {
  try {
    const roadmapId = Number(req.params.id);
    const { title, description } = req.body;

    if (!Number.isInteger(roadmapId) || roadmapId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid roadmap ID",
      });
    }

    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "Subject title is required",
      });
    }

    const descriptionResult = validateOptionalDescription(description);

    if (!descriptionResult.valid) {
      return res.status(400).json({
        success: false,
        message: "Description must be a string",
      });
    }

    const roadmap = await prisma.roadmap.findUnique({
      where: { id: roadmapId },
    });

    if (!roadmap) {
      return res.status(404).json({
        success: false,
        message: "Roadmap not found",
      });
    }

    const subject = await prisma.subject.create({
      data: {
        title: title.trim(),
        description: descriptionResult.value,
        roadmapId,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Subject created successfully",
      subject,
    });
  } catch (error) {
    console.error("Create subject error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create subject",
    });
  }
});


// UPDATE SUBJECT - ADMIN ONLY

router.put("/:id/subjects/:subjectId", adminOnly, async (req, res) => {
  try {
    const roadmapId = Number(req.params.id);
    const subjectId = Number(req.params.subjectId);
    const { title, description } = req.body;

    if (
      !Number.isInteger(roadmapId) || roadmapId <= 0 ||
      !Number.isInteger(subjectId) || subjectId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid IDs",
      });
    }

    if (
      title !== undefined &&
      (typeof title !== "string" || !title.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid subject title",
      });
    }

    if (title === undefined && description === undefined) {
      return res.status(400).json({
        success: false,
        message: "At least one field is required",
      });
    }

    const descriptionResult =
      description !== undefined
        ? validateOptionalDescription(description)
        : null;

    if (descriptionResult && !descriptionResult.valid) {
      return res.status(400).json({
        success: false,
        message: "Description must be a string",
      });
    }

    const existingSubject = await prisma.subject.findFirst({
      where: {
        id: subjectId,
        roadmapId,
      },
    });

    if (!existingSubject) {
      return res.status(404).json({
        success: false,
        message: "Subject not found in this roadmap",
      });
    }

    const subject = await prisma.subject.update({
      where: { id: subjectId },
      data: {
        ...(title !== undefined && { title: title.trim() }),
        ...(description !== undefined && {
          description: descriptionResult.value,
        }),
      },
    });

    return res.status(200).json({
      success: true,
      message: "Subject updated successfully",
      subject,
    });
  } catch (error) {
    console.error("Update subject error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update subject",
    });
  }
});

// ========================================
// DELETE SUBJECT - ADMIN ONLY
// ========================================
router.delete("/:id/subjects/:subjectId", adminOnly, async (req, res) => {
  try {
    const roadmapId = Number(req.params.id);
    const subjectId = Number(req.params.subjectId);

    if (
      !Number.isInteger(roadmapId) || roadmapId <= 0 ||
      !Number.isInteger(subjectId) || subjectId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid IDs",
      });
    }

    const existingSubject = await prisma.subject.findFirst({
      where: { id: subjectId, roadmapId },
    });

    if (!existingSubject) {
      return res.status(404).json({
        success: false,
        message: "Subject not found in this roadmap",
      });
    }

    await prisma.subject.delete({
      where: { id: subjectId },
    });

    res.status(200).json({
      success: true,
      message: "Subject deleted successfully",
    });
  } catch (error) {
    console.error("Delete subject error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete subject",
    });
  }
});

// CREATE CHAPTER - ADMIN ONLY

router.post("/:id/subjects/:subjectId/chapters", adminOnly, async (req, res) => {
  try {
    const roadmapId = Number(req.params.id);
    const subjectId = Number(req.params.subjectId);
    const { title, description } = req.body;

    if (
      !Number.isInteger(roadmapId) || roadmapId <= 0 ||
      !Number.isInteger(subjectId) || subjectId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid IDs",
      });
    }

    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "Chapter title is required",
      });
    }

    const descriptionResult = validateOptionalDescription(description);

    if (!descriptionResult.valid) {
      return res.status(400).json({
        success: false,
        message: "Description must be a string",
      });
    }

    const subject = await prisma.subject.findFirst({
      where: {
        id: subjectId,
        roadmapId,
      },
    });

    if (!subject) {
      return res.status(404).json({
        success: false,
        message: "Subject not found in this roadmap",
      });
    }

    const chapter = await prisma.chapter.create({
      data: {
        title: title.trim(),
        description: descriptionResult.value,
        subjectId,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Chapter created successfully",
      chapter,
    });
  } catch (error) {
    console.error("Create chapter error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create chapter",
    });
  }
});

// UPDATE CHAPTER - ADMIN ONLY

router.put(
  "/:id/subjects/:subjectId/chapters/:chapterId",
  adminOnly,
  async (req, res) => {
    try {
      const roadmapId = Number(req.params.id);
      const subjectId = Number(req.params.subjectId);
      const chapterId = Number(req.params.chapterId);
      const { title, description } = req.body;

      if (
        !Number.isInteger(roadmapId) || roadmapId <= 0 ||
        !Number.isInteger(subjectId) || subjectId <= 0 ||
        !Number.isInteger(chapterId) || chapterId <= 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid IDs",
        });
      }

      if (
        title !== undefined &&
        (typeof title !== "string" || !title.trim())
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid chapter title",
        });
      }

      if (title === undefined && description === undefined) {
        return res.status(400).json({
          success: false,
          message: "At least one field is required",
        });
      }

      const descriptionResult =
        description !== undefined
          ? validateOptionalDescription(description)
          : null;

      if (descriptionResult && !descriptionResult.valid) {
        return res.status(400).json({
          success: false,
          message: "Description must be a string",
        });
      }

      const existingChapter = await prisma.chapter.findFirst({
        where: {
          id: chapterId,
          subjectId,
          subject: { roadmapId },
        },
      });

      if (!existingChapter) {
        return res.status(404).json({
          success: false,
          message: "Chapter not found in this subject",
        });
      }

      const chapter = await prisma.chapter.update({
        where: { id: chapterId },
        data: {
          ...(title !== undefined && { title: title.trim() }),
          ...(description !== undefined && {
            description: descriptionResult.value,
          }),
        },
      });

      return res.status(200).json({
        success: true,
        message: "Chapter updated successfully",
        chapter,
      });
    } catch (error) {
      console.error("Update chapter error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to update chapter",
      });
    }
  }
);

// ========================================
// DELETE CHAPTER - ADMIN ONLY
// ========================================
router.delete(
  "/:id/subjects/:subjectId/chapters/:chapterId",
  adminOnly,
  async (req, res) => {
    try {
      const roadmapId = Number(req.params.id);
      const subjectId = Number(req.params.subjectId);
      const chapterId = Number(req.params.chapterId);

      if (
        !Number.isInteger(roadmapId) || roadmapId <= 0 ||
        !Number.isInteger(subjectId) || subjectId <= 0 ||
        !Number.isInteger(chapterId) || chapterId <= 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid IDs",
        });
      }

      const existingChapter = await prisma.chapter.findFirst({
        where: {
          id: chapterId,
          subjectId,
          subject: { roadmapId },
        },
      });

      if (!existingChapter) {
        return res.status(404).json({
          success: false,
          message: "Chapter not found in this subject",
        });
      }

      await prisma.chapter.delete({
        where: { id: chapterId },
      });

      res.status(200).json({
        success: true,
        message: "Chapter deleted successfully",
      });
    } catch (error) {
      console.error("Delete chapter error:", error);
      res.status(500).json({
        success: false,
        message: "Failed to delete chapter",
      });
    }
  }
);

// CREATE TOPIC - ADMIN ONLY
router.post(
  "/:id/subjects/:subjectId/chapters/:chapterId/topics",
  adminOnly,
  async (req, res) => {
    try {
      const roadmapId = Number(req.params.id);
      const subjectId = Number(req.params.subjectId);
      const chapterId = Number(req.params.chapterId);
      const { title, description } = req.body;

      if (
        !Number.isInteger(roadmapId) || roadmapId <= 0 ||
        !Number.isInteger(subjectId) || subjectId <= 0 ||
        !Number.isInteger(chapterId) || chapterId <= 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid IDs",
        });
      }

      if (typeof title !== "string" || !title.trim()) {
        return res.status(400).json({
          success: false,
          message: "Topic title is required",
        });
      }

      const descriptionResult = validateOptionalDescription(description);

      if (!descriptionResult.valid) {
        return res.status(400).json({
          success: false,
          message: "Description must be a string",
        });
      }

      const chapter = await prisma.chapter.findFirst({
        where: {
          id: chapterId,
          subjectId,
          subject: { roadmapId },
        },
      });

      if (!chapter) {
        return res.status(404).json({
          success: false,
          message: "Chapter not found in this roadmap",
        });
      }

      const topic = await prisma.topic.create({
        data: {
          title: title.trim(),
          description: descriptionResult.value,
          chapterId,
        },
      });

      return res.status(201).json({
        success: true,
        message: "Topic created successfully",
        topic,
      });
    } catch (error) {
      console.error("Create topic error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to create topic",
      });
    }
  }
);


// UPDATE TOPIC - ADMIN ONLY

router.put(
  "/:id/subjects/:subjectId/chapters/:chapterId/topics/:topicId",
  adminOnly,
  async (req, res) => {
    try {
      const roadmapId = Number(req.params.id);
      const subjectId = Number(req.params.subjectId);
      const chapterId = Number(req.params.chapterId);
      const topicId = Number(req.params.topicId);
      const { title, description } = req.body;

      if (
        !Number.isInteger(roadmapId) || roadmapId <= 0 ||
        !Number.isInteger(subjectId) || subjectId <= 0 ||
        !Number.isInteger(chapterId) || chapterId <= 0 ||
        !Number.isInteger(topicId) || topicId <= 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid IDs",
        });
      }

      if (
        title !== undefined &&
        (typeof title !== "string" || !title.trim())
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid topic title",
        });
      }

      if (title === undefined && description === undefined) {
        return res.status(400).json({
          success: false,
          message: "At least one field is required",
        });
      }

      const descriptionResult =
        description !== undefined
          ? validateOptionalDescription(description)
          : null;

      if (descriptionResult && !descriptionResult.valid) {
        return res.status(400).json({
          success: false,
          message: "Description must be a string",
        });
      }

      const existingTopic = await prisma.topic.findFirst({
        where: {
          id: topicId,
          chapterId,
          chapter: {
            subjectId,
            subject: { roadmapId },
          },
        },
      });

      if (!existingTopic) {
        return res.status(404).json({
          success: false,
          message: "Topic not found in this chapter",
        });
      }

      const topic = await prisma.topic.update({
        where: { id: topicId },
        data: {
          ...(title !== undefined && { title: title.trim() }),
          ...(description !== undefined && {
            description: descriptionResult.value,
          }),
        },
      });

      return res.status(200).json({
        success: true,
        message: "Topic updated successfully",
        topic,
      });
    } catch (error) {
      console.error("Update topic error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to update topic",
      });
    }
  }
);

// ========================================
// DELETE TOPIC - ADMIN ONLY
// ========================================
router.delete(
  "/:id/subjects/:subjectId/chapters/:chapterId/topics/:topicId",
  adminOnly,
  async (req, res) => {
    try {
      const roadmapId = Number(req.params.id);
      const subjectId = Number(req.params.subjectId);
      const chapterId = Number(req.params.chapterId);
      const topicId = Number(req.params.topicId);

      if (
        !Number.isInteger(roadmapId) || roadmapId <= 0 ||
        !Number.isInteger(subjectId) || subjectId <= 0 ||
        !Number.isInteger(chapterId) || chapterId <= 0 ||
        !Number.isInteger(topicId) || topicId <= 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid IDs",
        });
      }

      const existingTopic = await prisma.topic.findFirst({
        where: {
          id: topicId,
          chapterId,
          chapter: {
            subjectId,
            subject: { roadmapId },
          },
        },
      });

      if (!existingTopic) {
        return res.status(404).json({
          success: false,
          message: "Topic not found in this chapter",
        });
      }

      await prisma.topic.delete({
        where: { id: topicId },
      });

      res.status(200).json({
        success: true,
        message: "Topic deleted successfully",
      });
    } catch (error) {
      console.error("Delete topic error:", error);
      res.status(500).json({
        success: false,
        message: "Failed to delete topic",
      });
    }
  }
);

export default router;
