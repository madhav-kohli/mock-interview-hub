import React, { useState } from "react";
import { useDispatch } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowRight, Check, Terminal, Eye, EyeOff } from "lucide-react";
import { setSession } from "../redux/userSlice.ts";
import { api } from "../services/api.ts";
import { CyberBackground } from "../components/CyberBackground.tsx";
import { GlitchText } from "../components/GlitchText.tsx";

export default function Auth() {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const finish = (res: Awaited<ReturnType<typeof api.login>>) => {
    dispatch(setSession({ user: res.user, claims: res.claims }));
    navigate("/interview");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsLoading(true);
    try {
      const res =
        mode === "signup"
          ? await api.register({ name: name.trim(), email: email.trim(), password })
          : await api.login({ email: email.trim(), password });
      finish(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemo = async (role: "candidate" | "evaluator") => {
    setErrorMsg(null);
    setIsLoading(true);
    try {
      const res = await api.demoLogin(role);
      finish(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not start demo session.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#040706] text-[#E2FDE9] grid grid-cols-1 lg:grid-cols-12 relative scanlines">
      <CyberBackground rainOpacity={0.22} />

      {/* Left Terminal Panel */}
      <div className="hidden lg:flex lg:col-span-5 relative z-10 border-r border-[#10B981]/25 bg-[#050B08]/80 backdrop-blur-md p-12 flex-col justify-between">
        <Link to="/" className="flex items-center gap-2.5 font-mono text-base font-bold tracking-tight whitespace-nowrap shrink-0">
          <span className="w-8 h-8 rounded bg-[#07110C] border border-[#22C55E]/60 flex items-center justify-center">
            <Terminal size={16} className="text-[#22C55E]" />
          </span>
          <span>
            MockInterview<span className="text-[#22C55E] text-glow">Hub</span>
          </span>
        </Link>

        <div className="max-w-md space-y-6">
          <p className="font-mono text-xs text-[#22D3EE] tracking-widest">// ACCESS_GATEWAY</p>
          <h1 className="text-3xl font-bold tracking-tight leading-tight">
            <GlitchText text="Verified Terminal Authentication." className="text-[#E2FDE9]" />
          </h1>
          <p className="text-xs text-[#86EFAC]/75 leading-relaxed font-mono">
            Every interview session is guarded by short-lived HS256 JWT access tokens, salted scrypt password hashing, and strict server-side ownership checks.
          </p>

          <ul className="space-y-3 pt-2 text-xs text-[#6EE7B7]/85 font-mono">
            {[
              "scrypt password hashing with timing-safe verification",
              "In-memory Bearer tokens with rotation & revocation",
              "Per-user access checks across logs, answers & reports",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <Check size={15} className="text-[#22C55E] shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="font-mono text-[11px] text-[#4B6356]">
          &copy; {new Date().getFullYear()} MockInterviewHub // HS256_ACTIVE
        </p>
      </div>

      {/* Right Form Column */}
      <div className="lg:col-span-7 relative z-10 flex flex-col items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-8">
            <Link to="/" className="font-mono text-lg font-bold tracking-tight text-[#E2FDE9]">
              MockInterview<span className="text-[#22C55E]">Hub</span>
            </Link>
          </div>

          <div className="hud-panel rounded-lg p-6 sm:p-8 font-mono animate-pulse-border">
            <div className="text-[11px] text-[#22D3EE] tracking-widest mb-1">
              $ mih auth --{mode === "signup" ? "register" : "login"}
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-[#E2FDE9] font-sans">
              {mode === "signup" ? "Create Operator ID" : "Authenticate Session"}
            </h2>
            <p className="text-xs text-[#6EE7B7]/65 mt-1 mb-6">
              Issue a signed HS256 JWT token to unlock your practice workspace.
            </p>

            <div className="flex items-center gap-1 p-1 bg-[#040706] border border-[#10B981]/25 rounded mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode("signin");
                  setErrorMsg(null);
                }}
                className={`flex-1 py-2 text-[11px] font-semibold tracking-wider rounded transition-colors cursor-pointer ${
                  mode === "signin"
                    ? "bg-[#22C55E] text-[#040706]"
                    : "text-[#6EE7B7]/70 hover:text-[#E2FDE9]"
                }`}
              >
                SIGN_IN
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setErrorMsg(null);
                }}
                className={`flex-1 py-2 text-[11px] font-semibold tracking-wider rounded transition-colors cursor-pointer ${
                  mode === "signup"
                    ? "bg-[#22C55E] text-[#040706]"
                    : "text-[#6EE7B7]/70 hover:text-[#E2FDE9]"
                }`}
              >
                REGISTER
              </button>
            </div>

            {errorMsg && (
              <div className="mb-5 p-3 rounded bg-[#F43F5E]/10 border border-[#F43F5E]/50 text-[#FDA4AF] text-xs flex items-start gap-2.5">
                <AlertCircle size={15} className="shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "signup" && (
                <div>
                  <label htmlFor="auth-name" className="block text-[11px] text-[#86EFAC] mb-1.5">
                    FULL_NAME
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Jordan Patel"
                    className="w-full px-3.5 py-2.5 rounded bg-[#040706] border border-[#10B981]/35 text-xs text-[#E2FDE9] placeholder:text-[#4B6356] focus:outline-none focus:border-[#22D3EE]"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-[11px] text-[#86EFAC] mb-1.5">
                  EMAIL_ADDRESS
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operator@domain.com"
                  className="w-full px-3.5 py-2.5 rounded bg-[#040706] border border-[#10B981]/35 text-xs text-[#E2FDE9] placeholder:text-[#4B6356] focus:outline-none focus:border-[#22D3EE]"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-[11px] text-[#86EFAC] mb-1.5">
                  PASSKEY
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={mode === "signup" ? 8 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === "signup" ? "min 8 characters" : "••••••••"}
                    className="w-full px-3.5 py-2.5 pr-10 rounded bg-[#040706] border border-[#10B981]/35 text-xs text-[#E2FDE9] placeholder:text-[#4B6356] focus:outline-none focus:border-[#22D3EE]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6EE7B7]/65 hover:text-[#22C55E] cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-2.5 px-4 rounded bg-[#22C55E] hover:bg-[#4ADE80] text-[#040706] font-bold text-xs tracking-wider transition-all disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer glow-green"
              >
                <span>
                  {isLoading
                    ? "VERIFYING..."
                    : mode === "signup"
                      ? "ISSUE_JWT_&_CREATE"
                      : "VERIFY_&_ENTER"}
                </span>
                <ArrowRight size={14} />
              </button>
            </form>

            <div className="my-6 flex items-center gap-3 text-[11px] text-[#4B6356]">
              <span className="h-px flex-1 bg-[#10B981]/20" />
              <span>OR_SANDBOX_ACCESS</span>
              <span className="h-px flex-1 bg-[#10B981]/20" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={isLoading}
                onClick={() => handleDemo("candidate")}
                className="py-2.5 px-3 rounded bg-[#040706] hover:bg-[#10B981]/15 border border-[#10B981]/35 hover:border-[#22C55E] text-[11px] font-medium text-[#86EFAC] transition-colors disabled:opacity-50 cursor-pointer"
              >
                CANDIDATE_DEMO
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => handleDemo("evaluator")}
                className="py-2.5 px-3 rounded bg-[#040706] hover:bg-[#06B6D4]/15 border border-[#06B6D4]/35 hover:border-[#22D3EE] text-[11px] font-medium text-[#67E8F9] transition-colors disabled:opacity-50 cursor-pointer"
              >
                EVALUATOR_DEMO
              </button>
            </div>
          </div>

          <div className="mt-6 text-center font-mono">
            <Link to="/" className="text-xs text-[#6EE7B7]/65 hover:text-[#22C55E] transition-colors">
              &lt;- return_to_root
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
