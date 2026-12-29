import crypto from "crypto";
import express from "express";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/user.model.js";
import Interview from "../models/interview.model.js";
import RevokedToken from "../models/revokedToken.model.js";
import { getDbStatus } from "../config/connectDb.js";

const router = express.Router();

const JWT_ISSUER = "mockinterviewhub";
const JWT_AUDIENCE = "mockinterviewhub-web";
const ACCESS_TTL_SECONDS = 60 * 60; // 1h
const REFRESH_TTL_SECONDS = 60 * 60 * 24 * 7; // 7d
const SESSION_COOKIE = "mih_session";
const INTERVIEW_COST = 50;

const CREDIT_PACKAGES = new Map([
  ["free", { credits: 100, label: "Starter" }],
  ["basic", { credits: 300, label: "Candidate Pro" }],
  ["pro", { credits: 1000, label: "Campus Pack" }],
]);

// Fast in-memory fallback stores used whenever MongoDB is disconnected/unavailable
const memUsersById = new Map();
const memUserIdByEmail = new Map();
const memInterviewsById = new Map();
const revokedCache = new Map();
const rateBuckets = new Map();

function isDbReady() {
  return mongoose.connection.readyState === 1;
}

function getJwtSecret() {
  const envSecret = process.env.JWT_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) return envSecret;
  if (!globalThis.__mihFallbackSecret) {
    globalThis.__mihFallbackSecret = crypto.randomBytes(32).toString("hex");
  }
  return globalThis.__mihFallbackSecret;
}

function hashPassword(password, salt) {
  const effectiveSalt = salt || crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, effectiveSalt, 64).toString("hex");
  return { hash, salt: effectiveSalt };
}

function verifyPassword(password, expectedHash, salt) {
  if (!expectedHash || !salt) return false;
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(expectedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 254;
}

function checkRateLimit(key, max = 30, windowMs = 15 * 60 * 1000) {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= max) return false;
  entry.count += 1;
  return true;
}

function toSafeUser(user) {
  const roleKey = user.role === "evaluator" ? "evaluator" : "candidate";
  return {
    _id: String(user._id || user.id),
    name: user.name,
    email: user.email,
    role: roleKey === "evaluator" ? "Faculty Evaluator" : "Candidate",
    roleKey,
    credits: typeof user.credits === "number" ? user.credits : 200,
    createdAt: user.createdAt ? new Date(user.createdAt).toISOString() : new Date().toISOString(),
  };
}

function toSafeSession(session) {
  return {
    _id: String(session._id),
    userId: String(session.userId),
    role: session.role,
    experience: session.experience,
    mode: session.mode,
    interviewer:
      session.interviewer ||
      (session.mode === "HR"
        ? "Sarah Lin (Head of Talent & HR)"
        : "Alex Carter (Senior Engineering Director)"),
    questions: (session.questions || []).map((q) => ({
      question: q.question,
      difficulty: q.difficulty,
      timeLimit: q.timeLimit,
      answer: q.answer,
      feedback: q.feedback,
      score: q.score,
      confidence: q.confidence,
      communication: q.communication,
      correctness: q.correctness,
    })),
    finalScore: session.finalScore || undefined,
    confidence: session.confidence || undefined,
    communication: session.communication || undefined,
    correctness: session.correctness || undefined,
    status: session.status === "completed" ? "completed" : "pending",
    createdAt: session.createdAt ? new Date(session.createdAt).toISOString() : new Date().toISOString(),
  };
}

function issueAccessJwt(user) {
  const secret = getJwtSecret();
  const payload = {
    sub: String(user._id || user.id),
    jti: crypto.randomUUID(),
    email: user.email,
    name: user.name,
    role: user.role === "evaluator" ? "evaluator" : "candidate",
    typ: "access",
  };
  const token = jwt.sign(payload, secret, {
    algorithm: "HS256",
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
    expiresIn: ACCESS_TTL_SECONDS,
  });
  const claims = jwt.verify(token, secret, {
    algorithms: ["HS256"],
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
  return { token, claims };
}

function issueRefreshToken(user) {
  return jwt.sign(
    {
      sub: String(user._id || user.id),
      jti: crypto.randomUUID(),
      email: user.email,
      name: user.name,
      role: user.role === "evaluator" ? "evaluator" : "candidate",
      typ: "refresh",
    },
    getJwtSecret(),
    {
      algorithm: "HS256",
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      expiresIn: REFRESH_TTL_SECONDS,
    }
  );
}

function isHttps(req) {
  const proto = String(req.headers["x-forwarded-proto"] || "").toLowerCase();
  return req.secure || proto.includes("https") || process.env.NODE_ENV === "production";
}

function setRefreshCookie(req, res, user) {
  const secure = isHttps(req);
  res.cookie(SESSION_COOKIE, issueRefreshToken(user), {
    httpOnly: true,
    secure,
    sameSite: secure ? "none" : "lax",
    path: "/api/auth",
    maxAge: REFRESH_TTL_SECONDS * 1000,
  });
}

function clearRefreshCookie(req, res) {
  const secure = isHttps(req);
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    secure,
    sameSite: secure ? "none" : "lax",
    path: "/api/auth",
  });
}

async function revokeJti(jti, expSeconds) {
  if (!jti) return;
  const exp = typeof expSeconds === "number" ? expSeconds : Math.floor(Date.now() / 1000) + REFRESH_TTL_SECONDS;
  revokedCache.set(jti, exp);
  if (isDbReady()) {
    try {
      await RevokedToken.updateOne(
        { jti },
        { $setOnInsert: { jti, expiresAt: new Date(exp * 1000) } },
        { upsert: true }
      );
    } catch {
      // ignore duplicate
    }
  }
}

async function isRevoked(jti) {
  if (!jti) return true;
  if (revokedCache.has(jti)) return true;
  if (isDbReady()) {
    try {
      const found = await RevokedToken.findOne({ jti }).lean();
      if (found) {
        revokedCache.set(jti, Math.floor(new Date(found.expiresAt).getTime() / 1000));
        return true;
      }
    } catch {
      // ignore
    }
  }
  return false;
}

function extractBearer(req) {
  const header = req.headers.authorization;
  if (!header || typeof header !== "string" || !header.startsWith("Bearer ")) return null;
  const t = header.slice(7).trim();
  return t.length > 0 ? t : null;
}

function verifyTokenSafe(token, expectedType) {
  try {
    const decoded = jwt.verify(token, getJwtSecret(), {
      algorithms: ["HS256"],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });
    if (expectedType && decoded.typ && decoded.typ !== expectedType) return null;
    if (expectedType === "refresh" && decoded.typ !== "refresh") return null;
    return decoded;
  } catch {
    return null;
  }
}

function hasCsrfHeader(req) {
  return req.headers["x-requested-with"] === "MockInterviewHub";
}

// Unified user lookup/create helpers supporting MongoDB OR instant in-memory fallback
async function findUserByEmailUnified(email) {
  if (isDbReady()) {
    return await User.findOne({ email });
  }
  const id = memUserIdByEmail.get(email);
  return id ? memUsersById.get(id) || null : null;
}

async function findUserByIdUnified(id) {
  if (isDbReady() && mongoose.Types.ObjectId.isValid(id)) {
    const found = await User.findById(id);
    if (found) return found;
  }
  return memUsersById.get(String(id)) || null;
}

async function createUserUnified({ name, email, passwordHash, passwordSalt, role, credits }) {
  if (isDbReady()) {
    return await User.create({ name, email, passwordHash, passwordSalt, role, credits });
  }
  const id = `usr-${crypto.randomUUID()}`;
  const user = {
    _id: id,
    id,
    name,
    email,
    passwordHash,
    passwordSalt,
    role,
    credits,
    createdAt: new Date().toISOString(),
  };
  memUsersById.set(id, user);
  memUserIdByEmail.set(email, id);
  return user;
}

async function saveUserCreditsUnified(user, newCredits) {
  user.credits = newCredits;
  if (isDbReady() && typeof user.save === "function") {
    await user.save();
  }
}

async function ensureDemoUser(roleType) {
  const email = roleType === "evaluator" ? "evaluator@demo.local" : "candidate@demo.local";
  let user = await findUserByEmailUnified(email);
  if (!user) {
    const { hash, salt } = hashPassword(crypto.randomBytes(32).toString("hex"));
    user = await createUserUnified({
      name: roleType === "evaluator" ? "Demo Evaluator" : "Alex Sharma",
      email,
      passwordHash: hash,
      passwordSalt: salt,
      role: roleType,
      credits: roleType === "evaluator" ? 750 : 250,
    });
  }
  return user;
}

async function requireJwtAuth(req, res, next) {
  const token = extractBearer(req);
  if (!token) {
    return res.status(401).json({ error: "Authentication required. Missing Bearer token." });
  }
  const decoded = verifyTokenSafe(token, "access");
  if (!decoded || !decoded.jti || (await isRevoked(decoded.jti))) {
    return res.status(401).json({ error: "Invalid, expired, or revoked session token. Please sign in again." });
  }
  try {
    const user = await findUserByIdUnified(decoded.sub);
    if (!user) {
      return res.status(401).json({ error: "Account not found. Please sign in again." });
    }
    req.jwtUser = decoded;
    req.dbUser = user;
    return next();
  } catch {
    return res.status(401).json({ error: "Unable to verify session token." });
  }
}

const ROLE_BANKS = {
  frontend: {
    technical: [
      "Explain how React reconciliation and Fiber scheduling keep interfaces responsive during heavy updates.",
      "Compare CSS Grid and Flexbox, and describe how you diagnose layout thrashing and slow repaints.",
      "How would you implement a virtualized infinite scroll feed maintaining 60fps without memory leaks?",
      "Explain how Cache-Control, ETag, and Service Workers coordinate browser caching strategies.",
      "How do you architect a reusable, accessible component library following WAI-ARIA standards?",
    ],
    hr: [
      "Tell me about a frontend defect that took significant effort to isolate and how you found the root cause.",
      "How do you reconcile strict design specifications with pragmatic engineering timelines?",
      "Describe a time you advocated for accessibility or performance under tight delivery pressure.",
      "How do you handle receiving critical feedback on a pull request you invested heavily in?",
      "How do you decide which new web technologies are worth adopting in production?",
    ],
  },
  backend: {
    technical: [
      "How do database connection pools work, and how do you size max connections under high concurrency?",
      "Explain how message brokers like Kafka or RabbitMQ handle consumer lag and at-least-once delivery.",
      "How do you design authentication with short-lived JWT access tokens, rotation, and token revocation?",
      "Describe the trade-offs between read replicas, partitioning, and sharding for write-heavy systems.",
      "How do you prevent race conditions when concurrent requests update the same account balance?",
    ],
    hr: [
      "Tell me about a production incident you responded to and how you restored stability under pressure.",
      "How do you negotiate addressing technical debt while stakeholders request new features?",
      "How do you document service contracts and failure modes for other engineering teams?",
      "Describe learning an unfamiliar backend stack or datastore to meet an important deadline.",
      "How do you mentor junior engineers on writing testable, secure backend services?",
    ],
  },
  general: {
    technical: [
      "Walk through the lifecycle of an HTTP request from DNS resolution through database query to client render.",
      "How do you balance unit, integration, and end-to-end testing for critical user flows?",
      "Explain your approach to zero-downtime schema migrations in a continuous deployment pipeline.",
      "How do you prevent Cross-Site Scripting (XSS) and Cross-Site Request Forgery (CSRF) in web apps?",
      "Describe a complex engineering problem you solved recently and the trade-offs you evaluated.",
    ],
    hr: [
      "Tell me about a feature you owned end-to-end from scoping through production rollout.",
      "Describe a project whose requirements shifted mid-sprint and how you adapted your plan.",
      "How do you organize your work when unexpected high-priority defects interrupt planned tasks?",
      "Tell me about collaborating with non-technical stakeholders to clarify ambiguous goals.",
      "What engineering skills do you plan to deepen over the next two years?",
    ],
  },
};

function evaluateAnswer(answerText) {
  const cleaned = String(answerText || "").trim();
  const wordCount = cleaned.split(/\s+/).filter(Boolean).length;
  const lower = cleaned.toLowerCase();
  const terms = ["trade-off", "tradeoff", "scale", "index", "cache", "redis", "acid", "transaction", "latency", "security", "jwt", "token", "test", "rollback", "idempoten", "async", "queue", "lock", "metric", "monitor", "aria", "complexity"];
  const matched = terms.filter((t) => lower.includes(t)).length;

  let base = 6;
  if (wordCount < 10) base = 4;
  else if (wordCount < 25) base = 6.5;
  else if (wordCount < 45) base = 7.8;
  else base = 8.4;

  const clamp = (n) => Math.max(1, Math.min(10, Math.round(n * 10) / 10));
  const correctness = clamp(base + Math.min(1.4, matched * 0.35));
  const communication = clamp(base + (wordCount >= 18 ? 0.5 : -0.3));
  const confidence = clamp(base + (wordCount >= 15 ? 0.4 : -0.5));
  const score = Math.round(((correctness + communication + confidence) / 3) * 10) / 10;

  let feedback;
  if (wordCount < 10) {
    feedback = "Your response is brief. Walk through the underlying mechanism, concrete implementation details, and one key trade-off.";
  } else if (matched >= 2 && wordCount >= 30) {
    feedback = "Well-structured response covering core concepts and relevant engineering trade-offs. Consider quantifying impact or edge cases next.";
  } else if (wordCount >= 25) {
    feedback = "Clear explanation with solid structure. Adding specific technical mechanisms, failure handling, or measurable outcomes would raise the score.";
  } else {
    feedback = "Good starting point. Expand with a concrete example from a project you built to demonstrate applied depth.";
  }

  return { feedback, score, confidence, communication, correctness };
}

// Health (reports DB status safely without leaking secrets)
router.get("/health", (_req, res) => {
  const db = getDbStatus();
  res.json({ status: "ok", auth: "jwt-hs256", db: db.state, store: db.connected ? "mongodb" : "memory-fallback" });
});

// Register
router.post("/auth/register", async (req, res) => {
  try {
    if (!checkRateLimit(`reg:${req.ip || "local"}`, 25)) {
      return res.status(429).json({ error: "Too many registration attempts. Please try again later." });
    }
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ error: "Please enter your full name (2–80 characters)." });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: "Please enter a valid email address." });
    }
    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({ error: "Password must be at least 8 characters long." });
    }

    const existing = await findUserByEmailUnified(email);
    if (existing) {
      return res.status(409).json({ error: "An account with this email already exists. Sign in instead." });
    }

    const { hash, salt } = hashPassword(password);
    const user = await createUserUnified({
      name,
      email,
      passwordHash: hash,
      passwordSalt: salt,
      role: "candidate",
      credits: 200,
    });

    const { token, claims } = issueAccessJwt(user);
    setRefreshCookie(req, res, user);
    return res.status(201).json({ token, claims, user: toSafeUser(user) });
  } catch (err) {
    console.error("Register error:", err?.name || "unknown");
    return res.status(500).json({ error: "Registration failed. Please try again." });
  }
});

// Login
router.post("/auth/login", async (req, res) => {
  try {
    if (!checkRateLimit(`login:${req.ip || "local"}`, 30)) {
      return res.status(429).json({ error: "Too many sign-in attempts. Please wait a few minutes." });
    }
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    if (!isValidEmail(email) || password.length === 0) {
      return res.status(400).json({ error: "Please enter both your email address and password." });
    }

    const user = await findUserByEmailUnified(email);
    if (!user) {
      return res.status(401).json({ error: "Invalid email or password. If you haven't created an account yet, switch to Register." });
    }
    if (!user.passwordHash || !user.passwordSalt) {
      return res.status(401).json({ error: "This email was registered without a password. Please use another email or Demo access." });
    }
    if (!verifyPassword(password, user.passwordHash, user.passwordSalt)) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const { token, claims } = issueAccessJwt(user);
    setRefreshCookie(req, res, user);
    return res.json({ token, claims, user: toSafeUser(user) });
  } catch (err) {
    console.error("Login error:", err?.name || "unknown");
    return res.status(500).json({ error: "Sign-in failed. Please try again." });
  }
});

// Demo
router.post("/auth/demo", async (req, res) => {
  try {
    if (!checkRateLimit(`demo:${req.ip || "local"}`, 40)) {
      return res.status(429).json({ error: "Too many requests. Please try again shortly." });
    }
    const roleType = req.body?.role === "evaluator" ? "evaluator" : "candidate";
    const user = await ensureDemoUser(roleType);
    const { token, claims } = issueAccessJwt(user);
    setRefreshCookie(req, res, user);
    return res.json({ token, claims, user: toSafeUser(user) });
  } catch (err) {
    console.error("Demo auth error:", err?.name || "unknown");
    return res.status(500).json({ error: "Could not start demo session." });
  }
});

// Silent session restore
router.get("/auth/session", async (req, res) => {
  const raw = req.cookies?.[SESSION_COOKIE];
  if (!raw) return res.json({ authenticated: false });

  const decoded = verifyTokenSafe(raw, "refresh");
  if (!decoded || !decoded.jti || (await isRevoked(decoded.jti))) {
    clearRefreshCookie(req, res);
    return res.json({ authenticated: false });
  }

  try {
    const user = await findUserByIdUnified(decoded.sub);
    if (!user) {
      clearRefreshCookie(req, res);
      return res.json({ authenticated: false });
    }
    const { token, claims } = issueAccessJwt(user);
    return res.json({ authenticated: true, token, claims, user: toSafeUser(user) });
  } catch {
    return res.json({ authenticated: false });
  }
});

// Current user
router.get("/auth/me", requireJwtAuth, (req, res) => {
  res.json({ user: toSafeUser(req.dbUser), claims: req.jwtUser });
});

// Refresh & rotate
router.post("/auth/refresh", async (req, res) => {
  try {
    let user = null;
    const bearer = extractBearer(req);
    if (bearer) {
      const decoded = verifyTokenSafe(bearer, "access");
      if (decoded && decoded.jti && !(await isRevoked(decoded.jti))) {
        user = await findUserByIdUnified(decoded.sub);
        await revokeJti(decoded.jti, decoded.exp);
      }
    }

    if (!user && hasCsrfHeader(req)) {
      const raw = req.cookies?.[SESSION_COOKIE];
      if (raw) {
        const decoded = verifyTokenSafe(raw, "refresh");
        if (decoded && decoded.jti && !(await isRevoked(decoded.jti))) {
          user = await findUserByIdUnified(decoded.sub);
          await revokeJti(decoded.jti, decoded.exp);
        }
      }
    }

    if (!user) {
      clearRefreshCookie(req, res);
      return res.status(401).json({ error: "Invalid or expired session token. Please sign in again." });
    }

    const { token, claims } = issueAccessJwt(user);
    setRefreshCookie(req, res, user);
    return res.json({ token, claims, user: toSafeUser(user) });
  } catch {
    return res.status(500).json({ error: "Could not rotate session token." });
  }
});

// Logout & revoke
router.post("/auth/logout", async (req, res) => {
  const bearer = extractBearer(req);
  if (bearer) {
    const decoded = verifyTokenSafe(bearer);
    if (decoded?.jti) await revokeJti(decoded.jti, decoded.exp);
  }
  if (hasCsrfHeader(req)) {
    const raw = req.cookies?.[SESSION_COOKIE];
    if (raw) {
      const decoded = verifyTokenSafe(raw, "refresh");
      if (decoded?.jti) await revokeJti(decoded.jti, decoded.exp);
    }
  }
  clearRefreshCookie(req, res);
  res.json({ success: true });
});

// Resume analysis
router.post("/resumes/analyze", requireJwtAuth, (req, res) => {
  const fileName = typeof req.body?.fileName === "string" ? req.body.fileName.trim().slice(0, 140) : "Profile.pdf";
  const rawText = typeof req.body?.text === "string" ? req.body.text.slice(0, 15000).toLowerCase() : "";
  const known = [
    ["react", "React.js"],
    ["typescript", "TypeScript"],
    ["javascript", "JavaScript (ES6+)"],
    ["node", "Node.js"],
    ["express", "Express.js"],
    ["postgres", "PostgreSQL"],
    ["mongodb", "MongoDB"],
    ["redis", "Redis"],
    ["docker", "Docker"],
    ["python", "Python"],
    ["tailwind", "Tailwind CSS"],
    ["jwt", "JWT Authentication"],
    ["graphql", "GraphQL"],
    ["git", "Git & CI/CD"],
  ];
  const matched = known.filter(([k]) => rawText.includes(k)).map(([, label]) => label);
  const skills = matched.length >= 3 ? matched : ["JavaScript (ES6+)", "TypeScript", "React.js", "Node.js & Express", "MongoDB", "REST APIs", "JWT Authentication", "Git & CI/CD"];
  const projects = [
    "MockInterviewHub — Full-stack interview workspace with JWT auth and Web Speech API",
    "Distributed API gateway with rate limiting, structured logging, and Redis caching",
    "Collaborative project board with optimistic UI updates and role-based permissions",
  ];
  res.json({ skills, projects, summary: `Parsed from ${fileName}: ${skills.length} core competencies identified.` });
});

// Credits topup
router.post("/credits/topup", requireJwtAuth, async (req, res) => {
  try {
    const planId = typeof req.body?.planId === "string" ? req.body.planId : "";
    const pkg = CREDIT_PACKAGES.get(planId);
    if (!pkg) return res.status(400).json({ error: "Invalid credit package selected." });
    const updated = Math.min(50000, (req.dbUser.credits || 0) + pkg.credits);
    await saveUserCreditsUnified(req.dbUser, updated);
    return res.json({ user: toSafeUser(req.dbUser), added: pkg.credits, package: pkg.label });
  } catch {
    return res.status(500).json({ error: "Could not add credits." });
  }
});

// Interviews
router.get("/interviews", requireJwtAuth, async (req, res) => {
  try {
    const uid = String(req.dbUser._id || req.dbUser.id);
    if (isDbReady() && mongoose.Types.ObjectId.isValid(uid)) {
      const list = await Interview.find({ userId: req.dbUser._id }).sort({ createdAt: -1 }).lean();
      return res.json({ interviews: list.map(toSafeSession) });
    }
    const list = Array.from(memInterviewsById.values())
      .filter((s) => String(s.userId) === uid)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return res.json({ interviews: list.map(toSafeSession) });
  } catch {
    return res.status(500).json({ error: "Could not load interview history." });
  }
});

router.post("/interviews", requireJwtAuth, async (req, res) => {
  try {
    if ((req.dbUser.credits || 0) < INTERVIEW_COST) {
      return res.status(402).json({ error: `Insufficient credits. Starting a session requires ${INTERVIEW_COST} credits.` });
    }
    const role = typeof req.body?.role === "string" ? req.body.role.trim().slice(0, 100) : "";
    const experience = typeof req.body?.experience === "string" ? req.body.experience.trim().slice(0, 80) : "2-3 years (Mid-Level Developer)";
    const rawMode = req.body?.mode;
    const mode = rawMode === "HR" ? "HR" : rawMode === "System Design" ? "System Design" : "Technical";
    const interviewer =
      typeof req.body?.interviewer === "string" && req.body.interviewer.trim().length > 0
        ? req.body.interviewer.trim().slice(0, 120)
        : mode === "HR"
          ? "Sarah Lin (Head of Talent & HR)"
          : "Alex Carter (Senior Engineering Director)";

    if (role.length < 2) {
      return res.status(400).json({ error: "Please specify a target role." });
    }

    const r = role.toLowerCase();
    const category = r.includes("front") || r.includes("react") || r.includes("ui")
      ? "frontend"
      : r.includes("back") || r.includes("node") || r.includes("python") || r.includes("api")
        ? "backend"
        : "general";
    const bank = ROLE_BANKS[category];
    const prompts = mode === "HR" ? bank.hr : bank.technical;
    const diffs = ["easy", "easy", "medium", "medium", "hard"];
    const limits = [60, 60, 90, 90, 120];
    const questions = prompts.slice(0, 5).map((q, idx) => ({
      question: q,
      difficulty: diffs[idx],
      timeLimit: limits[idx],
    }));

    const uid = String(req.dbUser._id || req.dbUser.id);
    await saveUserCreditsUnified(req.dbUser, req.dbUser.credits - INTERVIEW_COST);

    if (isDbReady() && mongoose.Types.ObjectId.isValid(uid)) {
      const created = await Interview.create({
        userId: req.dbUser._id,
        role,
        experience,
        mode,
        interviewer,
        questions,
        status: "pending",
      });
      return res.status(201).json({ session: toSafeSession(created), user: toSafeUser(req.dbUser) });
    }

    const id = `sess-${crypto.randomUUID().slice(0, 12)}`;
    const session = {
      _id: id,
      userId: uid,
      role,
      experience,
      mode,
      interviewer,
      questions,
      status: "pending",
      createdAt: new Date().toISOString(),
    };
    memInterviewsById.set(id, session);
    return res.status(201).json({ session: toSafeSession(session), user: toSafeUser(req.dbUser) });
  } catch {
    return res.status(500).json({ error: "Could not create interview session." });
  }
});

async function loadOwnedSession(sessionId, userId) {
  if (isDbReady() && mongoose.Types.ObjectId.isValid(sessionId)) {
    const s = await Interview.findById(sessionId);
    if (s && String(s.userId) === String(userId)) return { session: s, mongo: true };
  }
  const m = memInterviewsById.get(sessionId);
  if (m && String(m.userId) === String(userId)) return { session: m, mongo: false };
  return null;
}

router.get("/interviews/:id", requireJwtAuth, async (req, res) => {
  try {
    const uid = String(req.dbUser._id || req.dbUser.id);
    const hit = await loadOwnedSession(req.params.id, uid);
    if (!hit) return res.status(404).json({ error: "Interview session not found." });
    return res.json({ session: toSafeSession(hit.session) });
  } catch {
    return res.status(500).json({ error: "Could not load session." });
  }
});

router.post("/interviews/:id/answers", requireJwtAuth, async (req, res) => {
  try {
    const uid = String(req.dbUser._id || req.dbUser.id);
    const hit = await loadOwnedSession(req.params.id, uid);
    if (!hit) return res.status(404).json({ error: "Interview session not found." });
    const idx = Number(req.body?.questionIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= hit.session.questions.length) {
      return res.status(400).json({ error: "Invalid question index." });
    }
    const answer = typeof req.body?.answer === "string" ? req.body.answer.slice(0, 6000) : "";
    const result = evaluateAnswer(answer);
    const target = hit.session.questions[idx];
    target.answer = answer;
    target.score = result.score;
    target.confidence = result.confidence;
    target.communication = result.communication;
    target.correctness = result.correctness;
    target.feedback = result.feedback;
    if (hit.mongo) await hit.session.save();
    return res.json(result);
  } catch {
    return res.status(500).json({ error: "Could not submit answer." });
  }
});

router.post("/interviews/:id/finish", requireJwtAuth, async (req, res) => {
  try {
    const uid = String(req.dbUser._id || req.dbUser.id);
    const hit = await loadOwnedSession(req.params.id, uid);
    if (!hit) return res.status(404).json({ error: "Interview session not found." });
    const count = hit.session.questions.length || 1;
    let totalScore = 0, totalConf = 0, totalComm = 0, totalCorr = 0;
    for (const q of hit.session.questions) {
      const s = q.score || 6;
      totalScore += s;
      totalConf += q.confidence || s;
      totalComm += q.communication || s;
      totalCorr += q.correctness || s;
    }
    hit.session.finalScore = Number((totalScore / count).toFixed(1));
    hit.session.confidence = Number((totalConf / count).toFixed(1));
    hit.session.communication = Number((totalComm / count).toFixed(1));
    hit.session.correctness = Number((totalCorr / count).toFixed(1));
    hit.session.status = "completed";
    if (hit.mongo) await hit.session.save();
    return res.json({ session: toSafeSession(hit.session) });
  } catch {
    return res.status(500).json({ error: "Could not finalize interview." });
  }
});

export default router;
