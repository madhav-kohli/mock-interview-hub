import React from "react";
import { X } from "lucide-react";

interface TeacherRubricModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const TeacherRubricModal: React.FC<TeacherRubricModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl hud-panel rounded-lg p-6 sm:p-8 text-[#E2FDE9] font-mono max-h-[90vh] overflow-y-auto animate-pulse-border"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close rubric dialog"
          className="absolute top-5 right-5 p-2 rounded text-[#6EE7B7]/70 hover:text-[#22C55E] hover:bg-[#10B981]/10 transition-colors cursor-pointer"
        >
          <X size={18} />
        </button>

        <div className="pb-5 border-b border-[#10B981]/20">
          <p className="text-[11px] text-[#22D3EE] tracking-widest mb-1">// SYSTEM_DOSSIER</p>
          <h2 className="text-xl font-bold tracking-tight text-[#E2FDE9] font-sans">
            MockInterviewHub Architecture &amp; Rubric
          </h2>
        </div>

        <div className="py-6 space-y-6 text-xs text-[#86EFAC]/80 leading-relaxed">
          <p>
            MockInterviewHub is a full-stack interview simulator combining a React 19 cyber-terminal UI, an Express TypeScript REST server, HS256 JWT authentication, Web Speech recognition/synthesis, and automated PDF evaluation exports.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
            <div className="p-4 rounded bg-[#040706] border border-[#10B981]/25 space-y-2">
              <h3 className="text-[11px] font-bold text-[#22C55E] tracking-widest">&gt; FRONTEND</h3>
              <ul className="space-y-1.5 text-[11px] text-[#86EFAC]/75">
                <li>· React 19, TypeScript, Vite 8</li>
                <li>· Tailwind CSS v4 cyber theme</li>
                <li>· MatrixRain canvas &amp; GlitchText FX</li>
                <li>· Redux Toolkit in-memory auth state</li>
                <li>· Web Speech API &amp; jsPDF autoTable</li>
              </ul>
            </div>

            <div className="p-4 rounded bg-[#040706] border border-[#06B6D4]/25 space-y-2">
              <h3 className="text-[11px] font-bold text-[#22D3EE] tracking-widest">&gt; BACKEND_SEC</h3>
              <ul className="space-y-1.5 text-[11px] text-[#86EFAC]/75">
                <li>· Express REST API + Vite middleware</li>
                <li>· HS256 JWT with iss/aud validation</li>
                <li>· scrypt KDF &amp; timing-safe compare</li>
                <li>· Bearer token rotation &amp; revocation</li>
                <li>· Strict per-user ownership checks</li>
              </ul>
            </div>
          </div>

          <div className="pt-5 border-t border-[#10B981]/20 space-y-2">
            <h3 className="text-[11px] font-bold text-[#22C55E] tracking-widest">
              // PROTECTED_ENDPOINTS
            </h3>
            <ul className="bg-[#040706] border border-[#10B981]/25 rounded p-4 text-[11px] text-[#67E8F9] space-y-1">
              <li>POST /api/auth/register, /login, /demo, /refresh, /logout</li>
              <li>GET  /api/auth/me</li>
              <li>POST /api/resumes/analyze</li>
              <li>GET  /api/interviews, GET /api/interviews/:id</li>
              <li>POST /api/interviews, /:id/answers, /:id/finish</li>
              <li>POST /api/credits/topup</li>
            </ul>
          </div>
        </div>

        <div className="pt-4 border-t border-[#10B981]/20 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded bg-[#22C55E] hover:bg-[#4ADE80] text-[#040706] text-xs font-bold transition-all cursor-pointer glow-green"
          >
            CLOSE_DOSSIER
          </button>
        </div>
      </div>
    </div>
  );
};
