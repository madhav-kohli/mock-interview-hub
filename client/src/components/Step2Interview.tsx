import React, { useState, useEffect, useRef } from "react";
import {
  Mic,
  MicOff,
  RotateCcw,
  Send,
  ArrowRight,
  AlertCircle,
} from "lucide-react";
import { api, type InterviewSession, type QuestionData } from "../services/api.ts";
import Timer from "./Timer.tsx";

const femaleVideo = "/videos/female-ai.mp4";
const maleVideo = "/videos/male-ai.mp4";

interface Step2InterviewProps {
  interviewData: InterviewSession;
  onFinish: (completedSession: InterviewSession) => void;
}

export const Step2Interview: React.FC<Step2InterviewProps> = ({ interviewData, onFinish }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [isMicOn, setIsMicOn] = useState(false);
  const [isAIPlaying, setIsAIPlaying] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [avatarMode, setAvatarMode] = useState<"video" | "portrait">("video");
  const [isVideoLoaded, setIsVideoLoaded] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [inlineNotice, setInlineNotice] = useState<string | null>(null);
  const [feedbackData, setFeedbackData] = useState<{
    feedback: string;
    score: number;
    confidence: number;
    communication: number;
    correctness: number;
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const recognitionRef = useRef<any>(null);

  const questions = interviewData.questions || [];
  const currentQuestion: QuestionData | undefined = questions[currentIndex];

  const isFemaleInterviewer =
    interviewData.mode === "HR" ||
    Boolean(interviewData.interviewer && interviewData.interviewer.toLowerCase().includes("sarah"));
  const videoSource = isFemaleInterviewer ? femaleVideo : maleVideo;
  const avatarPoster = isFemaleInterviewer ? "/female-avatar.jpg" : "/male-avatar.jpg";

  const speakText = (text: string): Promise<void> => {
    return new Promise((resolve) => {
      if (!("speechSynthesis" in window)) {
        resolve();
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      utterance.pitch = isFemaleInterviewer ? 1.04 : 0.96;

      utterance.onstart = () => {
        setIsAIPlaying(true);
        if (videoRef.current && !videoError && avatarMode === "video") {
          videoRef.current.play().catch(() => {});
        }
      };

      utterance.onend = () => {
        setIsAIPlaying(false);
        if (videoRef.current) videoRef.current.pause();
        resolve();
      };

      utterance.onerror = () => {
        setIsAIPlaying(false);
        resolve();
      };

      window.speechSynthesis.speak(utterance);
    });
  };

  useEffect(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.lang = "en-US";
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onresult = (event: any) => {
        let finalChunk = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal) {
            finalChunk += event.results[i][0].transcript;
          }
        }
        if (finalChunk.trim()) {
          setAnswer((prev) =>
            prev.trim() ? `${prev.trim()} ${finalChunk.trim()}` : finalChunk.trim()
          );
        }
      };

      recognition.onerror = () => {
        setIsMicOn(false);
        setInlineNotice("Microphone input stopped or unavailable. You can continue typing below.");
      };

      recognitionRef.current = recognition;
    }

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (!currentQuestion) return;
    setTimeLeft(currentQuestion.timeLimit || 60);
    setAnswer("");
    setFeedbackData(null);
    setInlineNotice(null);

    const prefix =
      currentIndex === 0
        ? `Welcome to your ${interviewData.role} interview. First question: `
        : currentIndex === questions.length - 1
          ? "Final question: "
          : "Next question: ";

    speakText(prefix + currentQuestion.question);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex]);

  useEffect(() => {
    if (feedbackData || isSubmitting) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          handleSubmitAnswer();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feedbackData, currentIndex, isSubmitting]);

  const toggleMic = () => {
    setInlineNotice(null);
    if (!recognitionRef.current) {
      setInlineNotice(
        "Speech recognition is not supported in this browser. Type your response in the editor."
      );
      return;
    }
    if (isMicOn) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      setIsMicOn(false);
    } else {
      try {
        recognitionRef.current.start();
        setIsMicOn(true);
      } catch {
        setInlineNotice("Unable to access microphone. Check browser permissions or type below.");
      }
    }
  };

  const handleSubmitAnswer = async () => {
    if (isSubmitting || !currentQuestion) return;
    if (isMicOn && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      setIsMicOn(false);
    }

    setIsSubmitting(true);
    setInlineNotice(null);
    try {
      const res = await api.submitAnswer({
        interviewId: interviewData._id,
        questionIndex: currentIndex,
        answer: answer.trim() || "No response provided.",
      });
      setFeedbackData(res);
      await speakText(res.feedback);
    } catch (err) {
      setInlineNotice(err instanceof Error ? err.message : "Could not submit answer.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleProceed = async () => {
    if (currentIndex + 1 < questions.length) {
      setCurrentIndex((prev) => prev + 1);
      return;
    }
    setIsSubmitting(true);
    setInlineNotice(null);
    try {
      const completed = await api.finishInterview(interviewData._id);
      onFinish(completed);
    } catch (err) {
      setInlineNotice(err instanceof Error ? err.message : "Could not finalize session.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const wordCount = answer.trim().split(/\s+/).filter(Boolean).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 font-mono">
      {/* Header strip */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-8 border-b border-[#10B981]/25">
        <div>
          <p className="text-[11px] text-[#22D3EE] tracking-widest">
            // LIVE_STREAM · {interviewData.mode.toUpperCase()} · Q{currentIndex + 1}/0{questions.length}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#E2FDE9] font-sans mt-1">
            {interviewData.role}
          </h1>
        </div>
        <div className="text-xs text-[#6EE7B7]/70">
          NODE: <span className="text-[#22C55E] font-semibold">{interviewData.interviewer}</span>
        </div>
      </div>

      {inlineNotice && (
        <div className="mb-6 p-3.5 rounded bg-[#F59E0B]/10 border border-[#F59E0B]/50 text-[#FDE68A] text-xs flex items-center gap-2.5">
          <AlertCircle size={15} className="shrink-0" />
          <span>{inlineNotice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Video Stage & Timer */}
        <div className="lg:col-span-5 space-y-6">
          <div className="relative hud-panel rounded-lg overflow-hidden aspect-[4/3]">
            <img
              src={avatarPoster}
              alt={interviewData.interviewer || "Interviewer"}
              className={`absolute inset-0 w-full h-full object-cover object-top transition-opacity duration-500 ${
                avatarMode === "video" && isVideoLoaded && !videoError ? "opacity-0" : "opacity-100"
              }`}
            />

            {avatarMode === "video" && !videoError && (
              <video
                ref={videoRef}
                src={videoSource}
                poster={avatarPoster}
                loop
                muted
                playsInline
                autoPlay
                onLoadedData={() => setIsVideoLoaded(true)}
                onError={() => {
                  setVideoError(true);
                  setAvatarMode("portrait");
                }}
                className={`w-full h-full object-cover object-top transition-opacity duration-500 ${
                  isVideoLoaded ? "opacity-100" : "opacity-0"
                }`}
              />
            )}

            {/* Laser scan bar over stage */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-transparent via-[#22C55E]/25 to-transparent animate-scan-sweep"
            />

            {/* Live indicator */}
            <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-black/75 border border-[#22C55E]/50 text-[10px] text-[#22C55E] flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-ping" />
              <span>FEED_LIVE</span>
            </div>

            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-4 flex items-end justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-[#E2FDE9]">
                  {interviewData.interviewer?.split("(")[0].trim() || "Interviewer"}
                </div>
                <div className="text-[10px] text-[#22D3EE]">
                  {isAIPlaying ? "TRANSMITTING_AUDIO..." : "AWAITING_RESPONSE"}
                </div>
              </div>

              {isAIPlaying && (
                <div className="flex items-end gap-1 h-5" aria-hidden="true">
                  <span className="w-1 bg-[#22C55E] h-3 animate-wave-1" />
                  <span className="w-1 bg-[#22D3EE] h-5 animate-wave-2" />
                  <span className="w-1 bg-[#22C55E] h-2.5 animate-wave-3" />
                  <span className="w-1 bg-[#22D3EE] h-4 animate-wave-4" />
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() =>
                setAvatarMode((prev) => (prev === "video" ? "portrait" : "video"))
              }
              className="absolute top-3 right-3 px-2.5 py-1 rounded bg-black/75 border border-[#10B981]/40 hover:border-[#22D3EE] text-[#86EFAC] text-[10px] transition-colors cursor-pointer"
            >
              {avatarMode === "video" ? "STILL_CAM" : "VIDEO_CAM"}
            </button>
          </div>

          <div className="hud-panel rounded-lg p-5 flex items-center justify-between gap-4">
            <Timer timeLeft={timeLeft} totalTime={currentQuestion?.timeLimit || 60} />

            <div className="text-right">
              <div className="text-[10px] text-[#6EE7B7]/65 tracking-widest">DIFFICULTY</div>
              <div className="text-xs font-bold text-[#22D3EE] uppercase mt-0.5">
                {currentQuestion?.difficulty}
              </div>
              <button
                type="button"
                onClick={() => currentQuestion && speakText(currentQuestion.question)}
                className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#22C55E] hover:text-[#86EFAC] cursor-pointer"
              >
                <RotateCcw size={12} />
                <span>REPLAY_AUDIO</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right: Active Prompt & Response */}
        <div className="lg:col-span-7 hud-panel rounded-lg divide-y divide-[#10B981]/20">
          <div className="p-6 sm:p-8 space-y-3">
            <div className="flex items-center justify-between text-[11px] text-[#22D3EE] tabular-nums">
              <span>PROMPT_{currentIndex + 1}_OF_{questions.length}</span>
              <span>TARGET::{currentQuestion?.timeLimit}S</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#E2FDE9] leading-snug font-sans">
              <span className="text-[#22C55E] font-mono mr-2">&gt;</span>
              {currentQuestion?.question}
            </h2>
          </div>

          <div className="p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between">
              <label htmlFor="candidate-answer" className="text-[11px] text-[#86EFAC]">
                INPUT_BUFFER {isMicOn ? "· [MIC_RECORDING]" : ""}
              </label>
              <span className="text-[11px] text-[#22D3EE] tabular-nums">
                {wordCount} words
              </span>
            </div>

            <textarea
              id="candidate-answer"
              rows={7}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              disabled={Boolean(feedbackData)}
              placeholder="$ Type your solution or toggle voice capture..."
              className="w-full p-4 rounded bg-[#040706] border border-[#10B981]/35 text-xs text-[#E2FDE9] leading-relaxed placeholder:text-[#4B6356] focus:outline-none focus:border-[#22D3EE] resize-none disabled:opacity-75"
            />

            {!feedbackData ? (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  onClick={toggleMic}
                  className={`px-4 py-2.5 rounded text-xs font-semibold border transition-all inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
                    isMicOn
                      ? "bg-[#F43F5E]/20 border-[#F43F5E] text-[#FDA4AF]"
                      : "bg-[#040706] border-[#10B981]/40 text-[#86EFAC] hover:border-[#22D3EE]"
                  }`}
                >
                  {isMicOn ? <MicOff size={15} /> : <Mic size={15} />}
                  <span>{isMicOn ? "STOP_MIC" : "CAPTURE_VOICE"}</span>
                </button>

                <button
                  type="button"
                  disabled={isSubmitting || !answer.trim()}
                  onClick={handleSubmitAnswer}
                  className="flex-1 py-2.5 px-5 rounded bg-[#22C55E] hover:bg-[#4ADE80] text-[#040706] text-xs font-bold tracking-wider uppercase transition-all disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer glow-green"
                >
                  <Send size={14} />
                  <span>{isSubmitting ? "EVALUATING..." : "TRANSMIT_ANSWER"}</span>
                </button>
              </div>
            ) : (
              <div className="pt-4 border-t border-[#10B981]/20 space-y-5 animate-boot-line">
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="text-xs font-bold text-[#22D3EE] tracking-widest">
                    // EVALUATION_RESULT
                  </h3>
                  <span className="text-xl font-bold text-[#22C55E] tabular-nums text-glow">
                    {feedbackData.score} / 10
                  </span>
                </div>

                <p className="text-xs text-[#E2FDE9]/90 leading-relaxed bg-[#040706] border border-[#10B981]/25 rounded p-4">
                  {feedbackData.feedback}
                </p>

                <div className="grid grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded bg-[#040706] border border-[#10B981]/25">
                    <div className="text-[10px] text-[#6EE7B7]/65">CORRECTNESS</div>
                    <div className="font-bold text-[#22C55E] mt-0.5 tabular-nums">
                      {feedbackData.correctness}/10
                    </div>
                  </div>
                  <div className="p-3 rounded bg-[#040706] border border-[#06B6D4]/25">
                    <div className="text-[10px] text-[#6EE7B7]/65">COMMUNICATION</div>
                    <div className="font-bold text-[#22D3EE] mt-0.5 tabular-nums">
                      {feedbackData.communication}/10
                    </div>
                  </div>
                  <div className="p-3 rounded bg-[#040706] border border-[#10B981]/25">
                    <div className="text-[10px] text-[#6EE7B7]/65">CONFIDENCE</div>
                    <div className="font-bold text-[#22C55E] mt-0.5 tabular-nums">
                      {feedbackData.confidence}/10
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleProceed}
                  className="w-full py-3 px-5 rounded bg-[#22C55E] hover:bg-[#4ADE80] text-[#040706] text-xs font-bold tracking-wider uppercase transition-all inline-flex items-center justify-center gap-2 cursor-pointer glow-green"
                >
                  <span>
                    {currentIndex + 1 < questions.length
                      ? "NEXT_PROMPT"
                      : "COMPILE_FINAL_REPORT"}
                  </span>
                  <ArrowRight size={15} />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Step2Interview;
