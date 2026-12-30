import assert from "node:assert/strict";
import { test } from "node:test";
import bcrypt from "bcrypt";
import express from "express";
import jwt from "jsonwebtoken";
import { createAuthRouter } from "./auth.js";

function postRegistration(url, body) {
  return fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function postLogin(url, body) {
  return fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function withRegistrationEndpoint(prisma, run) {
  const app = express();
  app.use(express.json());
  app.use("/api/auth", createAuthRouter(prisma));

  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));

  try {
    const address = server.address();
    await run(`http://127.0.0.1:${address.port}/api/auth/register`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

async function withAuthEndpoint(prisma, run, authOptions) {
  const app = express();
  app.use(express.json());
  app.use("/api/auth", createAuthRouter(prisma, authOptions));

  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));

  try {
    const address = server.address();
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

test("registration rejects missing and invalid fields before database access", async () => {
  let databaseCalled = false;
  const prisma = {
    user: {
      findUnique: async () => {
        databaseCalled = true;
        return null;
      },
    },
  };

  await withRegistrationEndpoint(prisma, async (url) => {
    const response = await postRegistration(url, {
      name: " ",
      email: "not-an-email",
      password: "short",
    });
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.deepEqual(Object.keys(body.errors).sort(), ["email", "name", "password"]);
  });

  assert.equal(databaseCalled, false);
});

test("registration stores a bcrypt hash and returns only public user fields", async () => {
  let createdData;
  const createdAt = new Date().toISOString();
  const prisma = {
    user: {
      findUnique: async () => null,
      create: async ({ data }) => {
        createdData = data;
        return {
          id: 1,
          name: data.name,
          email: data.email,
          createdAt,
        };
      },
    },
  };

  await withRegistrationEndpoint(prisma, async (url) => {
    const response = await postRegistration(url, {
      name: " Ada Lovelace ",
      email: " ADA@Example.com ",
      password: "correct horse battery staple",
    });
    const body = await response.json();

    assert.equal(response.status, 201);
    assert.deepEqual(body.user, {
      id: 1,
      name: "Ada Lovelace",
      email: "ada@example.com",
      createdAt,
    });
    assert.equal("password" in body.user, false);
  });

  assert.notEqual(createdData.password, "correct horse battery staple");
  assert.equal(await bcrypt.compare("correct horse battery staple", createdData.password), true);
});

test("registration returns conflict when the email is already registered", async () => {
  let createCalled = false;
  const prisma = {
    user: {
      findUnique: async () => ({ id: 1 }),
      create: async () => {
        createCalled = true;
        throw new Error("Create must not run for an existing email.");
      },
    },
  };

  await withRegistrationEndpoint(prisma, async (url) => {
    const response = await postRegistration(url, {
      name: "Ada Lovelace",
      email: "ada@example.com",
      password: "correct horse battery staple",
    });

    assert.equal(response.status, 409);
  });

  assert.equal(createCalled, false);
});

test("registration handles concurrent duplicate email submissions", async () => {
  const prisma = {
    user: {
      findUnique: async () => null,
      create: async () => {
        const error = new Error("Unique constraint failed.");
        error.code = "P2002";
        throw error;
      },
    },
  };

  await withRegistrationEndpoint(prisma, async (url) => {
    const response = await postRegistration(url, {
      name: "Ada Lovelace",
      email: "ada@example.com",
      password: "correct horse battery staple",
    });

    assert.equal(response.status, 409);
  });
});

test("login rejects missing and invalid fields before database access", async () => {
  let databaseCalled = false;
  const prisma = {
    user: {
      findUnique: async () => {
        databaseCalled = true;
        return null;
      },
    },
  };
  const app = express();
  app.use(express.json());
  app.use("/api/auth", createAuthRouter(prisma));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));

  try {
    const address = server.address();
    const response = await postLogin(
      `http://127.0.0.1:${address.port}/api/auth/login`,
      { email: "not-an-email", password: "" },
    );
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.deepEqual(Object.keys(body.errors).sort(), ["email", "password"]);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }

  assert.equal(databaseCalled, false);
});

test("login finds a normalized email, compares the password, and returns an expiring JWT", async () => {
  let lookupArgs;
  const passwordHash = await bcrypt.hash("correct horse battery staple", 12);
  const createdAt = new Date().toISOString();
  const prisma = {
    user: {
      findUnique: async (args) => {
        lookupArgs = args;
        return {
          id: 1,
          name: "Ada Lovelace",
          email: "ada@example.com",
          password: passwordHash,
          createdAt,
        };
      },
    },
  };
  await withAuthEndpoint(prisma, async (baseUrl) => {
    const response = await postLogin(
      `${baseUrl}/api/auth/login`,
      { email: " ADA@Example.com ", password: "correct horse battery staple" },
    );
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(lookupArgs, {
      where: { email: "ada@example.com" },
      select: {
        id: true,
        name: true,
        email: true,
        password: true,
        createdAt: true,
      },
    });
    assert.equal(body.success, true);
    assert.equal("password" in body.user, false);
    assert.equal(typeof body.token, "string");

    const payload = jwt.verify(body.token, "test-login-secret");
    assert.equal(payload.sub, "1");
    assert.equal(payload.email, "ada@example.com");
    assert.equal(payload.exp - payload.iat, 15 * 60);

    const cookies = response.headers.get("set-cookie");
    assert.match(cookies, /^accessToken=[^;]+;/);
    assert.match(cookies, /HttpOnly/);
    assert.match(cookies, /SameSite=Lax/);
    assert.match(cookies, /Max-Age=900/);
    assert.doesNotMatch(cookies, /; Secure(?:=|;|$)/);
  }, {
    jwtSecret: "test-login-secret",
    jwtExpiresIn: "15m",
  });
});

test("login returns the same unauthorized response for unknown email or wrong password", async () => {
  const passwordHash = await bcrypt.hash("correct password", 12);
  const cases = [
    {
      prismaUser: null,
      password: "any password",
    },
    {
      prismaUser: {
        id: 1,
        name: "Ada Lovelace",
        email: "ada@example.com",
        password: passwordHash,
        createdAt: new Date().toISOString(),
      },
      password: "wrong password",
    },
  ];

  for (const testCase of cases) {
    const prisma = {
      user: {
        findUnique: async () => testCase.prismaUser,
      },
    };
    const app = express();
    app.use(express.json());
    app.use("/api/auth", createAuthRouter(prisma));
    const server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));

    try {
      const address = server.address();
      const response = await postLogin(
        `http://127.0.0.1:${address.port}/api/auth/login`,
        { email: "ada@example.com", password: testCase.password },
      );
      const body = await response.json();

      assert.equal(response.status, 401);
      assert.deepEqual(body, {
        success: false,
        message: "Invalid email or password.",
      });
    } finally {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  }
});

test("login rejects passwords longer than bcrypt's 72-byte limit", async () => {
  let databaseCalled = false;
  const prisma = {
    user: {
      findUnique: async () => {
        databaseCalled = true;
        return null;
      },
    },
  };

  await withAuthEndpoint(prisma, async (baseUrl) => {
    const response = await postLogin(
      `${baseUrl}/api/auth/login`,
      { email: "ada@example.com", password: "x".repeat(73) },
    );
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(body.errors.password, "Password must be 72 bytes or fewer.");
  });

  assert.equal(databaseCalled, false);
});

test("login fails safely when JWT configuration is missing", async () => {
  const passwordHash = await bcrypt.hash("correct horse battery staple", 12);
  const prisma = {
    user: {
      findUnique: async () => ({
        id: 1,
        name: "Ada Lovelace",
        email: "ada@example.com",
        password: passwordHash,
        createdAt: new Date().toISOString(),
      }),
    },
  };

  await withAuthEndpoint(prisma, async (baseUrl) => {
    const response = await postLogin(
      `${baseUrl}/api/auth/login`,
      { email: "ada@example.com", password: "correct horse battery staple" },
    );
    const body = await response.json();

    assert.equal(response.status, 500);
    assert.deepEqual(body, {
      success: false,
      message: "Unable to log in.",
    });
  }, { jwtSecret: "" });
});

test("GET /me returns only selected authenticated user fields", async () => {
  const createdAt = new Date().toISOString();
  let lookupArgs;
  const prisma = {
    user: {
      findUnique: async (args) => {
        lookupArgs = args;
        return {
          id: 1,
          name: "Ada Lovelace",
          email: "ada@example.com",
          createdAt,
        };
      },
    },
  };
  const token = jwt.sign(
    { sub: "1", email: "ada@example.com" },
    "test-me-secret",
    { expiresIn: "15m" },
  );

  await withAuthEndpoint(prisma, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { authorization: `Bearer ${token}` },
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(body, {
      success: true,
      user: {
        id: 1,
        name: "Ada Lovelace",
        email: "ada@example.com",
        createdAt,
      },
    });
    assert.deepEqual(lookupArgs, {
      where: { id: 1 },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
      },
    });
  }, { jwtSecret: "test-me-secret" });
});

test("GET /me rejects a valid token when its user no longer exists", async () => {
  const prisma = {
    user: {
      findUnique: async () => null,
    },
  };
  const token = jwt.sign({ sub: "1" }, "test-me-secret");

  await withAuthEndpoint(prisma, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { authorization: `Bearer ${token}` },
    });

    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), {
      success: false,
      message: "Invalid or expired token.",
    });
  }, { jwtSecret: "test-me-secret" });
});

test("GET /me rejects missing, invalid, and expired tokens before database access", async () => {
  let databaseCalled = false;
  const prisma = {
    user: {
      findUnique: async () => {
        databaseCalled = true;
        return null;
      },
    },
  };
  const secret = "test-me-secret";
  const expiredToken = jwt.sign({ sub: "1" }, secret, { expiresIn: -1 });

  await withAuthEndpoint(prisma, async (baseUrl) => {
    const requests = [
      { headers: {}, message: "Authentication required." },
      {
        headers: { authorization: "Bearer invalid-token" },
        message: "Invalid or expired token.",
      },
      {
        headers: { authorization: `Bearer ${expiredToken}` },
        message: "Invalid or expired token.",
      },
    ];

    for (const request of requests) {
      const response = await fetch(`${baseUrl}/api/auth/me`, {
        headers: request.headers,
      });

      assert.equal(response.status, 401);
      assert.deepEqual(await response.json(), {
        success: false,
        message: request.message,
      });
    }
  }, { jwtSecret: secret });

  assert.equal(databaseCalled, false);
});


