import React, { useState } from "react";
import { X, Mail, Phone, Github, Linkedin, Maximize2 } from "lucide-react";

interface DeveloperModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DeveloperModal: React.FC<DeveloperModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<"skills" | "experience" | "achievements">("skills");
  const [isZoomed, setIsZoomed] = useState(false);

  if (!isOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto"
        onClick={onClose}
      >
        <div
          className="relative w-full max-w-4xl hud-panel rounded-lg p-6 sm:p-8 text-[#E2FDE9] font-mono max-h-[92vh] overflow-y-auto animate-pulse-border"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close developer dialog"
            className="absolute top-5 right-5 p-2 rounded text-[#6EE7B7]/70 hover:text-[#22C55E] hover:bg-[#10B981]/10 transition-colors cursor-pointer z-10"
          >
            <X size={18} />
          </button>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            {/* Preserved untouched original photo */}
            <div className="md:col-span-5 flex flex-col items-center">
              <div
                onClick={() => setIsZoomed(true)}
                className="relative rounded-lg overflow-hidden border border-[#22C55E]/60 bg-[#040706] aspect-[3/4] w-full max-w-[300px] cursor-pointer group shadow-[0_0_24px_rgba(34,197,94,0.2)]"
                title="Click to view full photo"
              >
                <img
                  src="/developer-madhav.jpg"
                  alt="Madhav Kohli"
                  className="w-full h-full object-cover object-top"
                />
                <span className="absolute top-3 right-3 p-2 rounded bg-black/75 border border-[#22C55E]/40 text-[#22C55E]">
                  <Maximize2 size={14} />
                </span>
              </div>
              <span className="text-[11px] text-[#6EE7B7]/65 mt-2">
                // click_photo_to_enlarge
              </span>
            </div>

            {/* Details */}
            <div className="md:col-span-7 space-y-6">
              <div>
                <p className="text-[11px] text-[#22D3EE] tracking-widest mb-1">
                  // FULL_STACK_&amp;_BACKEND_DEVELOPER
                </p>
                <h2 className="text-3xl font-bold tracking-tight text-[#E2FDE9] font-sans">
                  Madhav <span className="text-[#22C55E] text-glow">Kohli</span>
                </h2>
                <p className="text-xs text-[#86EFAC]/75 leading-relaxed mt-2">
                  Focused on scalable backend services, RESTful APIs with JWT authentication, responsive React frontends, and practical web engineering.
                </p>
              </div>

              {/* Tabs */}
              <div className="flex items-center gap-1 p-1 bg-[#040706] border border-[#10B981]/25 rounded">
                {(
                  [
                    { id: "skills", label: "SKILLS" },
                    { id: "experience", label: "EXPERIENCE" },
                    { id: "achievements", label: "ACHIEVEMENTS" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex-1 py-2 text-[11px] font-semibold tracking-wider rounded transition-colors cursor-pointer ${
                      activeTab === tab.id
                        ? "bg-[#22C55E] text-[#040706]"
                        : "text-[#6EE7B7]/70 hover:text-[#E2FDE9]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {activeTab === "skills" && (
                <dl className="divide-y divide-[#10B981]/15 text-xs">
                  <div className="py-3">
                    <dt className="text-[10px] text-[#22D3EE] mb-1 tracking-widest">
                      LANGUAGES_&amp;_CORE
                    </dt>
                    <dd className="text-[#E2FDE9]">
                      C++ · JavaScript · DSA · OOP · DBMS · REST APIs · JWT
                    </dd>
                  </div>
                  <div className="py-3">
                    <dt className="text-[10px] text-[#22D3EE] mb-1 tracking-widest">
                      FULL_STACK_&amp;_DB
                    </dt>
                    <dd className="text-[#E2FDE9]">
                      React.js · Tailwind CSS · Node.js · Express.js · MongoDB · Firebase Auth
                    </dd>
                  </div>
                  <div className="py-3">
                    <dt className="text-[10px] text-[#22D3EE] mb-1 tracking-widest">
                      TOOLS_&amp;_PLATFORMS
                    </dt>
                    <dd className="text-[#E2FDE9]">
                      Git · GitHub · Postman · Vite · Render
                    </dd>
                  </div>
                </dl>
              )}

              {activeTab === "experience" && (
                <div className="divide-y divide-[#10B981]/15 text-xs">
                  <div className="py-3.5 space-y-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-bold text-[#E2FDE9]">
                        Backend Web Development Intern
                      </h3>
                      <span className="text-[10px] text-[#22D3EE]">
                        Jun 2026 – Jul 2026
                      </span>
                    </div>
                    <p className="text-[11px] text-[#22C55E]">Nirikshan AI Pvt. Ltd.</p>
                    <p className="text-[11px] text-[#86EFAC]/75 leading-relaxed">
                      Engineered backend services using Node.js, Express.js, and MongoDB following MVC patterns; built RESTful APIs with JWT authentication, RBAC, and middleware.
                    </p>
                  </div>

                  <div className="py-3.5 space-y-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-bold text-[#E2FDE9]">
                        Web Development Intern
                      </h3>
                      <span className="text-[10px] text-[#22D3EE]">
                        Jul 2025 – Aug 2025
                      </span>
                    </div>
                    <p className="text-[11px] text-[#22C55E]">Nirikshan AI Pvt. Ltd.</p>
                    <p className="text-[11px] text-[#86EFAC]/75 leading-relaxed">
                      Built responsive web interfaces with React, HTML, CSS, and JavaScript integrated with Node.js and MongoDB services.
                    </p>
                  </div>

                  <div className="py-3.5 space-y-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-bold text-[#E2FDE9]">
                        Frontend Development Trainee
                      </h3>
                      <span className="text-[10px] text-[#22D3EE]">
                        Jul 2024 – Aug 2024
                      </span>
                    </div>
                    <p className="text-[11px] text-[#6EE7B7]/70">Oops InfoSolutions Pvt. Ltd.</p>
                    <p className="text-[11px] text-[#86EFAC]/75 leading-relaxed">
                      Completed industrial training in responsive frontend engineering and web technologies.
                    </p>
                  </div>
                </div>
              )}

              {activeTab === "achievements" && (
                <div className="divide-y divide-[#10B981]/15 text-xs">
                  <div className="py-3.5">
                    <h3 className="font-bold text-[#E2FDE9]">300+ DSA problems solved</h3>
                    <p className="text-[11px] text-[#86EFAC]/75 mt-1 leading-relaxed">
                      Active problem solver across LeetCode, GeeksforGeeks, and Codeforces focusing on trees, graphs, and dynamic programming.
                    </p>
                  </div>
                  <div className="py-3.5">
                    <h3 className="font-bold text-[#E2FDE9]">
                      Smart India Hackathon (SIH) 2025 Qualifier
                    </h3>
                    <p className="text-[11px] text-[#86EFAC]/75 mt-1">
                      Internal round qualifier for project MindMitra.
                    </p>
                  </div>
                  <div className="py-3.5">
                    <h3 className="font-bold text-[#E2FDE9]">
                      Smart India Hackathon (SIH) 2024 Qualifier
                    </h3>
                    <p className="text-[11px] text-[#86EFAC]/75 mt-1">
                      Internal round qualifier for project GreenCure.
                    </p>
                  </div>
                </div>
              )}

              {/* Contact */}
              <div className="pt-4 border-t border-[#10B981]/20 flex flex-wrap items-center justify-between gap-4 text-[11px]">
                <div className="flex flex-wrap items-center gap-4 text-[#86EFAC]/80">
                  <a
                    href="mailto:madhavkohli127@gmail.com"
                    className="inline-flex items-center gap-1.5 hover:text-[#22C55E] transition-colors"
                  >
                    <Mail size={13} />
                    <span>madhavkohli127@gmail.com</span>
                  </a>
                  <a
                    href="tel:+917027390494"
                    className="inline-flex items-center gap-1.5 hover:text-[#22C55E] transition-colors"
                  >
                    <Phone size={13} />
                    <span>+91 7027390494</span>
                  </a>
                </div>

                <div className="flex items-center gap-3">
                  <a
                    href="https://github.com/madhav-kohli"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#22D3EE] hover:text-[#67E8F9] font-semibold transition-colors"
                  >
                    <Github size={13} />
                    <span>GitHub</span>
                  </a>
                  <a
                    href="https://www.linkedin.com/in/madhav-kohli-b40478284/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#22D3EE] hover:text-[#67E8F9] font-semibold transition-colors"
                  >
                    <Linkedin size={13} />
                    <span>LinkedIn</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {isZoomed && (
        <div
          onClick={() => setIsZoomed(false)}
          className="fixed inset-0 z-[130] bg-black/95 flex items-center justify-center p-4 cursor-pointer"
        >
          <div className="relative max-w-2xl max-h-[90vh]">
            <button
              type="button"
              onClick={() => setIsZoomed(false)}
              aria-label="Close enlarged photo"
              className="absolute top-3 right-3 p-2 rounded-full bg-black/80 border border-[#22C55E]/50 text-[#22C55E] cursor-pointer"
            >
              <X size={18} />
            </button>
            <img
              src="/developer-madhav.jpg"
              alt="Madhav Kohli"
              className="w-full h-full object-contain max-h-[85vh] rounded-lg"
            />
          </div>
        </div>
      )}
    </>
  );
};
