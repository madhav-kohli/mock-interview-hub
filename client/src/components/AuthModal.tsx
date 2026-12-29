import React, { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { X, AlertCircle, ArrowRight, Eye, EyeOff, CheckCircle2 } from "lucide-react";
import { setSession } from "../redux/userSlice.ts";
import { api } from "../services/api.ts";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultMode?: "signin" | "signup";
  onSuccess?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  defaultMode = "signin",
  onSuccess,
}) => {
  const dispatch = useDispatch();
  const [mode, setMode] = useState<"signin" | "signup">(defaultMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMode(defaultMode);
      setErrorMsg(null);
      setSuccessMsg(null);
    }
  }, [isOpen, defaultMode]);

  if (!isOpen) return null;

  const completeAuth = (payload: Awaited<ReturnType<typeof api.login>>) => {
    dispatch(setSession({ user: payload.user, claims: payload.claims }));
    setErrorMsg(null);
    setPassword("");
    setSuccessMsg(`Signed in as ${payload.user.name}`);
    window.setTimeout(() => {
      onSuccess?.();
      onClose();
    }, 450);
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
      completeAuth(res);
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
      completeAuth(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not start demo session.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md hud-panel rounded-lg p-6 sm:p-8 text-[#E2FDE9] font-mono animate-pulse-border"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in dialog"
          className="absolute top-4 right-4 p-2 rounded text-[#6EE7B7]/70 hover:text-[#22C55E] hover:bg-[#10B981]/10 transition-colors cursor-pointer"
        >
          <X size={18} />
        </button>

        <div className="mb-6">
          <div className="text-[11px] text-[#22D3EE] tracking-widest mb-1">
            $ mih auth --jwt
          </div>
          <h2 className="text-xl font-bold tracking-tight text-[#E2FDE9] font-sans">
            {mode === "signup" ? "Create Operator ID" : "Sign in to MockInterviewHub"}
          </h2>
          <p className="text-xs text-[#6EE7B7]/65 mt-1">
            Server-signed HS256 JWT tokens with salted scrypt hashing.
          </p>
        </div>

        {/* Mode Switcher */}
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

        {successMsg && (
          <div className="mb-5 p-3 rounded bg-[#10B981]/15 border border-[#22C55E]/60 text-[#86EFAC] text-xs flex items-start gap-2.5">
            <CheckCircle2 size={15} className="shrink-0 mt-0.5 text-[#22C55E]" />
            <span>[OK] {successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "signup" && (
            <div>
              <label htmlFor="modal-name" className="block text-[11px] text-[#86EFAC] mb-1.5">
                FULL_NAME
              </label>
              <input
                id="modal-name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jordan Patel"
                autoComplete="name"
                className="w-full px-3.5 py-2.5 rounded bg-[#040706] border border-[#10B981]/35 text-xs text-[#E2FDE9] placeholder:text-[#4B6356] focus:outline-none focus:border-[#22D3EE]"
              />
            </div>
          )}

          <div>
            <label htmlFor="modal-email" className="block text-[11px] text-[#86EFAC] mb-1.5">
              EMAIL_ADDRESS
            </label>
            <input
              id="modal-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="operator@domain.com"
              autoComplete="email"
              className="w-full px-3.5 py-2.5 rounded bg-[#040706] border border-[#10B981]/35 text-xs text-[#E2FDE9] placeholder:text-[#4B6356] focus:outline-none focus:border-[#22D3EE]"
            />
          </div>

          <div>
            <label htmlFor="modal-password" className="block text-[11px] text-[#86EFAC] mb-1.5">
              PASSKEY
            </label>
            <div className="relative">
              <input
                id="modal-password"
                type={showPassword ? "text" : "password"}
                required
                minLength={mode === "signup" ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === "signup" ? "min 8 characters" : "••••••••"}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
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
            className="py-2.5 px-3 rounded bg-[#040706] hover:bg-[#10B981]/15 border border-[#10B981]/35 hover:border-[#22C55E] text-[11px] font-medium text-[#86EFAC] transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            CANDIDATE_DEMO
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => handleDemo("evaluator")}
            className="py-2.5 px-3 rounded bg-[#040706] hover:bg-[#06B6D4]/15 border border-[#06B6D4]/35 hover:border-[#22D3EE] text-[11px] font-medium text-[#67E8F9] transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            EVALUATOR_DEMO
          </button>
        </div>

        <p className="mt-5 text-[10px] text-[#4B6356] text-center">
          // JWT access tokens stored strictly in JS memory
        </p>
      </div>
    </div>
  );
};
