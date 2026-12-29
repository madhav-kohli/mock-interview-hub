import React, { useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import { Check, AlertCircle } from "lucide-react";
import type { RootState } from "../redux/store.ts";
import { updateCredits } from "../redux/userSlice.ts";
import { api } from "../services/api.ts";
import { Navbar } from "../components/Navbar.tsx";
import { Footer } from "../components/Footer.tsx";
import { CyberBackground } from "../components/CyberBackground.tsx";
import { AuthModal } from "../components/AuthModal.tsx";

const PLANS: Array<{
  id: "free" | "basic" | "pro";
  name: string;
  audience: string;
  price: string;
  credits: number;
  sessions: number;
  featured?: boolean;
  features: string[];
}> = [
  {
    id: "free",
    name: "STARTER_NODE",
    audience: "Initial recon & dry runs",
    price: "₹0",
    credits: 100,
    sessions: 2,
    features: [
      "100 practice credits (2 full sessions)",
      "Technical and HR question tracks",
      "Speech dictation and text editor",
      "Downloadable PDF evaluation report",
    ],
  },
  {
    id: "basic",
    name: "OPERATOR_PRO",
    audience: "Active interview sprints",
    price: "₹99",
    credits: 300,
    sessions: 6,
    featured: true,
    features: [
      "300 practice credits (6 full sessions)",
      "Both interviewer nodes included",
      "Resume keyword extraction",
      "Full history archive and comparisons",
      "Downloadable PDF evaluation reports",
    ],
  },
  {
    id: "pro",
    name: "CAMPUS_CLUSTER",
    audience: "Extended drills & cohorts",
    price: "₹399",
    credits: 1000,
    sessions: 20,
    features: [
      "1,000 practice credits (20 full sessions)",
      "Unlimited resume parsing runs",
      "Technical, HR & System Design tracks",
      "Evaluator rubric reference included",
    ],
  },
];

export default function Pricing() {
  const dispatch = useDispatch();
  const { userData } = useSelector((state: RootState) => state.user);

  const [processingId, setProcessingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);

  const handleTopUp = async (planId: "free" | "basic" | "pro") => {
    if (!userData) {
      setShowAuthModal(true);
      return;
    }

    setProcessingId(planId);
    setNotice(null);
    try {
      const res = await api.topUpCredits(planId);
      dispatch(updateCredits(res.user.credits));
      setNotice({
        type: "ok",
        text: `[OK] Credited +${res.added} CR from ${res.package}. Balance: ${res.user.credits} CR.`,
      });
    } catch (err) {
      setNotice({
        type: "err",
        text: err instanceof Error ? err.message : "Could not add credits.",
      });
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#040706] text-[#E2FDE9] flex flex-col relative scanlines">
      <CyberBackground rainOpacity={0.2} />
      <Navbar />

      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-14 font-mono">
        <div className="max-w-2xl">
          <p className="text-[11px] text-[#22D3EE] tracking-widest mb-1">// CREDIT_ALLOCATION</p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#E2FDE9] font-sans">
            Compute <span className="text-[#22C55E] text-glow">Credit Packages</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#86EFAC]/75 mt-2 leading-relaxed">
            Each 5-stage simulation consumes 50 CR. Packages are validated strictly against server-side allowlists.
          </p>
        </div>

        {notice && (
          <div
            className={`p-3.5 rounded border text-xs flex items-center gap-2.5 max-w-2xl animate-boot-line ${
              notice.type === "ok"
                ? "bg-[#10B981]/10 border-[#22C55E]/50 text-[#86EFAC]"
                : "bg-[#F43F5E]/10 border-[#F43F5E]/50 text-[#FDA4AF]"
            }`}
          >
            {notice.type === "ok" ? <Check size={15} /> : <AlertCircle size={15} />}
            <span>{notice.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {PLANS.map((plan) => (
            <div
              key={plan.id}
              className={`hud-panel rounded-lg p-6 sm:p-8 flex flex-col justify-between transition-transform hover:-translate-y-1 ${
                plan.featured ? "animate-pulse-border" : ""
              }`}
            >
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-sm font-bold text-[#22C55E] tracking-wider">{plan.name}</h2>
                  {plan.featured && (
                    <span className="text-[10px] font-bold text-[#22D3EE]">[RECOMMENDED]</span>
                  )}
                </div>
                <p className="text-[11px] text-[#6EE7B7]/65 mt-1">{plan.audience}</p>

                <div className="my-6 pb-6 border-b border-[#10B981]/20">
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold text-[#E2FDE9] tabular-nums">
                      {plan.price}
                    </span>
                    <span className="text-[11px] text-[#6EE7B7]/60">one-time</span>
                  </div>
                  <p className="text-xs text-[#22D3EE] mt-1.5 tabular-nums">
                    {plan.credits} CR · {plan.sessions} sessions
                  </p>
                </div>

                <ul className="space-y-3 text-xs text-[#86EFAC]/85 mb-8">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check size={14} className="text-[#22C55E] shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={processingId === plan.id}
                onClick={() => handleTopUp(plan.id)}
                className={`w-full py-2.5 px-4 rounded text-xs font-bold tracking-wider transition-all disabled:opacity-50 cursor-pointer ${
                  plan.featured
                    ? "bg-[#22C55E] hover:bg-[#4ADE80] text-[#040706] glow-green"
                    : "bg-[#040706] hover:bg-[#10B981]/15 border border-[#22C55E]/50 text-[#86EFAC]"
                }`}
              >
                {processingId === plan.id
                  ? "PROCESSING..."
                  : userData
                    ? `ADD_${plan.credits}_CR`
                    : "AUTH_REQUIRED"}
              </button>
            </div>
          ))}
        </div>

        {/* FAQ */}
        <section className="pt-10 border-t border-[#10B981]/20 max-w-3xl space-y-6">
          <h2 className="text-xs font-bold text-[#22D3EE] tracking-widest">// PROTOCOL_FAQ</h2>
          <dl className="divide-y divide-[#10B981]/15 text-xs">
            <div className="py-4 space-y-1">
              <dt className="font-bold text-[#E2FDE9]">
                &gt; How are credit deductions enforced?
              </dt>
              <dd className="text-[#86EFAC]/70 leading-relaxed">
                Balances are checked and deducted exclusively on the Express backend when an authenticated interview session initializes.
              </dd>
            </div>
            <div className="py-4 space-y-1">
              <dt className="font-bold text-[#E2FDE9]">
                &gt; Do evaluators receive sandbox credits?
              </dt>
              <dd className="text-[#86EFAC]/70 leading-relaxed">
                Yes. The sandbox evaluator account includes 750 CR for testing voice prompts, JWT rotation, and PDF exports.
              </dd>
            </div>
            <div className="py-4 space-y-1">
              <dt className="font-bold text-[#E2FDE9]">
                &gt; Can clients spoof package credit amounts?
              </dt>
              <dd className="text-[#86EFAC]/70 leading-relaxed">
                No. Clients submit only an allowlisted package ID; the server computes and grants the exact credit balance.
              </dd>
            </div>
          </dl>
        </section>
      </main>

      <Footer />
      <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />
    </div>
  );
}
