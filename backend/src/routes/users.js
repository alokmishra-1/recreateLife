
import express from "express";
import adminOnly from "../middleware/adminMiddleware.js";

const router = express.Router();

// Delete user by ID (Admin only)
router.delete("/:id", adminOnly, async (req, res, next) => {
  try {
    const userId = Number(req.params.id);

    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID.",
      });
    }

    const user = await req.app.locals.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, role: true },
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

    await req.app.locals.prisma.user.delete({
      where: { id: userId },
    });

    return res.status(200).json({
      success: true,
      message: "User deleted successfully.",
      userId: user.id,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
