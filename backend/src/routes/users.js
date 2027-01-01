
import express from "express";
import prisma from "../config/prisma.js";
import adminOnly from "../middleware/adminMiddleware.js";

const router = express.Router();

// DELETE USER (ADMIN ONLY)
router.delete("/:id", adminOnly, async (req, res, next) => {
  try {
    const userId = Number(req.params.id);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID.",
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        role: true,
      },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (user.role === "ADMIN") {
      return res.status(403).json({
        success: false,
        message: "Admin accounts cannot be deleted through this route.",
      });
    }

    try {
      await prisma.user.delete({
        where: { id: userId },
      });
    } catch (error) {
      if (error.code === "P2025") {
        return res.status(404).json({
          success: false,
          message: "User not found.",
        });
      }

      throw error;
    }

    return res.status(200).json({
      success: true,
      message: "User deleted successfully.",
      userId: user.id,
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
