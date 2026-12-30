import assert from "node:assert/strict";
import { test } from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import { createAuthMiddleware } from "./auth.js";

const JWT_SECRET = "middleware-test-secret";

async function withProtectedEndpoint(authOptions, run) {
  const app = express();
  app.get("/protected", createAuthMiddleware(authOptions), (req, res) => {
    res.json({ user: req.user });
  });

  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));

  try {
    const address = server.address();
    await run(`http://127.0.0.1:${address.port}/protected`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

function createToken(secret = JWT_SECRET, options = {}) {
  return jwt.sign({ sub: "42", email: "ada@example.com" }, secret, options);
}

test("authentication accepts a valid bearer token and attaches verified claims", async () => {
  await withProtectedEndpoint({ jwtSecret: JWT_SECRET }, async (url) => {
    const token = createToken();
    const response = await fetch(url, {
      headers: { authorization: `Bearer ${token}` },
    });

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      user: {
        sub: "42",
        email: "ada@example.com",
        iat: jwt.decode(token).iat,
      },
    });
  });
});

test("authentication accepts the login cookie and rejects invalid credentials", async () => {
  await withProtectedEndpoint({ jwtSecret: JWT_SECRET }, async (url) => {
    const cookieResponse = await fetch(url, {
      headers: { cookie: `accessToken=${createToken()}` },
    });
    assert.equal(cookieResponse.status, 200);

    const invalidResponse = await fetch(url, {
      headers: {
        authorization: `Bearer ${createToken("wrong-secret")}`,
        cookie: `accessToken=${createToken()}`,
      },
    });
    assert.equal(invalidResponse.status, 401);
    assert.deepEqual(await invalidResponse.json(), {
      success: false,
      message: "Invalid or expired token.",
    });

    const expiredResponse = await fetch(url, {
      headers: {
        authorization: `Bearer ${createToken(JWT_SECRET, { expiresIn: -1 })}`,
      },
    });
    assert.equal(expiredResponse.status, 401);
  });
});

test("authentication rejects missing tokens and reports missing server configuration", async () => {
  await withProtectedEndpoint({ jwtSecret: JWT_SECRET }, async (url) => {
    const response = await fetch(url);
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), {
      success: false,
      message: "Authentication required.",
    });
  });

  await withProtectedEndpoint({ jwtSecret: "" }, async (url) => {
    const response = await fetch(url, {
      headers: { authorization: `Bearer ${createToken()}` },
    });
    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), {
      success: false,
      message: "Authentication is not configured.",
    });
  });
});
