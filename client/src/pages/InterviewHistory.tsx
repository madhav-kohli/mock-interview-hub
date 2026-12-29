import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { Search, ArrowRight, Plus } from "lucide-react";
import type { RootState } from "../redux/store.ts";
import { Navbar } from "../components/Navbar.tsx";
import { Footer } from "../components/Footer.tsx";
import { CyberBackground } from "../components/CyberBackground.tsx";
import { AuthModal } from "../components/AuthModal.tsx";
import { api, type InterviewSession } from "../services/api.ts";

export default function InterviewHistory() {
  const navigate = useNavigate();
  const { userData } = useSelector((state: RootState) => state.user);

  const [interviews, setInterviews] = useState<InterviewSession[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedFilter, setSelectedFilter] = useState<"All" | "Technical" | "HR" | "System Design">("All");
  const [showAuthModal, setShowAuthModal] = useState(false);

  useEffect(() => {
    if (!userData) {
      setInterviews([]);
      return;
    }
    let active = true;
    setLoading(true);
    api
      .getMyInterviews()
      .then((list) => {
        if (active) setInterviews(list);
      })
      .catch(() => {
        if (active) setInterviews([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userData]);

  const filtered = interviews.filter((item) => {
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.role.toLowerCase().includes(q) ||
      item.experience.toLowerCase().includes(q);
    const matchesMode = selectedFilter === "All" || item.mode === selectedFilter;
    return matchesSearch && matchesMode;
  });

  const completed = interviews.filter((i) => i.status === "completed" && typeof i.finalScore === "number");
  const avgScore = completed.length
    ? (completed.reduce((acc, c) => acc + (c.finalScore ?? 0), 0) / completed.length).toFixed(1)
    : "—";
  const bestScore = completed.length
    ? Math.max(...completed.map((i) => i.finalScore ?? 0)).toFixed(1)
    : "—";

  return (
    <div className="min-h-screen bg-[#040706] text-[#E2FDE9] flex flex-col relative scanlines">
      <CyberBackground rainOpacity={0.18} />
      <Navbar />

      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 space-y-8 font-mono">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-[11px] text-[#22D3EE] tracking-widest mb-1">// ARCHIVE_LOGS</p>
            <h1 className="text-3xl font-bold tracking-tight text-[#E2FDE9] font-sans">
              Session <span className="text-[#22C55E] text-glow">History</span>
            </h1>
            <p className="text-xs text-[#86EFAC]/70 mt-1">
              Review completed evaluations, scores, and transcripts scoped to your JWT identity.
            </p>
          </div>
          <button
            type="button"
            onClick={() => (userData ? navigate("/interview") : setShowAuthModal(true))}
            className="px-4 py-2.5 rounded bg-[#22C55E] hover:bg-[#4ADE80] text-[#040706] text-xs font-bold inline-flex items-center gap-2 transition-all self-start cursor-pointer whitespace-nowrap glow-green"
          >
            <Plus size={14} />
            <span>NEW_SESSION</span>
          </button>
        </div>

        {!userData ? (
          <div className="hud-panel rounded-lg p-10 sm:p-14 text-center max-w-xl mx-auto mt-8 animate-pulse-border">
            <h2 className="text-lg font-bold text-[#E2FDE9] font-sans">Authentication Required</h2>
            <p className="text-xs text-[#86EFAC]/70 mt-2 mb-6 leading-relaxed">
              Session logs and scorecards are protected by per-user HS256 JWT tokens and are only returned for the signed-in operator.
            </p>
            <button
              type="button"
              onClick={() => setShowAuthModal(true)}
              className="px-5 py-2.5 rounded bg-[#22C55E] hover:bg-[#4ADE80] text-[#040706] text-xs font-bold transition-all cursor-pointer glow-green"
            >
              &gt;_ AUTH_OR_DEMO
            </button>
          </div>
        ) : (
          <>
            {/* Summary strip */}
            <div className="hud-panel rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#10B981]/20">
              <div className="p-6">
                <div className="text-[10px] text-[#6EE7B7]/65 tracking-widest">TOTAL_RUNS</div>
                <div className="text-2xl font-bold text-[#E2FDE9] mt-1 tabular-nums">
                  {interviews.length}
                </div>
              </div>
              <div className="p-6">
                <div className="text-[10px] text-[#6EE7B7]/65 tracking-widest">COMPLETED</div>
                <div className="text-2xl font-bold text-[#22D3EE] mt-1 tabular-nums text-glow-cyan">
                  {completed.length}
                </div>
              </div>
              <div className="p-6">
                <div className="text-[10px] text-[#6EE7B7]/65 tracking-widest">AVG_SCORE</div>
                <div className="text-2xl font-bold text-[#22C55E] mt-1 tabular-nums text-glow">
                  {avgScore === "—" ? "—" : `${avgScore}/10`}
                </div>
              </div>
              <div className="p-6">
                <div className="text-[10px] text-[#6EE7B7]/65 tracking-widest">PEAK_SCORE</div>
                <div className="text-2xl font-bold text-[#E2FDE9] mt-1 tabular-nums">
                  {bestScore === "—" ? "—" : `${bestScore}/10`}
                </div>
              </div>
            </div>

            {/* Filter Toolbar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="relative w-full sm:w-80">
                <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#22C55E]" />
                <input
                  type="text"
                  placeholder="grep role or level..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2 rounded bg-[#040706] border border-[#10B981]/35 text-xs text-[#E2FDE9] placeholder:text-[#4B6356] focus:outline-none focus:border-[#22D3EE]"
                />
              </div>

              <div className="flex items-center gap-1 p-1 bg-[#040706] border border-[#10B981]/25 rounded self-start overflow-x-auto">
                {(["All", "Technical", "HR", "System Design"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setSelectedFilter(mode)}
                    className={`px-3 py-1.5 rounded text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      selectedFilter === mode
                        ? "bg-[#22C55E] text-[#040706]"
                        : "text-[#6EE7B7]/70 hover:text-[#E2FDE9]"
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            {/* Data Table */}
            <div className="hud-panel rounded-lg overflow-hidden">
              {loading ? (
                <div className="p-8 space-y-3">
                  {[1, 2, 3].map((row) => (
                    <div key={row} className="h-12 rounded bg-[#10B981]/10 animate-pulse" />
                  ))}
                </div>
              ) : filtered.length === 0 ? (
                <div className="p-12 text-center">
                  <h2 className="text-sm font-bold text-[#E2FDE9]">NO_MATCHING_RECORDS</h2>
                  <p className="text-xs text-[#6EE7B7]/65 mt-1 mb-5">
                    Adjust your filter or execute a new mock interview session.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate("/interview")}
                    className="px-4 py-2 rounded bg-[#22C55E] hover:bg-[#4ADE80] text-[#040706] text-xs font-bold cursor-pointer"
                  >
                    &gt;_ START_SESSION
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#10B981]/20 bg-[#040706]/80 text-[10px] tracking-widest text-[#22D3EE]">
                        <th className="py-3 px-6">ROLE</th>
                        <th className="py-3 px-4">MODE</th>
                        <th className="py-3 px-4">TIMESTAMP</th>
                        <th className="py-3 px-4">STATUS</th>
                        <th className="py-3 px-4 text-right">SCORE</th>
                        <th className="py-3 px-6 text-right">DUMP</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#10B981]/15 text-xs">
                      {filtered.map((item) => (
                        <tr
                          key={item._id}
                          onClick={() => navigate(`/report/${item._id}`)}
                          className="hover:bg-[#10B981]/10 transition-colors cursor-pointer"
                        >
                          <td className="py-4 px-6">
                            <div className="font-bold text-[#E2FDE9]">{item.role}</div>
                            <div className="text-[10px] text-[#6EE7B7]/60">{item.experience}</div>
                          </td>
                          <td className="py-4 px-4 text-[#22D3EE] whitespace-nowrap">{item.mode}</td>
                          <td className="py-4 px-4 text-[11px] text-[#6EE7B7]/65 tabular-nums whitespace-nowrap">
                            {new Date(item.createdAt).toLocaleDateString()}
                          </td>
                          <td className="py-4 px-4 text-[11px] whitespace-nowrap">
                            <span
                              className={
                                item.status === "completed"
                                  ? "text-[#22C55E] font-semibold"
                                  : "text-[#F59E0B] font-semibold"
                              }
                            >
                              {item.status === "completed" ? "[COMPLETE]" : "[ACTIVE]"}
                            </span>
                          </td>
                          <td className="py-4 px-4 text-right font-bold text-[#E2FDE9] tabular-nums whitespace-nowrap">
                            {typeof item.finalScore === "number" ? `${item.finalScore}/10` : "—"}
                          </td>
                          <td className="py-4 px-6 text-right whitespace-nowrap">
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#22C55E]">
                              <span>OPEN</span>
                              <ArrowRight size={12} />
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </main>

      <Footer />
      <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />
    </div>
  );
}
