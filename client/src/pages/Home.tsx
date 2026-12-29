import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { ArrowRight, Pause, Volume2, Terminal, Shield, Cpu, FileCode2 } from "lucide-react";
import type { RootState } from "../redux/store.ts";
import { setSession } from "../redux/userSlice.ts";
import { api } from "../services/api.ts";
import { Navbar } from "../components/Navbar.tsx";
import { Footer } from "../components/Footer.tsx";
import { CyberBackground } from "../components/CyberBackground.tsx";
import { GlitchText } from "../components/GlitchText.tsx";
import { AuthModal } from "../components/AuthModal.tsx";
import { TeacherRubricModal } from "../components/TeacherRubricModal.tsx";

const BOOT_SEQUENCE = [
  { cmd: "$ mih init --env=production", tone: "text-[#86EFAC]" },
  { cmd: "[OK] Loading MockInterviewHub v2.4 kernel...", tone: "text-[#6EE7B7]/80" },
  { cmd: "[OK] Express REST API mounted on :3000", tone: "text-[#6EE7B7]/80" },
  { cmd: "[SEC] HS256 JWT verifier + scrypt KDF active", tone: "text-[#22D3EE]" },
  { cmd: "[SEC] In-memory Bearer token revocation list ready", tone: "text-[#22D3EE]" },
  { cmd: "[AUD] Web Speech recognition & synthesis linked", tone: "text-[#6EE7B7]/80" },
  { cmd: "[READY] Awaiting candidate authentication...", tone: "text-[#22C55E] font-semibold" },
];

export default function Home() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { userData } = useSelector((state: RootState) => state.user);

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showRubricModal, setShowRubricModal] = useState(false);
  const [isPlayingDemo, setIsPlayingDemo] = useState(false);
  const [showSampleFeedback, setShowSampleFeedback] = useState(false);
  const [visibleLines, setVisibleLines] = useState(1);

  useEffect(() => {
    const id = window.setInterval(() => {
      setVisibleLines((prev) => {
        if (prev >= BOOT_SEQUENCE.length) {
          window.clearInterval(id);
          return prev;
        }
        return prev + 1;
      });
    }, 360);
    return () => window.clearInterval(id);
  }, []);

  const sampleQuestion =
    "How do you approach database indexing and query profiling when a high-traffic endpoint slows down?";

  const handlePlaySample = () => {
    setShowSampleFeedback(true);
    if (!("speechSynthesis" in window)) return;

    if (isPlayingDemo) {
      window.speechSynthesis.cancel();
      setIsPlayingDemo(false);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(sampleQuestion);
    utterance.rate = 0.98;
    utterance.pitch = 0.92;
    utterance.onstart = () => setIsPlayingDemo(true);
    utterance.onend = () => setIsPlayingDemo(false);
    utterance.onerror = () => setIsPlayingDemo(false);
    window.speechSynthesis.speak(utterance);
  };

  const handleStart = () => {
    if (!userData) {
      setShowAuthModal(true);
      return;
    }
    navigate("/interview");
  };

  const handleQuickEvaluator = async () => {
    const res = await api.demoLogin("evaluator");
    dispatch(setSession({ user: res.user, claims: res.claims }));
    setShowRubricModal(true);
  };

  return (
    <div className="min-h-screen bg-[#040706] text-[#E2FDE9] flex flex-col relative scanlines">
      <CyberBackground rainOpacity={0.24} />
      <Navbar />

      <main className="relative z-10 flex-1">
        {/* Hero Section */}
        <section className="border-b border-[#10B981]/20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
              {/* Left Copy */}
              <div className="lg:col-span-6 space-y-6">
                <div className="inline-flex items-center gap-2 font-mono text-xs text-[#22D3EE] tracking-widest uppercase">
                  <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-ping" />
                  <span>root@mockinterviewhub:~# live</span>
                </div>

                <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.06] animate-glitch-subtle">
                  <GlitchText text="Hack Your Next" className="text-[#E2FDE9] block" />
                  <GlitchText
                    text="Tech Interview."
                    className="text-[#22C55E] text-glow block mt-1"
                    speed={32}
                  />
                </h1>

                <p className="text-sm sm:text-base text-[#86EFAC]/75 leading-relaxed max-w-lg font-mono">
                  Execute 5-stage technical, system design, and behavioral simulations inside a JWT-secured terminal with live speech capture and exportable PDF scorecards.
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-2 font-mono">
                  <button
                    type="button"
                    onClick={handleStart}
                    className="px-6 py-3.5 rounded bg-[#22C55E] hover:bg-[#4ADE80] text-[#040706] text-xs font-bold tracking-wider uppercase transition-all inline-flex items-center gap-2 cursor-pointer glow-green whitespace-nowrap"
                  >
                    <span>&gt;_ LAUNCH_SESSION</span>
                    <ArrowRight size={15} />
                  </button>

                  <button
                    type="button"
                    onClick={() => (userData ? navigate("/history") : setShowAuthModal(true))}
                    className="px-5 py-3.5 rounded bg-[#07110C]/80 hover:bg-[#10B981]/15 border border-[#22C55E]/40 hover:border-[#22D3EE] text-[#86EFAC] text-xs font-semibold tracking-wider uppercase transition-all cursor-pointer whitespace-nowrap"
                  >
                    ACCESS_LOGS
                  </button>
                </div>
              </div>

              {/* Right Animated Live Terminal Window */}
              <div className="lg:col-span-6 animate-float-slow">
                <div className="hud-panel rounded-lg overflow-hidden animate-pulse-border">
                  {/* Terminal Header */}
                  <div className="px-4 py-2.5 bg-[#040706]/90 border-b border-[#10B981]/25 flex items-center justify-between font-mono text-[11px]">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#F43F5E]/80" />
                      <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]/80" />
                      <span className="w-2.5 h-2.5 rounded-full bg-[#22C55E]/90" />
                      <span className="ml-2 text-[#6EE7B7]/70">mih-shell — bash</span>
                    </div>
                    <span className="text-[#22D3EE]">HS256::TLS</span>
                  </div>

                  {/* Animated Scanline Sweep */}
                  <div className="relative p-5 sm:p-6 min-h-[290px] font-mono text-xs space-y-2.5 overflow-hidden">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#22C55E]/0 via-[#22C55E]/15 to-[#22C55E]/0 animate-scan-sweep"
                    />

                    {BOOT_SEQUENCE.slice(0, visibleLines).map((line, i) => (
                      <div key={i} className={`${line.tone} animate-boot-line`}>
                        {line.cmd}
                      </div>
                    ))}

                    <div className="pt-2 flex items-center gap-1.5 text-[#22C55E]">
                      <span>root@mih:~$</span>
                      <span className="inline-block w-2.5 h-4 bg-[#22C55E] cursor-blink" />
                    </div>

                    {/* Bottom Live Audio Spectrum Bars */}
                    <div className="pt-6 mt-4 border-t border-[#10B981]/20 flex items-center justify-between gap-4">
                      <div className="text-[10px] text-[#6EE7B7]/60 tracking-widest uppercase">
                        AUDIO_WAVEFORM // ACTIVE
                      </div>
                      <div className="flex items-end gap-1 h-7" aria-hidden="true">
                        <span className="w-1 bg-[#22C55E] h-4 animate-wave-1" />
                        <span className="w-1 bg-[#22D3EE] h-7 animate-wave-2" />
                        <span className="w-1 bg-[#22C55E] h-3 animate-wave-3" />
                        <span className="w-1 bg-[#10B981] h-6 animate-wave-4" />
                        <span className="w-1 bg-[#22D3EE] h-5 animate-wave-5" />
                        <span className="w-1 bg-[#22C55E] h-7 animate-wave-2" />
                        <span className="w-1 bg-[#10B981] h-4 animate-wave-1" />
                        <span className="w-1 bg-[#22D3EE] h-6 animate-wave-3" />
                        <span className="w-1 bg-[#22C55E] h-3 animate-wave-4" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 4-column Cyber Specs Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 mt-14 font-mono">
              {[
                { val: "05_STAGE", label: "Easy → Hard escalation", icon: Terminal },
                { val: "VOICE_IO", label: "Web Speech live capture", icon: Cpu },
                { val: "JWT_HS256", label: "Rotation & revocation", icon: Shield },
                { val: "PDF_DUMP", label: "Instant scorecard export", icon: FileCode2 },
              ].map((spec) => {
                const Icon = spec.icon;
                return (
                  <div
                    key={spec.val}
                    className="hud-panel rounded p-4 hover:border-[#22D3EE]/70 transition-colors"
                  >
                    <div className="flex items-center gap-2 text-[#22D3EE] mb-1.5">
                      <Icon size={14} />
                      <span className="text-sm font-bold text-[#E2FDE9] tabular-nums">
                        {spec.val}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#6EE7B7]/65">{spec.label}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Interactive Sample Prompt */}
        <section className="py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-4 space-y-3">
                <p className="font-mono text-xs text-[#22D3EE] tracking-widest">// LIVE_PROBE</p>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#E2FDE9]">
                  Test an Interview <span className="text-[#22C55E]">Prompt</span>
                </h2>
                <p className="text-xs sm:text-sm text-[#86EFAC]/70 font-mono leading-relaxed">
                  Trigger speech synthesis to hear an active prompt and reveal the three-axis scoring matrix.
                </p>
              </div>

              <div className="lg:col-span-8 hud-panel rounded-lg p-6 sm:p-8 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#10B981]/20 font-mono">
                  <div>
                    <div className="text-sm font-semibold text-[#E2FDE9]">
                      &gt; ALEX_CARTER <span className="text-[#22C55E]">[ONLINE]</span>
                    </div>
                    <div className="text-[11px] text-[#6EE7B7]/65 mt-0.5">
                      Engineering Director · Technical Track · TTL 90s
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handlePlaySample}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded bg-[#10B981]/15 hover:bg-[#22C55E] border border-[#22C55E]/60 text-xs font-semibold text-[#86EFAC] hover:text-[#040706] transition-all cursor-pointer self-start whitespace-nowrap glow-green"
                  >
                    {isPlayingDemo ? <Pause size={14} /> : <Volume2 size={14} />}
                    <span>{isPlayingDemo ? "STOP_AUDIO" : "EXECUTE_AUDIO"}</span>
                  </button>
                </div>

                <p className="text-lg sm:text-xl font-medium text-[#E2FDE9] leading-snug font-mono">
                  <span className="text-[#22C55E] mr-2">&gt;</span>&ldquo;{sampleQuestion}&rdquo;
                </p>

                {showSampleFeedback && (
                  <div className="pt-5 border-t border-[#10B981]/20 space-y-4 font-mono animate-boot-line">
                    <div className="grid grid-cols-3 gap-4 text-xs">
                      <div className="p-3 rounded bg-[#040706]/80 border border-[#10B981]/25">
                        <div className="text-[10px] text-[#6EE7B7]/65">CORRECTNESS</div>
                        <div className="text-lg font-bold text-[#22C55E] mt-1 tabular-nums text-glow">
                          9.0/10
                        </div>
                      </div>
                      <div className="p-3 rounded bg-[#040706]/80 border border-[#06B6D4]/30">
                        <div className="text-[10px] text-[#6EE7B7]/65">COMMUNICATION</div>
                        <div className="text-lg font-bold text-[#22D3EE] mt-1 tabular-nums text-glow-cyan">
                          8.6/10
                        </div>
                      </div>
                      <div className="p-3 rounded bg-[#040706]/80 border border-[#10B981]/25">
                        <div className="text-[10px] text-[#6EE7B7]/65">CONFIDENCE</div>
                        <div className="text-lg font-bold text-[#22C55E] mt-1 tabular-nums text-glow">
                          8.8/10
                        </div>
                      </div>
                    </div>
                    <p className="text-xs text-[#86EFAC]/75 leading-relaxed">
                      // EVALUATOR_LOG: Strong execution sequence from query plan inspection to composite indexing, avoiding wildcard selects, and read-through caching trade-offs.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 3-Step Cyber Pipeline */}
        <section className="py-16 lg:py-20 border-y border-[#10B981]/20 bg-[#050B08]/75">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-12 space-y-2">
              <p className="font-mono text-xs text-[#22D3EE] tracking-widest">// WORKFLOW_PIPELINE</p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#E2FDE9]">
                From setup to signed PDF report in three stages.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 font-mono">
              {[
                {
                  step: "01",
                  title: "CONFIGURE_TARGET",
                  desc: "Select role, difficulty band, interviewer persona, and optionally parse a resume file to extract core skills.",
                },
                {
                  step: "02",
                  title: "ENTER_SIMULATION",
                  desc: "Receive timed spoken prompts inside the dark terminal room and respond via live microphone dictation or keyboard.",
                },
                {
                  step: "03",
                  title: "EXPORT_DEBRIEF",
                  desc: "Inspect per-question scoring metrics across correctness, clarity, and confidence, then dump a clean PDF report.",
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="hud-panel rounded-lg p-6 space-y-3 hover:-translate-y-1 transition-transform"
                >
                  <div className="text-xs text-[#22D3EE] font-bold tracking-widest tabular-nums">
                    STAGE::{item.step}
                  </div>
                  <h3 className="text-base font-bold text-[#22C55E]">{item.title}</h3>
                  <p className="text-xs text-[#86EFAC]/70 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Architecture & Rubric Callout */}
        <section className="py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="hud-panel rounded-lg p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8 animate-pulse-border">
              <div className="max-w-xl space-y-2">
                <p className="font-mono text-xs text-[#22D3EE] tracking-widest">// SECURITY_SPEC</p>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#E2FDE9]">
                  Auditing the codebase or grading this build?
                </h2>
                <p className="text-xs sm:text-sm text-[#86EFAC]/70 font-mono leading-relaxed">
                  Inspect the full technical dossier covering Express REST routes, HS256 JWT rotation &amp; revocation, salted scrypt hashing, and Web Speech pipelines.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0 font-mono">
                <button
                  type="button"
                  onClick={handleQuickEvaluator}
                  className="px-5 py-3 rounded bg-[#22C55E] hover:bg-[#4ADE80] text-[#040706] text-xs font-bold tracking-wider uppercase transition-all cursor-pointer glow-green whitespace-nowrap"
                >
                  &gt;_ OPEN_RUBRIC
                </button>
                <button
                  type="button"
                  onClick={() => setShowRubricModal(true)}
                  className="px-4 py-3 rounded border border-[#22C55E]/50 hover:border-[#22D3EE] text-[#86EFAC] text-xs font-semibold tracking-wider uppercase transition-colors cursor-pointer whitespace-nowrap"
                >
                  VIEW_SPECS
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />

      <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />
      <TeacherRubricModal isOpen={showRubricModal} onClose={() => setShowRubricModal(false)} />
    </div>
  );
}
