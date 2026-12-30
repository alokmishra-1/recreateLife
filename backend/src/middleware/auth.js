import jwt from "jsonwebtoken";

function getTokenFromRequest(req) {
  const authorization = req.get("authorization");

  if (authorization !== undefined) {
    return authorization.match(/^Bearer\s+(\S+)$/i)?.[1] ?? null;
  }

  const cookieHeader = req.get("cookie");
  if (!cookieHeader) {
    return null;
  }

  for (const cookie of cookieHeader.split(";")) {
    const separatorIndex = cookie.indexOf("=");
    if (separatorIndex < 0) {
      continue;
    }

    if (cookie.slice(0, separatorIndex).trim() === "accessToken") {
      return cookie.slice(separatorIndex + 1).trim() || null;
    }
  }

  return null;
}

function sendUnauthorized(res, message) {
  return res.status(401).json({
    success: false,
    message,
  });
}

export function createAuthMiddleware(options = {}) {
  const jwtSecret = options.jwtSecret ?? process.env.JWT_SECRET;

  return function authenticate(req, res, next) {
    if (!jwtSecret) {
      console.error("Authentication failed: JWT_SECRET is not configured.");
      return res.status(500).json({
        success: false,
        message: "Authentication is not configured.",
      });
    }

    const token = getTokenFromRequest(req);
    if (!token) {
      return sendUnauthorized(res, "Authentication required.");
    }

    let payload;
    try {
      payload = jwt.verify(token, jwtSecret, { algorithms: ["HS256"] });
    } catch {
      return sendUnauthorized(res, "Invalid or expired token.");
    }

    if (typeof payload === "string" || typeof payload.sub !== "string" || !payload.sub) {
      return sendUnauthorized(res, "Invalid or expired token.");
    }

    req.user = payload;
    return next();
  };
}

export default createAuthMiddleware;
