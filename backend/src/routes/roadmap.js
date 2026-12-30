import { Router } from "express";
import prisma from "../config/prisma.js";

const router = Router();

// GET all roadmaps
router.get("/", async (req, res) => {
  try {
    const roadmaps = await prisma.roadmap.findMany({
      orderBy: {
        createdAt: "desc",
      },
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

// GET single roadmap with subjects, chapters and topics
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

// GET subjects by roadmap ID
router.get("/:id/subjects", async (req, res) => {
  try {
    const roadmapId = Number(req.params.id);

    if (!Number.isInteger(roadmapId) || roadmapId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid roadmap ID",
      });
    }

    const subjects = await prisma.subject.findMany({
      where: {
        roadmapId,
      },
      orderBy: {
        createdAt: "asc",
      },
    });

    res.status(200).json({
      success: true,
      count: subjects.length,
      subjects,
    });
  } catch (error) {
    console.error("Fetch subjects error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch subjects",
    });
  }
});

// GET chapters by subject ID
router.get("/:id/subjects/:subjectId/chapters", async (req, res) => {
  try {
    const roadmapId = Number(req.params.id);
    const subjectId = Number(req.params.subjectId);

    if (
      !Number.isInteger(roadmapId) ||
      roadmapId <= 0 ||
      !Number.isInteger(subjectId) ||
      subjectId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid roadmap or subject ID",
      });
    }

    const chapters = await prisma.chapter.findMany({
      where: {
        subjectId,
        subject: {
          roadmapId,
        },
      },
      orderBy: {
        createdAt: "asc",
      },
    });

    res.status(200).json({
      success: true,
      count: chapters.length,
      chapters,
    });
  } catch (error) {
    console.error("Fetch chapters error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch chapters",
    });
  }
});

// GET topics by chapter ID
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

      const topics = await prisma.topic.findMany({
        where: {
          chapterId,
          chapter: {
            subjectId,
            subject: {
              roadmapId,
            },
          },
        },
        orderBy: {
          createdAt: "asc",
        },
      });

      res.status(200).json({
        success: true,
        count: topics.length,
        topics,
      });
    } catch (error) {
      console.error("Fetch topics error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to fetch topics",
      });
    }
  }
);

// CREATE roadmap
router.post("/", async (req, res) => {
  try {
    const { title, description } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "Roadmap title is required",
      });
    }

    const roadmap = await prisma.roadmap.create({
      data: {
        title: title.trim(),
        description: description?.trim() || null,
      },
    });

    res.status(201).json({
      success: true,
      message: "Roadmap created successfully",
      roadmap,
    });
  } catch (error) {
    console.error("Create roadmap error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to create roadmap",
    });
  }
});

// UPDATE roadmap
router.put("/:id", async (req, res) => {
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
      (title !== undefined && !title.trim()) ||
      (description !== undefined && typeof description !== "string")
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid roadmap details",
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
          description: description.trim() || null,
        }),
      },
    });

    res.status(200).json({
      success: true,
      message: "Roadmap updated successfully",
      roadmap,
    });
  } catch (error) {
    console.error("Update roadmap error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update roadmap",
    });
  }
});

// DELETE roadmap
router.delete("/:id", async (req, res) => {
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

// CREATE subject under a roadmap
router.post("/:id/subjects", async (req, res) => {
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
        description:
          typeof description === "string"
            ? description.trim() || null
            : null,
        roadmapId,
      },
    });

    res.status(201).json({
      success: true,
      message: "Subject created successfully",
      subject,
    });
  } catch (error) {
    console.error("Create subject error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to create subject",
    });
  }
});

// UPDATE subject
router.put("/:id/subjects/:subjectId", async (req, res) => {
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
      (title !== undefined &&
        (typeof title !== "string" || !title.trim())) ||
      (description !== undefined && typeof description !== "string")
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid subject details",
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
          description: description.trim() || null,
        }),
      },
    });

    res.status(200).json({
      success: true,
      message: "Subject updated successfully",
      subject,
    });
  } catch (error) {
    console.error("Update subject error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update subject",
    });
  }
});

// DELETE subject
router.delete("/:id/subjects/:subjectId", async (req, res) => {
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

    await prisma.subject.delete({
      where: {
        id: subjectId,
      },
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

// CREATE chapter under a subject
router.post(
  "/:id/subjects/:subjectId/chapters",
  async (req, res) => {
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
          description:
            typeof description === "string"
              ? description.trim() || null
              : null,
          subjectId,
        },
      });

      res.status(201).json({
        success: true,
        message: "Chapter created successfully",
        chapter,
      });
    } catch (error) {
      console.error("Create chapter error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to create chapter",
      });
    }
  }
);

// UPDATE chapter
router.put(
  "/:id/subjects/:subjectId/chapters/:chapterId",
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
        (title !== undefined &&
          (typeof title !== "string" || !title.trim())) ||
        (description !== undefined && typeof description !== "string")
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid chapter details",
        });
      }

      const existingChapter = await prisma.chapter.findFirst({
        where: {
          id: chapterId,
          subjectId,
          subject: {
            roadmapId,
          },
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
            description: description.trim() || null,
          }),
        },
      });

      res.status(200).json({
        success: true,
        message: "Chapter updated successfully",
        chapter,
      });
    } catch (error) {
      console.error("Update chapter error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to update chapter",
      });
    }
  }
);

// DELETE chapter
router.delete(
  "/:id/subjects/:subjectId/chapters/:chapterId",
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
          subject: {
            roadmapId,
          },
        },
      });

      if (!existingChapter) {
        return res.status(404).json({
          success: false,
          message: "Chapter not found in this subject",
        });
      }

      await prisma.chapter.delete({
        where: {
          id: chapterId,
        },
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

// CREATE topic under a chapter
router.post(
  "/:id/subjects/:subjectId/chapters/:chapterId/topics",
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

      const chapter = await prisma.chapter.findFirst({
        where: {
          id: chapterId,
          subjectId,
          subject: {
            roadmapId,
          },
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
          description:
            typeof description === "string"
              ? description.trim() || null
              : null,
          chapterId,
        },
      });

      res.status(201).json({
        success: true,
        message: "Topic created successfully",
        topic,
      });
    } catch (error) {
      console.error("Create topic error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to create topic",
      });
    }
  }
);

// UPDATE topic
router.put(
  "/:id/subjects/:subjectId/chapters/:chapterId/topics/:topicId",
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
        (title !== undefined &&
          (typeof title !== "string" || !title.trim())) ||
        (description !== undefined && typeof description !== "string")
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid topic details",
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
            description: description.trim() || null,
          }),
        },
      });

      res.status(200).json({
        success: true,
        message: "Topic updated successfully",
        topic,
      });
    } catch (error) {
      console.error("Update topic error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to update topic",
      });
    }
  }
);

// DELETE topic
router.delete(
  "/:id/subjects/:subjectId/chapters/:chapterId/topics/:topicId",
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