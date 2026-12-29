import React, { useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import { UploadCloud, ArrowRight, AlertCircle, Check } from "lucide-react";
import type { RootState } from "../redux/store.ts";
import { setUserData } from "../redux/userSlice.ts";
import { api, type InterviewSession } from "../services/api.ts";
import { AuthModal } from "./AuthModal.tsx";

interface Step1SetUpProps {
  onStart: (session: InterviewSession) => void;
}

const PRESET_ROLES = [
  "Full Stack Developer",
  "Frontend React Engineer",
  "Backend Node.js Engineer",
  "Python Engineer",
  "DevOps & Cloud Engineer",
  "Product Manager",
];

const PERSONAS = [
  {
    id: "alex",
    name: "Alex Carter",
    title: "Senior Engineering Director",
    avatar: "/male-avatar.jpg",
    description: "Focuses on architecture, implementation trade-offs, and debugging depth.",
    focus: "TECHNICAL",
  },
  {
    id: "sarah",
    name: "Sarah Lin",
    title: "Head of Talent & HR",
    avatar: "/female-avatar.jpg",
    description: "Evaluates structured communication, leadership, and conflict resolution.",
    focus: "BEHAVIORAL",
  },
];

export const Step1SetUp: React.FC<Step1SetUpProps> = ({ onStart }) => {
  const { userData } = useSelector((state: RootState) => state.user);
  const dispatch = useDispatch();

  const [role, setRole] = useState("Full Stack Developer");
  const [experience, setExperience] = useState("2-3 years (Mid-Level Developer)");
  const [mode, setMode] = useState<"Technical" | "HR" | "System Design">("Technical");
  const [persona, setPersona] = useState(PERSONAS[0]);

  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [analyzingResume, setAnalyzingResume] = useState(false);
  const [resumeParsed, setResumeParsed] = useState(false);
  const [skills, setSkills] = useState<string[]>([]);
  const [projects, setProjects] = useState<string[]>([]);

  const [isLoading, setIsLoading] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleAnalyze = async (file?: File, fileNameOverride?: string) => {
    if (!userData) {
      setShowAuthModal(true);
      return;
    }
    setAnalyzingResume(true);
    setErrorMsg(null);
    try {
      let text = "";
      if (file && (file.type.startsWith("text/") || file.name.endsWith(".txt"))) {
        text = await file.text();
      }
      const res = await api.analyzeResume({
        fileName: fileNameOverride || file?.name || "Sample_Resume.pdf",
        text,
      });
      setSkills(res.skills);
      setProjects(res.projects);
      setResumeParsed(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not analyze resume.");
    } finally {
      setAnalyzingResume(false);
    }
  };

  const handleStart = async () => {
    if (!userData) {
      setShowAuthModal(true);
      return;
    }

    if (userData.credits < 50) {
      setErrorMsg("At least 50 credits are required to start a session. Add credits in Pricing.");
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    try {
      const { session, user } = await api.createInterview({
        role: role.trim(),
        experience,
        mode,
        interviewer: `${persona.name} (${persona.title})`,
      });
      dispatch(setUserData(user));
      onStart(session);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to initialize session.");
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 font-mono">
      <div className="max-w-2xl mb-10">
        <p className="text-xs text-[#22D3EE] tracking-widest mb-1.5">// STAGE_01_OF_03</p>
        <h1 className="text-3xl font-bold tracking-tight text-[#E2FDE9] font-sans">
          Configure <span className="text-[#22C55E] text-glow">Simulation Parameters</span>
        </h1>
        <p className="text-xs text-[#86EFAC]/70 mt-2">
          Select target role, difficulty track, and interviewer node before initializing the room.
        </p>
      </div>

      {errorMsg && (
        <div className="mb-6 p-3.5 rounded bg-[#F43F5E]/10 border border-[#F43F5E]/50 text-[#FDA4AF] text-xs flex items-center gap-2.5 max-w-3xl">
          <AlertCircle size={15} className="shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Configuration */}
        <div className="lg:col-span-8 hud-panel rounded-lg divide-y divide-[#10B981]/20">
          {/* Target Role */}
          <div className="p-6 sm:p-8 space-y-4">
            <div>
              <label htmlFor="target-role" className="text-xs font-bold text-[#22C55E] block tracking-wider">
                &gt; TARGET_ROLE
              </label>
              <p className="text-[11px] text-[#6EE7B7]/65 mt-0.5">
                Enter a title or pick a preset engineering track.
              </p>
            </div>
            <input
              id="target-role"
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="e.g. Senior Full Stack Engineer"
              className="w-full px-3.5 py-2.5 rounded bg-[#040706] border border-[#10B981]/35 text-xs text-[#E2FDE9] placeholder:text-[#4B6356] focus:outline-none focus:border-[#22D3EE]"
            />
            <div className="flex flex-wrap gap-2">
              {PRESET_ROLES.map((item) => {
                const selected = role === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setRole(item)}
                    className={`px-3 py-1.5 rounded text-[11px] font-medium border transition-all cursor-pointer whitespace-nowrap ${
                      selected
                        ? "bg-[#22C55E] text-[#040706] border-[#22C55E] font-bold"
                        : "bg-[#040706] text-[#86EFAC]/80 border-[#10B981]/30 hover:border-[#22D3EE] hover:text-[#E2FDE9]"
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Experience & Track */}
          <div className="p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label htmlFor="exp-select" className="text-xs font-bold text-[#22C55E] block tracking-wider">
                &gt; CLEARANCE_LEVEL
              </label>
              <select
                id="exp-select"
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-[#040706] border border-[#10B981]/35 text-xs text-[#E2FDE9] focus:outline-none focus:border-[#22D3EE]"
              >
                <option value="0-1 years (Entry Level / Graduate)">0–1 years (Entry level)</option>
                <option value="2-3 years (Mid-Level Developer)">2–3 years (Mid-level)</option>
                <option value="4-6 years (Senior Engineer)">4–6 years (Senior)</option>
                <option value="7+ years (Lead / Staff Architect)">7+ years (Lead / Staff)</option>
              </select>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-bold text-[#22C55E] block tracking-wider">&gt; INTERVIEW_MODE</span>
              <div className="flex items-center gap-1 p-1 bg-[#040706] border border-[#10B981]/25 rounded">
                {(["Technical", "HR", "System Design"] as const).map((track) => (
                  <button
                    key={track}
                    type="button"
                    onClick={() => {
                      setMode(track);
                      setPersona(track === "HR" ? PERSONAS[1] : PERSONAS[0]);
                    }}
                    className={`flex-1 py-2 px-2 rounded text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      mode === track
                        ? "bg-[#22C55E] text-[#040706]"
                        : "text-[#6EE7B7]/70 hover:text-[#E2FDE9]"
                    }`}
                  >
                    {track}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Interviewer Persona */}
          <div className="p-6 sm:p-8 space-y-4">
            <div>
              <h2 className="text-xs font-bold text-[#22C55E] tracking-wider">&gt; INTERVIEWER_NODE</h2>
              <p className="text-[11px] text-[#6EE7B7]/65 mt-0.5">
                Choose the interviewer voice and evaluation emphasis.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {PERSONAS.map((p) => {
                const selected = persona.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPersona(p)}
                    className={`text-left p-4 rounded border transition-all cursor-pointer ${
                      selected
                        ? "border-[#22C55E] bg-[#10B981]/10 shadow-[0_0_18px_rgba(34,197,94,0.2)]"
                        : "border-[#10B981]/25 bg-[#040706]/80 hover:border-[#22D3EE]/60"
                    }`}
                  >
                    <div className="flex items-center gap-3 mb-2.5">
                      <img
                        src={p.avatar}
                        alt={p.name}
                        className="w-11 h-11 rounded object-cover border border-[#22C55E]/50 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#E2FDE9] truncate">{p.name}</div>
                        <div className="text-[10px] text-[#22D3EE] truncate">
                          {p.focus} · {p.title}
                        </div>
                      </div>
                    </div>
                    <p className="text-[11px] text-[#86EFAC]/70 leading-relaxed">{p.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Resume Upload */}
          <div className="p-6 sm:p-8 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-bold text-[#22C55E] tracking-wider">
                  &gt; RESUME_PARSER (OPTIONAL)
                </h2>
                <p className="text-[11px] text-[#6EE7B7]/65 mt-0.5">
                  Extract skills and project keywords from a PDF, DOCX, or TXT file.
                </p>
              </div>
              {resumeParsed && (
                <button
                  type="button"
                  onClick={() => {
                    setResumeParsed(false);
                    setResumeFile(null);
                  }}
                  className="text-[11px] text-[#22D3EE] hover:text-[#67E8F9] underline underline-offset-2 cursor-pointer self-start"
                >
                  REPLACE_FILE
                </button>
              )}
            </div>

            {!resumeParsed ? (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <label
                  htmlFor="resumeInput"
                  className="flex-1 flex items-center gap-3 px-4 py-3 rounded border border-dashed border-[#10B981]/45 hover:border-[#22D3EE] bg-[#040706] cursor-pointer transition-colors"
                >
                  <UploadCloud size={18} className="text-[#22C55E] shrink-0" />
                  <span className="text-xs text-[#86EFAC] truncate">
                    {resumeFile ? resumeFile.name : "Upload resume (PDF, DOCX, or TXT)"}
                  </span>
                  <input
                    id="resumeInput"
                    type="file"
                    accept=".pdf,.txt,.doc,.docx"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        setResumeFile(file);
                        handleAnalyze(file);
                      }
                    }}
                  />
                </label>

                <button
                  type="button"
                  disabled={analyzingResume}
                  onClick={() => handleAnalyze(undefined, "Sample_Engineer_Resume.pdf")}
                  className="px-4 py-3 rounded border border-[#10B981]/40 hover:border-[#22D3EE] text-[11px] font-semibold text-[#86EFAC] transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  {analyzingResume ? "PARSING..." : "LOAD_SAMPLE"}
                </button>
              </div>
            ) : (
              <div className="space-y-2.5 p-4 rounded bg-[#040706] border border-[#22C55E]/35">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#22C55E]">
                  <Check size={14} />
                  <span>[OK] Parsed · {skills.length} skills extracted</span>
                </div>
                <p className="text-xs text-[#67E8F9] leading-relaxed">
                  {skills.join(" // ")}
                </p>
                <p className="text-[11px] text-[#6EE7B7]/65">
                  Projects detected: {projects.slice(0, 2).join(" / ")}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right: Sticky Summary */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 hud-panel rounded-lg p-6 space-y-5 animate-pulse-border">
          <h2 className="text-xs font-bold text-[#22D3EE] tracking-widest">// SESSION_MANIFEST</h2>

          <dl className="divide-y divide-[#10B981]/15 text-xs">
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#6EE7B7]/65">ROLE</dt>
              <dd className="text-[#E2FDE9] text-right truncate">{role || "—"}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#6EE7B7]/65">LEVEL</dt>
              <dd className="text-[#E2FDE9] text-right">{experience}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#6EE7B7]/65">MODE</dt>
              <dd className="text-[#22D3EE]">{mode}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#6EE7B7]/65">NODE</dt>
              <dd className="text-[#E2FDE9]">{persona.name}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#6EE7B7]/65">PROMPTS</dt>
              <dd className="text-[#E2FDE9] tabular-nums">05</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#6EE7B7]/65">COST</dt>
              <dd className="text-[#F59E0B] tabular-nums">50 CR</dd>
            </div>
            {userData && (
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#6EE7B7]/65">BALANCE</dt>
                <dd className="text-[#22C55E] font-bold tabular-nums text-glow">
                  {userData.credits} CR
                </dd>
              </div>
            )}
          </dl>

          <button
            type="button"
            disabled={isLoading || !role.trim()}
            onClick={handleStart}
            className="w-full py-3 px-4 rounded bg-[#22C55E] hover:bg-[#4ADE80] text-[#040706] text-xs font-bold tracking-wider uppercase transition-all disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer glow-green"
          >
            <span>
              {isLoading
                ? "INITIALIZING..."
                : userData
                  ? ">_ EXECUTE_INTERVIEW"
                  : "AUTH_REQUIRED"}
            </span>
            <ArrowRight size={14} />
          </button>

          <p className="text-[10px] text-[#4B6356] leading-relaxed">
            // Speech playback and microphone dictation are optional; keyboard input is always enabled.
          </p>
        </aside>
      </div>

      <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />
    </div>
  );
};

export default Step1SetUp;
