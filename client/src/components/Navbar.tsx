import React, { useState, useRef, useEffect } from "react";
import { useSelector, useDispatch } from "react-redux";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  ChevronDown,
  LogOut,
  ShieldCheck,
  History,
  CreditCard,
  Menu,
  X,
  Terminal,
} from "lucide-react";
import type { RootState } from "../redux/store.ts";
import { clearSession } from "../redux/userSlice.ts";
import { api } from "../services/api.ts";
import { AuthModal } from "./AuthModal.tsx";
import { SessionModal } from "./SessionModal.tsx";

const NAV_LINKS = [
  { to: "/", label: "HOME" },
  { to: "/interview", label: "PRACTICE" },
  { to: "/history", label: "HISTORY" },
  { to: "/pricing", label: "CREDITS" },
];

export const Navbar: React.FC = () => {
  const { userData } = useSelector((state: RootState) => state.user);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showSessionModal, setShowSessionModal] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const handleSignOut = async () => {
    await api.logout();
    dispatch(clearSession());
    setShowDropdown(false);
    navigate("/");
  };

  return (
    <>
      <header className="sticky top-0 z-50 w-full bg-[#040706]/85 backdrop-blur-md border-b border-[#10B981]/25 shadow-[0_6px_30px_-14px_rgba(16,185,129,0.35)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Cyber Wordmark */}
          <Link
            to="/"
            className="flex items-center gap-2.5 text-base sm:text-lg font-bold tracking-tight text-[#E2FDE9] whitespace-nowrap shrink-0 group"
          >
            <span className="w-8 h-8 rounded bg-[#07110C] border border-[#22C55E]/60 flex items-center justify-center shadow-[0_0_12px_rgba(34,197,94,0.3)] group-hover:shadow-[0_0_20px_rgba(34,197,94,0.6)] transition-shadow">
              <Terminal size={16} className="text-[#22C55E]" />
            </span>
            <span className="font-mono">
              <span className="text-[#E2FDE9] group-hover:text-white transition-colors">
                MockInterview
              </span>
              <span className="text-[#22C55E] text-glow">Hub</span>
              <span className="text-[#22C55E] cursor-blink ml-0.5">_</span>
            </span>
          </Link>

          {/* Zone 2: Terminal Navigation */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Primary">
            {NAV_LINKS.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`px-3.5 py-2 font-mono text-xs tracking-wider border-b-2 transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? "border-[#22C55E] text-[#86EFAC] bg-[#10B981]/10 text-glow"
                      : "border-transparent text-[#6EE7B7]/65 hover:text-[#E2FDE9] hover:bg-[#10B981]/5"
                  }`}
                >
                  <span className={active ? "text-[#22C55E] mr-1" : "opacity-40 mr-1"}>./</span>
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: Auth Control */}
          <div className="flex items-center gap-2 shrink-0">
            {userData ? (
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setShowDropdown((prev) => !prev)}
                  className="flex items-center gap-2 px-3 py-1.5 rounded bg-[#07110C] border border-[#22C55E]/40 hover:border-[#22D3EE] transition-all text-xs font-mono text-[#E2FDE9] cursor-pointer whitespace-nowrap shrink-0 shadow-[0_0_12px_rgba(16,185,129,0.18)]"
                >
                  <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-pulse" />
                  <span className="hidden sm:inline max-w-[130px] truncate text-[#86EFAC]">
                    {userData.name}
                  </span>
                  <span className="text-[#22D3EE] tabular-nums">{userData.credits}CR</span>
                  <ChevronDown size={13} className="text-[#6EE7B7]/70" />
                </button>

                {showDropdown && (
                  <div className="absolute right-0 mt-2 w-64 rounded bg-[#060C09]/95 backdrop-blur-md border border-[#22C55E]/40 shadow-[0_14px_40px_rgba(0,0,0,0.85),0_0_24px_rgba(16,185,129,0.2)] py-1.5 z-50 font-mono">
                    <div className="px-4 py-3 border-b border-[#10B981]/20">
                      <p className="text-xs font-semibold text-[#E2FDE9] truncate">
                        {userData.name}
                      </p>
                      <p className="text-[11px] text-[#6EE7B7]/60 truncate">{userData.email}</p>
                      <div className="mt-2.5 flex items-center justify-between text-[11px]">
                        <span className="text-[#22D3EE]">ROLE::{userData.role.toUpperCase()}</span>
                        <span className="text-[#86EFAC] tabular-nums">
                          {userData.credits} CR
                        </span>
                      </div>
                    </div>

                    <div className="py-1">
                      <button
                        type="button"
                        onClick={() => {
                          setShowDropdown(false);
                          setShowSessionModal(true);
                        }}
                        className="w-full px-4 py-2 text-left text-[11px] text-[#E2FDE9] hover:bg-[#10B981]/15 flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <ShieldCheck size={14} className="text-[#22C55E]" />
                        <span>JWT_SESSION_INSPECT</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowDropdown(false);
                          navigate("/history");
                        }}
                        className="w-full px-4 py-2 text-left text-[11px] text-[#E2FDE9] hover:bg-[#10B981]/15 flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <History size={14} className="text-[#22D3EE]" />
                        <span>SESSION_LOGS</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowDropdown(false);
                          navigate("/pricing");
                        }}
                        className="w-full px-4 py-2 text-left text-[11px] text-[#E2FDE9] hover:bg-[#10B981]/15 flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <CreditCard size={14} className="text-[#22D3EE]" />
                        <span>CREDIT_MODULES</span>
                      </button>
                    </div>

                    <div className="border-t border-[#10B981]/20 pt-1">
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="w-full px-4 py-2 text-left text-[11px] text-[#FB7185] hover:bg-[#F43F5E]/15 flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <LogOut size={14} />
                        <span>REVOKE_&_DISCONNECT</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="px-4 py-2 rounded bg-[#10B981]/15 hover:bg-[#22C55E] border border-[#22C55E]/70 text-[#86EFAC] hover:text-[#040706] font-mono text-xs font-semibold tracking-wider transition-all whitespace-nowrap shrink-0 cursor-pointer glow-green"
              >
                &gt;_ AUTH_LOGIN
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 rounded border border-[#10B981]/30 text-[#86EFAC] hover:bg-[#10B981]/10 cursor-pointer"
            >
              {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <nav
            className="md:hidden border-t border-[#10B981]/25 bg-[#040706]/95 px-4 py-3 space-y-1 font-mono"
            aria-label="Mobile"
          >
            {NAV_LINKS.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`block px-3 py-2.5 rounded text-xs tracking-wider ${
                    active
                      ? "bg-[#10B981]/15 text-[#86EFAC] border-l-2 border-[#22C55E]"
                      : "text-[#6EE7B7]/70 hover:bg-[#10B981]/10 hover:text-[#E2FDE9]"
                  }`}
                >
                  ./{item.label}
                </Link>
              );
            })}
          </nav>
        )}
      </header>

      <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />
      <SessionModal isOpen={showSessionModal} onClose={() => setShowSessionModal(false)} />
    </>
  );
};
