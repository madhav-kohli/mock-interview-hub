import type { JwtClaims, UserData } from "../redux/userSlice.ts";

export interface QuestionData {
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

export interface InterviewSession {
  _id: string;
  userId: string;
  role: string;
  experience: string;
  mode: "Technical" | "HR" | "System Design";
  interviewer?: string;
  questions: QuestionData[];
  finalScore?: number;
  confidence?: number;
  communication?: number;
  correctness?: number;
  status: "pending" | "completed";
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  claims: JwtClaims;
  user: UserData;
}

// Keep the signed JWT access token strictly in JS memory (never written to localStorage/sessionStorage).
let memoryAccessToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
  memoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return memoryAccessToken;
}

export function registerUnauthorizedHandler(handler: () => void): void {
  unauthorizedHandler = handler;
}

function resolveApiBase(): string {
  const envUrl = (import.meta as { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL;
  if (typeof envUrl === "string" && envUrl.trim().length > 0) {
    return envUrl.trim().replace(/\/+$/, "");
  }
  if (typeof window !== "undefined") {
    const host = window.location.hostname.toLowerCase();
    if (host === "mock-interview-hub-client.onrender.com") {
      return "https://mock-interview-hub-j61m.onrender.com";
    }
  }
  return "";
}

const API_BASE = resolveApiBase();

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  requiresAuth = true
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("X-Requested-With", "MockInterviewHub");
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (requiresAuth && memoryAccessToken) {
    headers.set("Authorization", `Bearer ${memoryAccessToken}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });

  const contentType = res.headers.get("content-type") || "";
  const isJson = contentType.includes("application/json");
  const data = isJson ? await res.json().catch(() => ({})) : {};

  if (!res.ok) {
    if (res.status === 401 && requiresAuth && unauthorizedHandler) {
      memoryAccessToken = null;
      unauthorizedHandler();
    }
    const message =
      typeof data?.error === "string"
        ? data.error
        : !isJson
          ? `Auth server returned an unexpected response (${res.status}). Make sure the backend server is running.`
          : `Request failed (${res.status})`;
    throw new Error(message);
  }

  if (!isJson) {
    throw new Error("Auth server returned non-JSON data. Make sure the backend server is running.");
  }

  return data as T;
}

export const api = {
  async register(payload: {
    name: string;
    email: string;
    password: string;
  }): Promise<AuthResponse> {
    const data = await apiRequest<AuthResponse>(
      "/api/auth/register",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      false
    );
    setAccessToken(data.token);
    return data;
  },

  async login(payload: { email: string; password: string }): Promise<AuthResponse> {
    const data = await apiRequest<AuthResponse>(
      "/api/auth/login",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      false
    );
    setAccessToken(data.token);
    return data;
  },

  async demoLogin(role: "candidate" | "evaluator" = "candidate"): Promise<AuthResponse> {
    const data = await apiRequest<AuthResponse>(
      "/api/auth/demo",
      {
        method: "POST",
        body: JSON.stringify({ role }),
      },
      false
    );
    setAccessToken(data.token);
    return data;
  },

  async restoreSession(): Promise<AuthResponse | null> {
    try {
      const data = await apiRequest<
        { authenticated: false } | ({ authenticated: true } & AuthResponse)
      >("/api/auth/session", { method: "GET" }, false);
      if (data.authenticated && data.token) {
        setAccessToken(data.token);
        return { token: data.token, claims: data.claims, user: data.user };
      }
      return null;
    } catch {
      return null;
    }
  },

  async getCurrentUser(): Promise<{ user: UserData; claims: JwtClaims } | null> {
    if (!memoryAccessToken) return null;
    try {
      return await apiRequest<{ user: UserData; claims: JwtClaims }>("/api/auth/me");
    } catch {
      return null;
    }
  },

  async refreshSession(): Promise<AuthResponse> {
    const data = await apiRequest<AuthResponse>("/api/auth/refresh", {
      method: "POST",
    });
    setAccessToken(data.token);
    return data;
  },

  async logout(): Promise<void> {
    try {
      await apiRequest("/api/auth/logout", { method: "POST" }, false);
    } catch {
      // ignore network error while clearing local memory
    } finally {
      setAccessToken(null);
      try {
        // Clear any legacy keys from older builds
        localStorage.removeItem("mockinterviewhub_user");
        localStorage.removeItem("interviewiq_user");
        localStorage.removeItem("mockinterviewhub_interviews");
        localStorage.removeItem("interviewiq_interviews");
      } catch {
        // ignore storage restrictions
      }
    }
  },

  async analyzeResume(payload: {
    fileName: string;
    text?: string;
  }): Promise<{ skills: string[]; projects: string[]; summary: string }> {
    return apiRequest("/api/resumes/analyze", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async createInterview(params: {
    role: string;
    experience: string;
    mode: "Technical" | "HR" | "System Design";
    interviewer?: string;
  }): Promise<{ session: InterviewSession; user: UserData }> {
    return apiRequest("/api/interviews", {
      method: "POST",
      body: JSON.stringify(params),
    });
  },

  async submitAnswer(params: {
    interviewId: string;
    questionIndex: number;
    answer: string;
  }): Promise<{
    feedback: string;
    score: number;
    confidence: number;
    communication: number;
    correctness: number;
  }> {
    return apiRequest(`/api/interviews/${encodeURIComponent(params.interviewId)}/answers`, {
      method: "POST",
      body: JSON.stringify({
        questionIndex: params.questionIndex,
        answer: params.answer,
      }),
    });
  },

  async finishInterview(interviewId: string): Promise<InterviewSession> {
    const data = await apiRequest<{ session: InterviewSession }>(
      `/api/interviews/${encodeURIComponent(interviewId)}/finish`,
      { method: "POST" }
    );
    return data.session;
  },

  async getMyInterviews(): Promise<InterviewSession[]> {
    const data = await apiRequest<{ interviews: InterviewSession[] }>("/api/interviews");
    return data.interviews;
  },

  async getReport(id: string): Promise<InterviewSession | null> {
    const data = await apiRequest<{ session: InterviewSession }>(
      `/api/interviews/${encodeURIComponent(id)}`
    );
    return data.session;
  },

  async topUpCredits(planId: "free" | "basic" | "pro"): Promise<{
    user: UserData;
    added: number;
    package: string;
  }> {
    return apiRequest("/api/credits/topup", {
      method: "POST",
      body: JSON.stringify({ planId }),
    });
  },
};
