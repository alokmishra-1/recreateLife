import bcrypt from "bcrypt";
import express from "express";
import jwt from "jsonwebtoken";
import { createAuthMiddleware } from "../middleware/auth.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_ROUNDS = 12;
const MAX_BCRYPT_PASSWORD_BYTES = 72;
const DUMMY_PASSWORD_HASH =
  "$2b$12$tbGVRRAwnb1wzxOsqjl4dO/qXm/TDNrBOpEcyV7aEdMgwGg4yZCnG";

function isUniqueConstraintError(error) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

function sendEmailConflict(res) {
  return res.status(409).json({
    success: false,
    message: "An account with this email already exists.",
  });
}

function sendInvalidToken(res) {
  return res.status(401).json({
    success: false,
    message: "Invalid or expired token.",
  });
}

function validateRegistration(body) {
  const errors = {};
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!name) {
    errors.name = "Name is required.";
  } else if (Array.from(name).length > 100) {
    errors.name = "Name must be 100 characters or fewer.";
  }

  if (!email) {
    errors.email = "Email is required.";
  } else if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address.";
  }

  if (!password) {
    errors.password = "Password is required.";
  } else if (Array.from(password).length < 8) {
    errors.password = "Password must be at least 8 characters.";
  } else if (Buffer.byteLength(password, "utf8") > MAX_BCRYPT_PASSWORD_BYTES) {
    errors.password = "Password must be 72 bytes or fewer.";
  }

  return { errors, name, email, password };
}

function validateLogin(body) {
  const errors = {};
  const email =
    typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!email) {
    errors.email = "Email is required.";
  } else if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address.";
  }

  if (!password) {
    errors.password = "Password is required.";
  } else if (Buffer.byteLength(password, "utf8") > MAX_BCRYPT_PASSWORD_BYTES) {
    errors.password = "Password must be 72 bytes or fewer.";
  }

  return { errors, email, password };
}

export function createAuthRouter(prisma, options = {}) {
  const jwtSecret = options.jwtSecret ?? process.env.JWT_SECRET;
  const jwtExpiresIn = options.jwtExpiresIn ?? process.env.JWT_EXPIRES_IN ?? "1h";
  const router = express.Router();
  const authenticate = createAuthMiddleware({ jwtSecret });

  router.post("/register", async (req, res) => {
    const { errors, name, email, password } = validateRegistration(req.body);

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid registration details.",
        errors,
      });
    }

    try {
      const existingUser = await prisma.user.findUnique({
        where: { email },
        select: { id: true },
      });

      if (existingUser) {
        return sendEmailConflict(res);
      }

      const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);
      const user = await prisma.user.create({
        data: {
          name,
          email,
          password: hashedPassword,
        },
        select: {
          id: true,
          name: true,
          email: true,
          createdAt: true,
        },
      });

      return res.status(201).json({
        success: true,
        message: "User registered successfully.",
        user,
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        return sendEmailConflict(res);
      }

      console.error("User registration failed:", error);
      return res.status(500).json({
        success: false,
        message: "Unable to register user.",
      });
    }
  });

  router.post("/login", async (req, res) => {
    const { errors, email, password } = validateLogin(req.body);

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid login details.",
        errors,
      });
    }

    try {
      const user = await prisma.user.findUnique({
        where: { email },
        select: {
          id: true,
          name: true,
          email: true,
          password: true,
          createdAt: true,
        },
      });

      const passwordMatches = await bcrypt.compare(
        password,
        user?.password ?? DUMMY_PASSWORD_HASH,
      );

      if (!user || !passwordMatches) {
        return res.status(401).json({
          success: false,
          message: "Invalid email or password.",
        });
      }

      if (!jwtSecret) {
        console.error("User login failed: JWT_SECRET is not configured.");
        return res.status(500).json({
          success: false,
          message: "Unable to log in.",
        });
      }

      let token;
      try {
        token = jwt.sign(
          {
            sub: String(user.id),
            email: user.email,
          },
          jwtSecret,
          {
            expiresIn: jwtExpiresIn,
          },
        );
      } catch (error) {
        console.error("JWT generation failed:", error);
        return res.status(500).json({
          success: false,
          message: "Unable to log in.",
        });
      }

      const payload = jwt.decode(token);
      const cookieMaxAge =
        payload?.exp && payload?.iat
          ? (payload.exp - payload.iat) * 1000
          : 60 * 60 * 1000;

      res.cookie("accessToken", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: cookieMaxAge,
        path: "/",
      });

      return res.status(200).json({
        success: true,
        message: "Login successful.",
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          createdAt: user.createdAt,
        },
      });
    } catch (error) {
      console.error("User login failed:", error);
      return res.status(500).json({
        success: false,
        message: "Unable to log in.",
      });
    }
  });

  router.get("/me", authenticate, async (req, res) => {
    const userId = Number(req.user.sub);
    if (
      !Number.isSafeInteger(userId) ||
      userId < 1 ||
      userId > 2_147_483_647
    ) {
      return sendInvalidToken(res);
    }

    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          name: true,
          email: true,
          createdAt: true,
        },
      });

      if (!user) {
        return sendInvalidToken(res);
      }

      return res.status(200).json({
        success: true,
        user,
      });
    } catch (error) {
      console.error("Authenticated user lookup failed:", error);
      return res.status(500).json({
        success: false,
        message: "Unable to retrieve user.",
      });
    }
  });

  return router;
}

export default createAuthRouter
