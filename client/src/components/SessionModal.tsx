import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { X, RefreshCw, LogOut, ShieldCheck } from "lucide-react";
import type { RootState } from "../redux/store.ts";
import { clearSession, setSession } from "../redux/userSlice.ts";
import { api, getAccessToken } from "../services/api.ts";

interface SessionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SessionModal: React.FC<SessionModalProps> = ({ isOpen, onClose }) => {
  const dispatch = useDispatch();
  const { userData, claims } = useSelector((state: RootState) => state.user);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const id = window.setInterval(() => setNowSec(Math.floor(Date.now() / 1000)), 1000);
    return () => window.clearInterval(id);
  }, [isOpen]);

  if (!isOpen || !userData || !claims) return null;

  const remainingSec = Math.max(0, claims.exp - nowSec);
  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  const formattedTtl = `${mins}m ${String(secs).padStart(2, "0")}s`;

  const rawToken = getAccessToken();
  const tokenPreview = rawToken
    ? `${rawToken.slice(0, 24)}...${rawToken.slice(-14)}`
    : "Cleared";

  const handleRefresh = async () => {
    setIsRefreshing(true);
    setStatusNote(null);
    try {
      const refreshed = await api.refreshSession();
      dispatch(setSession({ user: refreshed.user, claims: refreshed.claims }));
      setStatusNote("[OK] Token rotated. Previous jti revoked server-side.");
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : "Could not refresh session.");
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSignOut = async () => {
    await api.logout();
    dispatch(clearSession());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg hud-panel rounded-lg p-6 sm:p-7 text-[#E2FDE9] font-mono animate-pulse-border"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#10B981]/20">
          <div>
            <div className="flex items-center gap-2 text-[11px] text-[#22C55E] tracking-widest mb-1">
              <ShieldCheck size={14} />
              <span>VERIFIED_JWT_SESSION</span>
            </div>
            <h2 className="text-lg font-bold tracking-tight text-[#E2FDE9] font-sans">
              Session &amp; Token Inspector
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close session panel"
            className="p-2 -mr-2 -mt-2 rounded text-[#6EE7B7]/70 hover:text-[#22C55E] hover:bg-[#10B981]/10 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="py-5 space-y-5">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-xs">
            <div>
              <dt className="text-[10px] text-[#6EE7B7]/60">ACCOUNT</dt>
              <dd className="text-[#E2FDE9] mt-0.5 truncate">{userData.email}</dd>
            </div>
            <div>
              <dt className="text-[10px] text-[#6EE7B7]/60">ROLE_SCOPE</dt>
              <dd className="text-[#22D3EE] mt-0.5">{userData.role.toUpperCase()}</dd>
            </div>
            <div>
              <dt className="text-[10px] text-[#6EE7B7]/60">ALGORITHM</dt>
              <dd className="text-[#E2FDE9] mt-0.5">HS256 (Bearer)</dd>
            </div>
            <div>
              <dt className="text-[10px] text-[#6EE7B7]/60">TTL_REMAINING</dt>
              <dd className="text-[#22C55E] font-bold mt-0.5 tabular-nums text-glow">
                {formattedTtl}
              </dd>
            </div>
          </dl>

          <div className="pt-4 border-t border-[#10B981]/20">
            <div className="flex items-center justify-between text-[10px] text-[#6EE7B7]/60 mb-2">
              <span>BEARER_PREVIEW (RAM_ONLY)</span>
              <span className="text-[#22D3EE] tabular-nums">jti:{claims.jti.slice(0, 8)}</span>
            </div>
            <div className="text-[11px] text-[#86EFAC] bg-[#040706] rounded px-3 py-2.5 border border-[#10B981]/30 break-all">
              {tokenPreview}
            </div>
          </div>

          <div>
            <div className="text-[10px] text-[#6EE7B7]/60 mb-2">DECODED_CLAIMS</div>
            <pre className="text-[11px] leading-relaxed text-[#67E8F9] bg-[#040706] rounded p-3.5 border border-[#06B6D4]/30 overflow-x-auto tabular-nums">
{JSON.stringify(
  {
    sub: claims.sub,
    role: claims.role,
    iss: claims.iss,
    aud: claims.aud,
    iat: new Date(claims.iat * 1000).toISOString(),
    exp: new Date(claims.exp * 1000).toISOString(),
  },
  null,
  2
)}
            </pre>
          </div>

          {statusNote && (
            <p className="text-xs text-[#86EFAC] bg-[#10B981]/10 border border-[#22C55E]/40 rounded px-3.5 py-2.5">
              {statusNote}
            </p>
          )}
        </div>

        <div className="pt-5 border-t border-[#10B981]/20 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={isRefreshing}
            onClick={handleRefresh}
            className="inline-flex items-center gap-2 px-4 py-2 rounded text-[11px] font-semibold text-[#86EFAC] bg-[#10B981]/15 border border-[#22C55E]/50 hover:bg-[#22C55E] hover:text-[#040706] transition-all disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw size={13} className={isRefreshing ? "animate-spin" : ""} />
            {isRefreshing ? "ROTATING..." : "ROTATE_TOKEN"}
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-2 px-4 py-2 rounded text-[11px] font-semibold text-[#FB7185] border border-[#F43F5E]/40 hover:bg-[#F43F5E]/20 transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut size={13} />
            REVOKE_&_EXIT
          </button>
        </div>
      </div>
    </div>
  );
};
