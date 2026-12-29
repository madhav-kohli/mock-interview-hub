import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, Terminal } from "lucide-react";
import { TeacherRubricModal } from "./TeacherRubricModal.tsx";
import { DeveloperModal } from "./DeveloperModal.tsx";

const TICKER_ITEMS = [
  "HS256_JWT::ACTIVE",
  "SCRYPT_KDF::VERIFIED",
  "TOKEN_ROTATION::ENABLED",
  "WEB_SPEECH_ENGINE::READY",
  "PDF_EXPORT::ONLINE",
  "RBAC_GUARD::STRICT",
];

export const Footer: React.FC = () => {
  const [showRubric, setShowRubric] = useState(false);
  const [showDevModal, setShowDevModal] = useState(false);

  return (
    <>
      <footer className="relative z-10 w-full bg-[#040706]/90 backdrop-blur-md border-t border-[#10B981]/25 text-[#6EE7B7]/70">
        {/* Animated telemetry marquee */}
        <div className="w-full overflow-hidden border-b border-[#10B981]/15 bg-[#070D0A]/80 py-2">
          <div className="flex w-max animate-ticker font-mono text-[11px] tracking-widest text-[#22C55E]/75">
            {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, idx) => (
              <span key={idx} className="mx-6 whitespace-nowrap">
                <span className="text-[#22D3EE] mr-2">//</span>
                {item}
              </span>
            ))}
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-[#10B981]/15">
            <div className="md:col-span-5 space-y-3">
              <div className="flex items-center gap-2.5 text-[#E2FDE9] font-mono font-bold text-base tracking-tight">
                <span className="w-7 h-7 rounded bg-[#07110C] border border-[#22C55E]/50 flex items-center justify-center">
                  <Terminal size={14} className="text-[#22C55E]" />
                </span>
                <span>
                  MockInterview<span className="text-[#22C55E]">Hub</span>
                </span>
              </div>
              <p className="text-xs leading-relaxed max-w-sm text-[#6EE7B7]/65 font-mono">
                Animated technical &amp; behavioral interview terminal with speech recognition, HS256 JWT authentication, token revocation, and PDF scorecard exports.
              </p>
            </div>

            <div className="md:col-span-3 space-y-3 font-mono">
              <h3 className="text-[11px] font-semibold tracking-widest text-[#22D3EE]">
                // ROUTES
              </h3>
              <ul className="space-y-2 text-xs">
                <li>
                  <Link to="/" className="hover:text-[#86EFAC] transition-colors">
                    &gt; /overview
                  </Link>
                </li>
                <li>
                  <Link to="/interview" className="hover:text-[#86EFAC] transition-colors">
                    &gt; /practice-room
                  </Link>
                </li>
                <li>
                  <Link to="/history" className="hover:text-[#86EFAC] transition-colors">
                    &gt; /session-logs
                  </Link>
                </li>
                <li>
                  <Link to="/pricing" className="hover:text-[#86EFAC] transition-colors">
                    &gt; /credit-plans
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-4 space-y-3 font-mono">
              <h3 className="text-[11px] font-semibold tracking-widest text-[#22D3EE]">
                // REPOSITORY_&_SPECS
              </h3>
              <ul className="space-y-2 text-xs">
                <li>
                  <button
                    type="button"
                    onClick={() => setShowRubric(true)}
                    className="hover:text-[#86EFAC] transition-colors cursor-pointer"
                  >
                    &gt; Architecture &amp; project rubric
                  </button>
                </li>
                <li>
                  <a
                    href="https://github.com/madhav-kohli/mock-interview-hub.git"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 hover:text-[#86EFAC] transition-colors"
                  >
                    <span>&gt; madhav-kohli/mock-interview-hub</span>
                    <ExternalLink size={12} />
                  </a>
                </li>
                <li className="text-[11px] text-[#4B6356] pt-1">
                  React 19 · Express · JWT (HS256) · Web Speech · jsPDF
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 font-mono">
            <p className="text-[11px] text-[#4B6356]">
              &copy; {new Date().getFullYear()} MockInterviewHub // ALL_SYSTEMS_NOMINAL
            </p>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowRubric(true)}
                className="px-3.5 py-2 rounded border border-[#10B981]/30 hover:border-[#22D3EE] text-[11px] text-[#86EFAC] transition-colors cursor-pointer"
              >
                RUBRIC.md
              </button>
              <button
                type="button"
                onClick={() => setShowDevModal(true)}
                className="px-4 py-2 rounded bg-[#10B981]/15 hover:bg-[#22C55E] border border-[#22C55E]/60 text-[#86EFAC] hover:text-[#040706] text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap glow-green"
              >
                &gt;_ DEVELOPER_PROFILE
              </button>
            </div>
          </div>
        </div>
      </footer>

      <TeacherRubricModal isOpen={showRubric} onClose={() => setShowRubric(false)} />
      <DeveloperModal isOpen={showDevModal} onClose={() => setShowDevModal(false)} />
    </>
  );
};
