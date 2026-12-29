import React from "react";
import { useNavigate } from "react-router-dom";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { Download, RotateCcw, ArrowLeft } from "lucide-react";
import type { InterviewSession } from "../services/api.ts";

interface Step3ReportProps {
  report: InterviewSession;
  onRetake?: () => void;
}

export const Step3Report: React.FC<Step3ReportProps> = ({ report, onRetake }) => {
  const navigate = useNavigate();

  const finalScore = report.finalScore ?? 8.0;
  const confidence = report.confidence ?? 8.0;
  const communication = report.communication ?? 8.0;
  const correctness = report.correctness ?? 8.0;
  const questions = report.questions || [];

  let grade = "A";
  let verdict = "STRONG_READINESS";
  let summary =
    "Solid command of technical concepts and clear delivery. Continue practicing trade-off analysis under strict time limits.";

  if (finalScore >= 8.5) {
    grade = "A+";
    verdict = "EXCEEDS_HIRING_BAR";
    summary =
      "Consistent technical precision, structured reasoning, and concise verbal delivery across difficulty tiers.";
  } else if (finalScore >= 7.0) {
    grade = "B+";
    verdict = "MEETS_EXPECTATIONS";
    summary =
      "Good fundamentals demonstrated. Strengthen answers further by detailing failure modes, metrics, and edge cases.";
  } else {
    grade = "C";
    verdict = "NEEDS_DRILL";
    summary =
      "Revisit core fundamentals and organize answers into clear steps: context, design choice, and trade-offs.";
  }

  const handleDownloadPDF = () => {
    const doc = new jsPDF();
    const margin = 14;

    doc.setFillColor(4, 7, 6);
    doc.rect(0, 0, 210, 34, "F");

    doc.setTextColor(34, 197, 94);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.text("MockInterviewHub — Evaluation Report", margin, 18);

    doc.setFontSize(9.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(134, 239, 172);
    doc.text(
      `Generated ${new Date().toLocaleDateString()} · ${report.role} · ${report.mode} Track`,
      margin,
      26
    );

    let y = 46;
    doc.setTextColor(17, 24, 39);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("Session Overview", margin, y);

    y += 7;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`Role: ${report.role}`, margin, y);
    doc.text(`Experience: ${report.experience}`, margin + 90, y);
    y += 6;
    doc.text(`Interviewer: ${report.interviewer || "Panel Interviewer"}`, margin, y);
    doc.text(`Overall Score: ${finalScore}/10 (Grade ${grade})`, margin + 90, y);
    y += 6;
    doc.text(
      `Correctness: ${correctness}/10   ·   Communication: ${communication}/10   ·   Confidence: ${confidence}/10`,
      margin,
      y
    );

    y += 10;
    doc.setTextColor(17, 24, 39);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("Summary Note", margin, y);
    y += 6;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(55, 65, 81);
    doc.text(doc.splitTextToSize(summary, 182), margin, y);

    autoTable(doc, {
      startY: y + 14,
      margin: { left: margin, right: margin },
      head: [["#", "Question", "Score", "Feedback"]],
      body: questions.map((q, idx) => [
        `${idx + 1}`,
        q.question,
        `${q.score ?? 8}/10`,
        q.feedback || "Solid response.",
      ]),
      styles: { fontSize: 8.5, cellPadding: 4, valign: "top", textColor: [30, 41, 59] },
      headStyles: { fillColor: [16, 185, 129], textColor: 255, fontStyle: "bold" },
      columnStyles: {
        0: { cellWidth: 10, halign: "center" },
        1: { cellWidth: 74 },
        2: { cellWidth: 20, halign: "center" },
        3: { cellWidth: 78 },
      },
      alternateRowStyles: { fillColor: [240, 253, 244] },
    });

    doc.save(`MockInterviewHub_Report_${report.role.replace(/\s+/g, "_")}.pdf`);
  };

  const radius = 44;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 space-y-10 font-mono">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#10B981]/25">
        <div>
          <p className="text-[11px] text-[#22D3EE] tracking-widest">
            // DEBRIEF_REPORT · {report.mode.toUpperCase()} · {new Date(report.createdAt).toLocaleDateString()}
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#E2FDE9] font-sans mt-1">
            {report.role}
          </h1>
          <p className="text-xs text-[#6EE7B7]/70 mt-1">
            {report.experience} · {report.interviewer}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate("/history")}
            className="px-4 py-2 rounded border border-[#10B981]/35 hover:border-[#22D3EE] text-[11px] font-semibold text-[#86EFAC] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>LOGS</span>
          </button>
          <button
            type="button"
            onClick={() => (onRetake ? onRetake() : navigate("/interview"))}
            className="px-4 py-2 rounded border border-[#10B981]/35 hover:border-[#22D3EE] text-[11px] font-semibold text-[#86EFAC] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RotateCcw size={14} />
            <span>NEW_RUN</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadPDF}
            className="px-4 py-2 rounded bg-[#22C55E] hover:bg-[#4ADE80] text-[#040706] text-[11px] font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer glow-green"
          >
            <Download size={14} />
            <span>EXPORT_PDF</span>
          </button>
        </div>
      </div>

      {/* Overview row */}
      <div className="hud-panel rounded-lg p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-center animate-pulse-border">
        <div className="md:col-span-3 flex items-center gap-5 md:flex-col md:text-center">
          <div className="relative w-28 h-28 flex items-center justify-center shrink-0">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 112 112">
              <circle cx="56" cy="56" r={radius} stroke="#10B98122" strokeWidth="6" fill="none" />
              <circle
                cx="56"
                cy="56"
                r={radius}
                stroke="#22C55E"
                strokeWidth="6"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={circumference * (1 - finalScore / 10)}
                strokeLinecap="round"
                style={{ filter: "drop-shadow(0 0 8px #22C55E)" }}
              />
            </svg>
            <div className="absolute flex flex-col items-center">
              <span className="text-2xl font-bold text-[#22C55E] tabular-nums text-glow">
                {finalScore}
              </span>
              <span className="text-[10px] text-[#6EE7B7]/65">/10</span>
            </div>
          </div>
          <div>
            <div className="text-xs font-bold text-[#22D3EE] tracking-wider">{verdict}</div>
            <div className="text-[11px] text-[#86EFAC] mt-0.5">GRADE::{grade}</div>
          </div>
        </div>

        <div className="md:col-span-5 space-y-4">
          {[
            { label: "TECHNICAL_CORRECTNESS", value: correctness, bar: "bg-[#22C55E]" },
            { label: "COMMUNICATION_CLARITY", value: communication, bar: "bg-[#22D3EE]" },
            { label: "CONFIDENCE_PACING", value: confidence, bar: "bg-[#10B981]" },
          ].map((metric) => (
            <div key={metric.label} className="space-y-1.5">
              <div className="flex justify-between text-[11px]">
                <span className="text-[#86EFAC]/80">{metric.label}</span>
                <span className="font-bold text-[#E2FDE9] tabular-nums">
                  {metric.value}/10
                </span>
              </div>
              <div className="h-2 w-full rounded bg-[#040706] border border-[#10B981]/20 overflow-hidden">
                <div
                  className={`h-full rounded ${metric.bar} shadow-[0_0_12px_rgba(34,197,94,0.6)] transition-all duration-700`}
                  style={{ width: `${metric.value * 10}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="md:col-span-4 md:pl-8 md:border-l border-[#10B981]/20 space-y-2">
          <h2 className="text-[11px] font-bold text-[#22D3EE] tracking-widest">// EVALUATOR_NOTE</h2>
          <p className="text-xs text-[#86EFAC]/80 leading-relaxed">{summary}</p>
        </div>
      </div>

      {/* Question Breakdown */}
      <section className="hud-panel rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#10B981]/20 flex items-center justify-between bg-[#040706]/60">
          <h2 className="text-xs font-bold text-[#22C55E] tracking-widest">
            &gt; QUESTION_TRACE_DUMP
          </h2>
          <span className="text-[11px] text-[#22D3EE] tabular-nums">
            {questions.length} ENTRIES
          </span>
        </div>

        <div className="divide-y divide-[#10B981]/15">
          {questions.map((q, idx) => (
            <article key={idx} className="p-6 sm:p-8 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                <div className="text-[11px] text-[#22D3EE] uppercase">
                  Q0{idx + 1} · {q.difficulty}_DIFFICULTY
                </div>
                <div className="text-sm font-bold text-[#22C55E] tabular-nums text-glow">
                  {q.score ?? 8}/10
                </div>
              </div>

              <h3 className="text-base font-bold text-[#E2FDE9] leading-snug font-sans">
                {q.question}
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-1 text-xs">
                <div className="p-4 rounded bg-[#040706] border border-[#10B981]/20">
                  <div className="text-[10px] text-[#6EE7B7]/65 mb-1.5">RECORDED_INPUT</div>
                  <p className="text-[#E2FDE9]/85 leading-relaxed">
                    {q.answer || "No response recorded."}
                  </p>
                </div>
                <div className="p-4 rounded bg-[#040706] border border-[#06B6D4]/25">
                  <div className="text-[10px] text-[#22D3EE] mb-1.5">EVALUATOR_OUTPUT</div>
                  <p className="text-[#86EFAC]/85 leading-relaxed">
                    {q.feedback || "Clear foundational answer."}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};

export default Step3Report;
