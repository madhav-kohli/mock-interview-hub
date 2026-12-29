import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { Loader2, AlertCircle } from "lucide-react";
import type { RootState } from "../redux/store.ts";
import { Navbar } from "../components/Navbar.tsx";
import { Footer } from "../components/Footer.tsx";
import { CyberBackground } from "../components/CyberBackground.tsx";
import { AuthModal } from "../components/AuthModal.tsx";
import { Step3Report } from "../components/Step3Report.tsx";
import { api, type InterviewSession } from "../services/api.ts";

export default function InterviewReport() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { userData } = useSelector((state: RootState) => state.user);

  const [report, setReport] = useState<InterviewSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAuthModal, setShowAuthModal] = useState(false);

  useEffect(() => {
    if (!id || !userData) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    api
      .getReport(id)
      .then((data) => {
        if (active) setReport(data);
      })
      .catch(() => {
        if (active) setReport(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, userData]);

  return (
    <div className="min-h-screen bg-[#040706] text-[#E2FDE9] flex flex-col relative scanlines">
      <CyberBackground rainOpacity={0.18} />
      <Navbar />

      <main className="relative z-10 flex-1 font-mono">
        {!userData ? (
          <div className="max-w-md mx-auto my-20 p-8 hud-panel rounded-lg text-center">
            <h1 className="text-lg font-bold text-[#E2FDE9] font-sans">AUTH_REQUIRED</h1>
            <p className="text-xs text-[#86EFAC]/70 mt-2 mb-6">
              Authenticate with your JWT account to inspect this evaluation dump.
            </p>
            <button
              type="button"
              onClick={() => setShowAuthModal(true)}
              className="px-5 py-2.5 rounded bg-[#22C55E] hover:bg-[#4ADE80] text-[#040706] text-xs font-bold cursor-pointer glow-green"
            >
              &gt;_ SIGN_IN
            </button>
          </div>
        ) : loading ? (
          <div className="min-h-[55vh] flex flex-col items-center justify-center text-[#6EE7B7]">
            <Loader2 className="w-6 h-6 animate-spin text-[#22C55E] mb-3" />
            <p className="text-xs tracking-widest">DECRYPTING_REPORT...</p>
          </div>
        ) : report ? (
          <Step3Report report={report} />
        ) : (
          <div className="max-w-md mx-auto my-20 p-8 hud-panel rounded-lg text-center">
            <AlertCircle className="w-8 h-8 text-[#F59E0B] mx-auto mb-3" />
            <h1 className="text-lg font-bold text-[#E2FDE9] font-sans">404_REPORT_NOT_FOUND</h1>
            <p className="text-xs text-[#86EFAC]/70 mt-2 mb-6">
              This session does not exist or belongs to a different operator.
            </p>
            <button
              type="button"
              onClick={() => navigate("/history")}
              className="px-5 py-2.5 rounded bg-[#22C55E] hover:bg-[#4ADE80] text-[#040706] text-xs font-bold cursor-pointer glow-green"
            >
              &lt;- BACK_TO_LOGS
            </button>
          </div>
        )}
      </main>

      <Footer />
      <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />
    </div>
  );
}
