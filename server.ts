import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { createServer as createViteServer } from "vite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(__dirname, ".data");
const DB_FILE = path.join(DATA_DIR, "db.json");
const KEY_FILE = path.join(DATA_DIR, "jwt.key");

const JWT_ISSUER = "mockinterviewhub";
const JWT_AUDIENCE = "mockinterviewhub-web";
const JWT_TTL_SECONDS = 60 * 60; // 1 hour short-lived access token
const REFRESH_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 day HttpOnly refresh session cookie
const SESSION_COOKIE_NAME = "mih_session";

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function loadJwtSecret(): string {
  const fromEnv = process.env.JWT_SECRET?.trim();
  if (fromEnv && fromEnv.length >= 16) return fromEnv;

  try {
    ensureDataDir();
    if (fs.existsSync(KEY_FILE)) {
      const existing = fs.readFileSync(KEY_FILE, "utf8").trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(32).toString("hex");
    fs.writeFileSync(KEY_FILE, generated, { mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString("hex");
  }
}

const JWT_SECRET = loadJwtSecret();

type UserRole = "candidate" | "evaluator";

interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  role: UserRole;
  credits: number;
  createdAt: string;
}

interface SafeUser {
  _id: string;
  name: string;
  email: string;
  role: string;
  roleKey: UserRole;
  credits: number;
  createdAt: string;
}

interface JwtPayloadClaims {
  sub: string;
  jti: string;
  email: string;
  name: string;
  role: UserRole;
  typ?: "access" | "refresh";
  iss: string;
  aud: string;
  iat: number;
  exp: number;
}

interface QuestionData {
  question: string;
  difficulty: "easy" | "medium" | "hard";
  timeLimit: number;
  answer?: string;
  score?: number;
  feedback?: string;
  confidence?: number;
  communication?: number;
  correctness?: number;
}

interface InterviewSession {
  _id: string;
  userId: string;
  role: string;
  experience: string;
  mode: "Technical" | "HR" | "System Design";
  interviewer: string;
  questions: QuestionData[];
  finalScore?: number;
  confidence?: number;
  communication?: number;
  correctness?: number;
  status: "pending" | "completed";
  createdAt: string;
}

interface AuthenticatedRequest extends Request {
  user?: JwtPayloadClaims;
}

// Disk-backed data stores (using Map to avoid prototype lookup issues)
const usersById = new Map<string, StoredUser>();
const userIdByEmail = new Map<string, string>();
const interviewsById = new Map<string, InterviewSession>();
const revokedTokens = new Map<string, number>(); // jti -> exp epoch seconds
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function loadPersistedStore(): void {
  try {
    ensureDataDir();
    if (!fs.existsSync(DB_FILE)) return;
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(raw) as {
      users?: StoredUser[];
      interviews?: InterviewSession[];
      revoked?: Array<[string, number]>;
    };
    if (Array.isArray(parsed.users)) {
      for (const u of parsed.users) {
        if (u && typeof u.id === "string" && typeof u.email === "string") {
          usersById.set(u.id, u);
          if (!u.id.startsWith("demo-")) {
            userIdByEmail.set(u.email.toLowerCase(), u.id);
          }
        }
      }
    }
    if (Array.isArray(parsed.interviews)) {
      for (const s of parsed.interviews) {
        if (s && typeof s._id === "string" && typeof s.userId === "string") {
          interviewsById.set(s._id, s);
        }
      }
    }
    const nowSec = Math.floor(Date.now() / 1000);
    if (Array.isArray(parsed.revoked)) {
      for (const entry of parsed.revoked) {
        if (Array.isArray(entry) && typeof entry[0] === "string" && typeof entry[1] === "number" && entry[1] > nowSec) {
          revokedTokens.set(entry[0], entry[1]);
        }
      }
    }
  } catch (err) {
    console.warn("Could not load persisted auth store:", err);
  }
}

function savePersistedStore(): void {
  try {
    ensureDataDir();
    const nowSec = Math.floor(Date.now() / 1000);
    for (const [jti, exp] of revokedTokens.entries()) {
      if (exp <= nowSec) revokedTokens.delete(jti);
    }
    const payload = JSON.stringify({
      users: Array.from(usersById.values()),
      interviews: Array.from(interviewsById.values()),
      revoked: Array.from(revokedTokens.entries()),
    });
    const tmpFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmpFile, payload, { mode: 0o600 });
    fs.renameSync(tmpFile, DB_FILE);
  } catch (err) {
    console.warn("Could not persist auth store:", err);
  }
}

loadPersistedStore();

const CREDIT_PACKAGES = new Map<string, { credits: number; label: string }>([
  ["free", { credits: 100, label: "Starter" }],
  ["basic", { credits: 300, label: "Candidate Pro" }],
  ["pro", { credits: 1000, label: "Campus Pack" }],
]);

const INTERVIEW_COST = 50;

function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const effectiveSalt = salt || crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, effectiveSalt, 64).toString("hex");
  return { hash: derived, salt: effectiveSalt };
}

function verifyPassword(password: string, expectedHash: string, salt: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(expectedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function toSafeUser(user: StoredUser): SafeUser {
  return {
    _id: user.id,
    name: user.name,
    email: user.email,
    role: user.role === "evaluator" ? "Faculty Evaluator" : "Candidate",
    roleKey: user.role,
    credits: user.credits,
    createdAt: user.createdAt,
  };
}

function pruneRevokedTokens(): void {
  const nowSec = Math.floor(Date.now() / 1000);
  for (const [jti, exp] of revokedTokens.entries()) {
    if (exp <= nowSec) revokedTokens.delete(jti);
  }
}

function issueJwt(user: StoredUser): { token: string; claims: JwtPayloadClaims } {
  const jti = crypto.randomUUID();
  const payload = {
    sub: user.id,
    jti,
    email: user.email,
    name: user.name,
    role: user.role,
    typ: "access" as const,
  };
  const token = jwt.sign(payload, JWT_SECRET, {
    algorithm: "HS256",
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
    expiresIn: JWT_TTL_SECONDS,
  });
  const decoded = jwt.verify(token, JWT_SECRET, {
    algorithms: ["HS256"],
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  }) as JwtPayloadClaims;

  return { token, claims: decoded };
}

function issueRefreshCookieToken(user: StoredUser): string {
  const payload = {
    sub: user.id,
    jti: crypto.randomUUID(),
    email: user.email,
    name: user.name,
    role: user.role,
    typ: "refresh" as const,
  };
  return jwt.sign(payload, JWT_SECRET, {
    algorithm: "HS256",
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
    expiresIn: REFRESH_TTL_SECONDS,
  });
}

function isHttpsRequest(req: Request): boolean {
  const proto = String(req.headers["x-forwarded-proto"] || "").toLowerCase();
  return req.secure || proto.includes("https");
}

function setSessionCookie(req: Request, res: Response, user: StoredUser): void {
  const refreshToken = issueRefreshCookieToken(user);
  const secure = isHttpsRequest(req);
  res.cookie(SESSION_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    secure,
    sameSite: secure ? "none" : "lax",
    path: "/api/auth",
    maxAge: REFRESH_TTL_SECONDS * 1000,
  });
}

function clearSessionCookie(req: Request, res: Response): void {
  const secure = isHttpsRequest(req);
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure,
    sameSite: secure ? "none" : "lax",
    path: "/api/auth",
  });
}

function readCookieToken(req: Request, name: string): string | null {
  const header = req.headers.cookie;
  if (!header || typeof header !== "string") return null;
  const parts = header.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

function verifyRefreshCookie(req: Request): JwtPayloadClaims | null {
  const token = readCookieToken(req, SESSION_COOKIE_NAME);
  if (!token) return null;
  try {
    pruneRevokedTokens();
    const decoded = jwt.verify(token, JWT_SECRET, {
      algorithms: ["HS256"],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    }) as JwtPayloadClaims;
    if (decoded.typ !== "refresh" || !decoded.jti || revokedTokens.has(decoded.jti)) {
      return null;
    }
    if (!usersById.has(decoded.sub)) return null;
    return decoded;
  } catch {
    return null;
  }
}

function hasValidCsrfHeader(req: Request): boolean {
  return req.headers["x-requested-with"] === "MockInterviewHub";
}

function buildStarterInterviews(userId: string): InterviewSession[] {
  const firstId = `demo-sess-${crypto.randomUUID().slice(0, 8)}`;
  const secondId = `demo-sess-${crypto.randomUUID().slice(0, 8)}`;
  return [
    {
      _id: firstId,
      userId,
      role: "Full Stack Developer",
      experience: "2-3 years (Mid-Level Developer)",
      mode: "Technical",
      interviewer: "Alex Carter (Senior Engineering Director)",
      finalScore: 8.6,
      confidence: 8.8,
      communication: 8.4,
      correctness: 8.7,
      status: "completed",
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      questions: [
        {
          question:
            "Explain the event loop in JavaScript and how asynchronous callbacks are scheduled in the microtask queue.",
          difficulty: "easy",
          timeLimit: 60,
          answer:
            "JavaScript runs on a single thread. The event loop continuously drains the call stack, running microtasks such as Promise handlers before the next macrotask like setTimeout.",
          score: 9,
          confidence: 9,
          communication: 9,
          correctness: 9,
          feedback:
            "Clear explanation of single-threaded execution and microtask queue prioritization.",
        },
        {
          question:
            "What is the difference between SQL and NoSQL databases, and when would you choose PostgreSQL over MongoDB?",
          difficulty: "easy",
          timeLimit: 60,
          answer:
            "SQL databases enforce relational schemas with ACID guarantees, while document databases like MongoDB allow flexible nested records. I pick PostgreSQL for strong transactional integrity and complex joins.",
          score: 8,
          confidence: 8,
          communication: 9,
          correctness: 8,
          feedback:
            "Well-reasoned comparison. Adding indexing and horizontal scaling trade-offs would strengthen it further.",
        },
        {
          question:
            "How do you prevent Cross-Site Scripting (XSS) and Cross-Site Request Forgery (CSRF) in modern web applications?",
          difficulty: "medium",
          timeLimit: 90,
          answer:
            "Use safe framework rendering, strict Content Security Policy headers, and input validation against XSS; enforce origin checks, SameSite cookies, or Bearer tokens for CSRF protection.",
          score: 9,
          confidence: 9,
          communication: 8,
          correctness: 9,
          feedback:
            "Strong security fundamentals covering both XSS mitigation and CSRF defenses.",
        },
        {
          question:
            "How would you optimize a slow database query in production where a join across three tables is causing high latency?",
          difficulty: "medium",
          timeLimit: 90,
          answer:
            "Run EXPLAIN ANALYZE to identify sequential scans, add composite indexes on join and filter columns, select only required fields, and cache hot reads in Redis.",
          score: 9,
          confidence: 9,
          communication: 8,
          correctness: 9,
          feedback:
            "Systematic profiling workflow moving from execution plans to targeted indexing and caching.",
        },
        {
          question:
            "Design an idempotency mechanism for a distributed payment endpoint to guarantee exactly-once processing.",
          difficulty: "hard",
          timeLimit: 120,
          answer:
            "Require a client-generated idempotency key stored atomically with a TTL and lock. Duplicate retries return the persisted transaction result instead of executing a second charge.",
          score: 8,
          confidence: 8,
          communication: 8,
          correctness: 8,
          feedback:
            "Solid pattern using atomic key reservation and stored response replay.",
        },
      ],
    },
    {
      _id: secondId,
      userId,
      role: "Frontend Engineer",
      experience: "2-3 years (Mid-Level Developer)",
      mode: "HR",
      interviewer: "Sarah Lin (Head of Talent & HR)",
      finalScore: 8.2,
      confidence: 8.5,
      communication: 8.3,
      correctness: 8.0,
      status: "completed",
      createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
      questions: [
        {
          question:
            "Tell me about a time you had a technical disagreement with a teammate and how you resolved it.",
          difficulty: "easy",
          timeLimit: 60,
          answer:
            "We disagreed on state management overhead. I built a small benchmark comparing bundle size and maintainability so the team could agree on data instead of preference.",
          score: 9,
          confidence: 9,
          communication: 9,
          correctness: 9,
          feedback:
            "Effective conflict resolution anchored in evidence and team alignment.",
        },
        {
          question:
            "Describe how you prioritize work when facing competing deadlines from design and product teams.",
          difficulty: "easy",
          timeLimit: 60,
          answer:
            "I align with stakeholders on user impact and milestone dependencies, split deliverables into incremental PRs, and raise scope trade-offs early.",
          score: 8,
          confidence: 8,
          communication: 8,
          correctness: 8,
          feedback: "Demonstrates structured prioritization and proactive communication.",
        },
        {
          question:
            "What is your approach to giving and receiving code reviews?",
          difficulty: "medium",
          timeLimit: 90,
          answer:
            "I focus comments on maintainability and correctness rather than personal style, ask clarifying questions, and treat feedback on my own PRs as shared learning.",
          score: 8,
          confidence: 8,
          communication: 8,
          correctness: 8,
          feedback: "Constructive approach aligned with healthy engineering teams.",
        },
        {
          question:
            "Share a situation where a bug reached production and how you handled the response.",
          difficulty: "medium",
          timeLimit: 90,
          answer:
            "I rolled back the faulty release, shipped a targeted fix with regression tests, and led a blameless post-mortem to close the coverage gap.",
          score: 8,
          confidence: 8,
          communication: 8,
          correctness: 8,
          feedback: "Strong incident discipline and preventive follow-through.",
        },
        {
          question:
            "Where do you want to grow technically over the next two years?",
          difficulty: "hard",
          timeLimit: 120,
          answer:
            "I want to deepen web performance engineering, design resilient frontend architectures, and mentor junior engineers through code reviews.",
          score: 8,
          confidence: 8,
          communication: 8,
          correctness: 8,
          feedback: "Clear trajectory combining technical depth with mentorship.",
        },
      ],
    },
  ];
}

function seedStarterSessionsForUser(userId: string): void {
  const existing = Array.from(interviewsById.values()).some((s) => s.userId === userId);
  if (existing) return;
  for (const session of buildStarterInterviews(userId)) {
    interviewsById.set(session._id, session);
  }
}

// Create isolated non-privileged demo sandbox accounts without hardcoded real credentials
function getOrCreateDemoUser(roleType: UserRole): StoredUser {
  const demoId = roleType === "evaluator" ? "demo-evaluator-sandbox" : "demo-candidate-sandbox";
  const existing = usersById.get(demoId);
  if (existing) return existing;

  const randomSecret = crypto.randomBytes(32).toString("hex");
  const { hash, salt } = hashPassword(randomSecret);
  const demoUser: StoredUser = {
    id: demoId,
    name: roleType === "evaluator" ? "Demo Evaluator" : "Alex Sharma",
    email: roleType === "evaluator" ? "evaluator@demo.local" : "candidate@demo.local",
    passwordHash: hash,
    passwordSalt: salt,
    role: roleType,
    credits: roleType === "evaluator" ? 750 : 250,
    createdAt: new Date().toISOString(),
  };
  usersById.set(demoUser.id, demoUser);
  seedStarterSessionsForUser(demoUser.id);
  return demoUser;
}

const ROLE_QUESTION_BANKS: Record<string, { technical: string[]; hr: string[] }> = {
  frontend: {
    technical: [
      "Explain how React reconciliation and Fiber scheduling keep user interfaces responsive during heavy updates.",
      "Compare CSS Grid and Flexbox, and describe how you diagnose layout thrashing and slow repaints.",
      "How would you implement a virtualized infinite scroll feed that maintains 60fps without memory leaks?",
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
      "How do PostgreSQL connection pools work, and how do you size max connections under high concurrency?",
      "Explain how message brokers like Kafka or RabbitMQ handle consumer lag and at-least-once delivery.",
      "How do you design authentication with short-lived JWT access tokens, key rotation, and token revocation?",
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
  fullstack: {
    technical: [
      "Walk through the lifecycle of an HTTP request from DNS resolution through database query to client render.",
      "How do you partition state between server responses, client cache, and ephemeral UI state?",
      "Explain your approach to zero-downtime database migrations in a continuous deployment pipeline.",
      "How do you handle authenticated file uploads securely using short-lived signed URLs?",
      "Design a real-time collaborative editor covering conflict resolution, reconnects, and authorization.",
    ],
    hr: [
      "How do you balance backend correctness with polished interaction design details?",
      "Tell me about a feature you owned end-to-end from scoping through production rollout.",
      "How do you handle competing priorities between shipping speed and long-term maintainability?",
      "Describe identifying a team workflow bottleneck and introducing a practical improvement.",
      "What draws you to working across the full stack rather than specializing in one layer?",
    ],
  },
  general: {
    technical: [
      "What core principles guide your decisions when designing maintainable web applications?",
      "How do you balance unit, integration, and end-to-end testing for critical user flows?",
      "Explain how CI/CD pipelines enforce linting, type safety, security checks, and safe rollbacks.",
      "What signals do you track to monitor reliability and latency in a production service?",
      "Describe a complex engineering problem you solved recently and the trade-offs you evaluated.",
    ],
    hr: [
      "Tell me about your engineering background and the kinds of problems you enjoy solving.",
      "Describe a project whose requirements shifted mid-sprint and how you adapted your plan.",
      "How do you organize your work when unexpected high-priority defects interrupt planned tasks?",
      "Tell me about collaborating with non-technical stakeholders to clarify ambiguous goals.",
      "What engineering skills do you plan to deepen over the next two years?",
    ],
  },
};

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 254;
}

function checkRateLimit(key: string, maxRequests = 25, windowMs = 15 * 60 * 1000): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) return false;
  entry.count += 1;
  return true;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== "string") return null;
  if (!header.startsWith("Bearer ")) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: "Authentication required. Missing Bearer token." });
    return;
  }
  try {
    pruneRevokedTokens();
    const decoded = jwt.verify(token, JWT_SECRET, {
      algorithms: ["HS256"],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    }) as JwtPayloadClaims;

    if (decoded.typ && decoded.typ !== "access") {
      res.status(401).json({ error: "Invalid token type. Please sign in again." });
      return;
    }

    if (!decoded.jti || revokedTokens.has(decoded.jti)) {
      res.status(401).json({ error: "Session token has been revoked. Please sign in again." });
      return;
    }

    const user = usersById.get(decoded.sub);
    if (!user) {
      res.status(401).json({ error: "Account not found for token. Please sign in again." });
      return;
    }

    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired session token. Please sign in again." });
  }
}

function evaluateAnswer(answerText: string): {
  feedback: string;
  score: number;
  confidence: number;
  communication: number;
  correctness: number;
} {
  const cleaned = answerText.trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const lower = cleaned.toLowerCase();

  const signalTerms = [
    "trade-off",
    "tradeoff",
    "scale",
    "index",
    "cache",
    "redis",
    "acid",
    "transaction",
    "latency",
    "security",
    "jwt",
    "token",
    "test",
    "rollback",
    "idempoten",
    "async",
    "queue",
    "lock",
    "stakeholder",
    "metric",
    "monitor",
    "accessibility",
    "aria",
    "complexity",
    "consensus",
    "post-mortem",
  ];
  const matchedSignals = signalTerms.filter((t) => lower.includes(t)).length;

  let base = 6;
  if (wordCount < 10) {
    base = 4;
  } else if (wordCount < 25) {
    base = 6.5;
  } else if (wordCount < 45) {
    base = 7.8;
  } else {
    base = 8.4;
  }

  const bonus = Math.min(1.4, matchedSignals * 0.35);
  const clamp = (n: number) => Math.max(1, Math.min(10, Math.round(n * 10) / 10));

  const correctness = clamp(base + bonus);
  const communication = clamp(base + (wordCount >= 18 ? 0.5 : -0.3));
  const confidence = clamp(base + (wordCount >= 15 ? 0.4 : -0.5));
  const score = Math.round(((correctness + communication + confidence) / 3) * 10) / 10;

  let feedback: string;
  if (wordCount < 10) {
    feedback =
      "Your response is brief. Walk through the underlying mechanism, concrete implementation details, and one key trade-off.";
  } else if (matchedSignals >= 2 && wordCount >= 30) {
    feedback =
      "Well-structured response covering core concepts and relevant engineering trade-offs. Consider quantifying impact or edge cases next.";
  } else if (wordCount >= 25) {
    feedback =
      "Clear explanation with solid structure. Adding specific technical mechanisms, failure handling, or measurable outcomes would raise the score.";
  } else {
    feedback =
      "Good starting point. Expand with a concrete example from a project you built to demonstrate applied depth.";
  }

  return { feedback, score, confidence, communication, correctness };
}

async function startServer() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "256kb" }));

  // Baseline security headers (omit X-Frame-Options to remain compatible with preview iframe)
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });

  // ---- Health Check ----
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", auth: "jwt-hs256" });
  });

  // ---- Public Auth Routes ----
  app.post("/api/auth/register", (req, res) => {
    const clientIp = req.ip || "local";
    if (!checkRateLimit(`reg:${clientIp}`, 20)) {
      res.status(429).json({ error: "Too many registration attempts. Please try again later." });
      return;
    }

    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ error: "Please enter your full name (2–80 characters)." });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: "Please enter a valid email address." });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: "Password must be at least 8 characters long." });
      return;
    }
    if (userIdByEmail.has(email)) {
      res.status(409).json({ error: "An account with this email already exists. Sign in instead." });
      return;
    }

    const { hash, salt } = hashPassword(password);
    const user: StoredUser = {
      id: `usr-${crypto.randomUUID()}`,
      name,
      email,
      passwordHash: hash,
      passwordSalt: salt,
      role: "candidate",
      credits: 200,
      createdAt: new Date().toISOString(),
    };

    usersById.set(user.id, user);
    userIdByEmail.set(email, user.id);
    seedStarterSessionsForUser(user.id);
    savePersistedStore();

    const { token, claims } = issueJwt(user);
    setSessionCookie(req, res, user);
    res.status(201).json({ token, claims, user: toSafeUser(user) });
  });

  app.post("/api/auth/login", (req, res) => {
    const clientIp = req.ip || "local";
    if (!checkRateLimit(`login:${clientIp}`, 25)) {
      res.status(429).json({ error: "Too many sign-in attempts. Please wait a few minutes." });
      return;
    }

    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    if (!isValidEmail(email) || password.length === 0) {
      res.status(400).json({ error: "Please enter both your email address and password." });
      return;
    }

    const userId = userIdByEmail.get(email);
    const user = userId ? usersById.get(userId) : undefined;
    if (!user || !verifyPassword(password, user.passwordHash, user.passwordSalt)) {
      res.status(401).json({ error: "Invalid email or password. If you haven't created an account yet, switch to Register." });
      return;
    }

    const { token, claims } = issueJwt(user);
    setSessionCookie(req, res, user);
    res.json({ token, claims, user: toSafeUser(user) });
  });

  app.post("/api/auth/demo", (req, res) => {
    const clientIp = req.ip || "local";
    if (!checkRateLimit(`demo:${clientIp}`, 40)) {
      res.status(429).json({ error: "Too many requests. Please try again shortly." });
      return;
    }
    const requestedRole = req.body?.role === "evaluator" ? "evaluator" : "candidate";
    const user = getOrCreateDemoUser(requestedRole);
    savePersistedStore();
    const { token, claims } = issueJwt(user);
    setSessionCookie(req, res, user);
    res.json({ token, claims, user: toSafeUser(user) });
  });

  // Silent session restoration endpoint (reads HttpOnly refresh cookie without throwing 401 for guests)
  app.get("/api/auth/session", (req, res) => {
    const refreshClaims = verifyRefreshCookie(req);
    if (!refreshClaims) {
      res.json({ authenticated: false });
      return;
    }
    const user = usersById.get(refreshClaims.sub);
    if (!user) {
      clearSessionCookie(req, res);
      res.json({ authenticated: false });
      return;
    }
    const { token, claims } = issueJwt(user);
    res.json({ authenticated: true, token, claims, user: toSafeUser(user) });
  });

  // ---- Protected Auth Routes ----
  app.get("/api/auth/me", requireAuth, (req: AuthenticatedRequest, res) => {
    const user = usersById.get(req.user!.sub)!;
    res.json({ user: toSafeUser(user), claims: req.user });
  });

  app.post("/api/auth/refresh", (req: AuthenticatedRequest, res) => {
    const bearer = extractBearerToken(req);
    let user: StoredUser | undefined;

    if (bearer) {
      try {
        pruneRevokedTokens();
        const decoded = jwt.verify(bearer, JWT_SECRET, {
          algorithms: ["HS256"],
          issuer: JWT_ISSUER,
          audience: JWT_AUDIENCE,
        }) as JwtPayloadClaims;
        if (decoded.jti && !revokedTokens.has(decoded.jti) && (!decoded.typ || decoded.typ === "access")) {
          user = usersById.get(decoded.sub);
          revokedTokens.set(decoded.jti, decoded.exp);
        }
      } catch {
        // fall through to cookie verification
      }
    }

    if (!user && hasValidCsrfHeader(req)) {
      const refreshClaims = verifyRefreshCookie(req);
      if (refreshClaims) {
        user = usersById.get(refreshClaims.sub);
        revokedTokens.set(refreshClaims.jti, refreshClaims.exp);
      }
    }

    if (!user) {
      clearSessionCookie(req, res);
      res.status(401).json({ error: "Invalid or expired session token. Please sign in again." });
      return;
    }

    savePersistedStore();
    const { token, claims } = issueJwt(user);
    setSessionCookie(req, res, user);
    res.json({ token, claims, user: toSafeUser(user) });
  });

  app.post("/api/auth/logout", (req: AuthenticatedRequest, res) => {
    const bearer = extractBearerToken(req);
    if (bearer) {
      try {
        const decoded = jwt.verify(bearer, JWT_SECRET, {
          algorithms: ["HS256"],
          issuer: JWT_ISSUER,
          audience: JWT_AUDIENCE,
        }) as JwtPayloadClaims;
        if (decoded.jti) revokedTokens.set(decoded.jti, decoded.exp);
      } catch {
        // ignore expired token on logout
      }
    }

    if (hasValidCsrfHeader(req)) {
      const refreshClaims = verifyRefreshCookie(req);
      if (refreshClaims) {
        revokedTokens.set(refreshClaims.jti, refreshClaims.exp);
      }
    }

    savePersistedStore();
    clearSessionCookie(req, res);
    res.json({ success: true });
  });

  // ---- Protected Resume Analysis ----
  app.post("/api/resumes/analyze", requireAuth, (req: AuthenticatedRequest, res) => {
    const fileName =
      typeof req.body?.fileName === "string" ? req.body.fileName.trim().slice(0, 140) : "Profile.pdf";
    const rawText =
      typeof req.body?.text === "string" ? req.body.text.slice(0, 15000).toLowerCase() : "";

    const knownSkills = [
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
    ] as const;

    const detected = knownSkills
      .filter(([keyword]) => rawText.includes(keyword))
      .map(([, label]) => label);

    const skills =
      detected.length >= 3
        ? detected
        : [
            "JavaScript (ES6+)",
            "TypeScript",
            "React.js",
            "Node.js & Express",
            "PostgreSQL",
            "REST APIs",
            "JWT Authentication",
            "Git & CI/CD",
          ];

    const projects = [
      "MockInterviewHub — Full-stack interview workspace with JWT auth and Web Speech API",
      "Distributed API gateway with rate limiting, structured logging, and Redis caching",
      "Collaborative project board with optimistic UI updates and role-based permissions",
    ];

    res.json({
      skills,
      projects,
      summary: `Parsed from ${fileName}: ${skills.length} core competencies identified for tailored interview prompts.`,
    });
  });

  // ---- Protected Credit Top-Up (Allowlisted Packages Only) ----
  app.post("/api/credits/topup", requireAuth, (req: AuthenticatedRequest, res) => {
    const planId = typeof req.body?.planId === "string" ? req.body.planId : "";
    const pkg = CREDIT_PACKAGES.get(planId);
    if (!pkg) {
      res.status(400).json({ error: "Invalid credit package selected." });
      return;
    }

    const user = usersById.get(req.user!.sub)!;
    user.credits = Math.min(50000, user.credits + pkg.credits);
    savePersistedStore();
    res.json({ user: toSafeUser(user), added: pkg.credits, package: pkg.label });
  });

  // ---- Protected Interview Routes (Strict Ownership Checks) ----
  app.get("/api/interviews", requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.sub;
    const list = Array.from(interviewsById.values())
      .filter((s) => s.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json({ interviews: list });
  });

  app.post("/api/interviews", requireAuth, (req: AuthenticatedRequest, res) => {
    const user = usersById.get(req.user!.sub)!;
    if (user.credits < INTERVIEW_COST) {
      res.status(402).json({
        error: `Insufficient credits. Starting a session requires ${INTERVIEW_COST} credits.`,
      });
      return;
    }

    const role = typeof req.body?.role === "string" ? req.body.role.trim().slice(0, 100) : "";
    const experience =
      typeof req.body?.experience === "string"
        ? req.body.experience.trim().slice(0, 80)
        : "2-3 years (Mid-Level Developer)";
    const rawMode = req.body?.mode;
    const mode: "Technical" | "HR" | "System Design" =
      rawMode === "HR" ? "HR" : rawMode === "System Design" ? "System Design" : "Technical";
    const interviewer =
      typeof req.body?.interviewer === "string" && req.body.interviewer.trim().length > 0
        ? req.body.interviewer.trim().slice(0, 120)
        : mode === "HR"
          ? "Sarah Lin (Head of Talent & HR)"
          : "Alex Carter (Senior Engineering Director)";

    if (role.length < 2) {
      res.status(400).json({ error: "Please specify a target role." });
      return;
    }

    const roleLower = role.toLowerCase();
    let category = "general";
    if (roleLower.includes("front") || roleLower.includes("react") || roleLower.includes("ui")) {
      category = "frontend";
    } else if (
      roleLower.includes("back") ||
      roleLower.includes("node") ||
      roleLower.includes("python") ||
      roleLower.includes("api")
    ) {
      category = "backend";
    } else if (roleLower.includes("full") || roleLower.includes("stack") || roleLower.includes("software")) {
      category = "fullstack";
    }

    const bank = ROLE_QUESTION_BANKS[category] || ROLE_QUESTION_BANKS.general;
    const prompts = mode === "HR" ? bank.hr : bank.technical;
    const difficulties: ("easy" | "medium" | "hard")[] = ["easy", "easy", "medium", "medium", "hard"];
    const timeLimits = [60, 60, 90, 90, 120];

    const questions: QuestionData[] = prompts.slice(0, 5).map((q, idx) => ({
      question: q,
      difficulty: difficulties[idx],
      timeLimit: timeLimits[idx],
    }));

    user.credits -= INTERVIEW_COST;

    const session: InterviewSession = {
      _id: `sess-${crypto.randomUUID().slice(0, 12)}`,
      userId: user.id,
      role,
      experience,
      mode,
      interviewer,
      questions,
      status: "pending",
      createdAt: new Date().toISOString(),
    };

    interviewsById.set(session._id, session);
    savePersistedStore();
    res.status(201).json({ session, user: toSafeUser(user) });
  });

  app.get("/api/interviews/:id", requireAuth, (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id || "");
    const session = interviewsById.get(id);
    if (!session || session.userId !== req.user!.sub) {
      res.status(404).json({ error: "Interview session not found." });
      return;
    }
    res.json({ session });
  });

  app.post("/api/interviews/:id/answers", requireAuth, (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id || "");
    const session = interviewsById.get(id);
    if (!session || session.userId !== req.user!.sub) {
      res.status(404).json({ error: "Interview session not found." });
      return;
    }

    const questionIndex = Number(req.body?.questionIndex);
    if (
      !Number.isInteger(questionIndex) ||
      questionIndex < 0 ||
      questionIndex >= session.questions.length
    ) {
      res.status(400).json({ error: "Invalid question index." });
      return;
    }

    const answer = typeof req.body?.answer === "string" ? req.body.answer.slice(0, 6000) : "";
    const result = evaluateAnswer(answer);
    const target = session.questions[questionIndex];
    target.answer = answer;
    target.score = result.score;
    target.confidence = result.confidence;
    target.communication = result.communication;
    target.correctness = result.correctness;
    target.feedback = result.feedback;
    savePersistedStore();

    res.json(result);
  });

  app.post("/api/interviews/:id/finish", requireAuth, (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id || "");
    const session = interviewsById.get(id);
    if (!session || session.userId !== req.user!.sub) {
      res.status(404).json({ error: "Interview session not found." });
      return;
    }

    const count = session.questions.length || 1;
    let totalScore = 0;
    let totalConf = 0;
    let totalComm = 0;
    let totalCorr = 0;

    for (const q of session.questions) {
      const s = q.score ?? 6;
      totalScore += s;
      totalConf += q.confidence ?? s;
      totalComm += q.communication ?? s;
      totalCorr += q.correctness ?? s;
    }

    session.finalScore = Number((totalScore / count).toFixed(1));
    session.confidence = Number((totalConf / count).toFixed(1));
    session.communication = Number((totalComm / count).toFixed(1));
    session.correctness = Number((totalCorr / count).toFixed(1));
    session.status = "completed";
    savePersistedStore();

    res.json({ session });
  });

  // Catch-all for unknown API routes
  app.use("/api/*", (_req, res) => {
    res.status(404).json({ error: "API route not found." });
  });

  // Mount Vite middleware in dev or serve built bundle in production
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`MockInterviewHub server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
