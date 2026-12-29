import React from "react";

interface TimerProps {
  timeLeft: number;
  totalTime?: number;
}

export const Timer: React.FC<TimerProps> = ({ timeLeft, totalTime = 60 }) => {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(1, Math.max(0, timeLeft / totalTime));
  const strokeDashoffset = circumference - progress * circumference;

  let strokeColor = "#22C55E";
  let textColor = "text-[#22C55E] text-glow";
  let label = "NOMINAL";

  if (timeLeft <= 15) {
    strokeColor = "#F43F5E";
    textColor = "text-[#FB7185]";
    label = "CRITICAL";
  } else if (timeLeft <= 30) {
    strokeColor = "#F59E0B";
    textColor = "text-[#FBBF24]";
    label = "HALF_TTL";
  }

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const formattedTime = `${minutes}:${seconds < 10 ? "0" : ""}${seconds}`;

  return (
    <div className="flex items-center gap-4 font-mono">
      <div className="relative w-20 h-20 flex items-center justify-center shrink-0">
        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 80 80">
          <circle
            cx="40"
            cy="40"
            r={radius}
            stroke="#10B98122"
            strokeWidth="4"
            fill="transparent"
          />
          <circle
            cx="40"
            cy="40"
            r={radius}
            stroke={strokeColor}
            strokeWidth="4"
            fill="transparent"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            style={{ filter: `drop-shadow(0 0 6px ${strokeColor})` }}
            className="transition-all duration-1000 ease-linear"
          />
        </svg>
        <span className={`absolute text-base font-bold tabular-nums ${textColor}`}>
          {formattedTime}
        </span>
      </div>

      <div>
        <div className="text-[10px] text-[#6EE7B7]/65 tracking-widest">TTL_CLOCK</div>
        <div className={`text-xs font-bold mt-0.5 tracking-wider ${textColor}`}>{label}</div>
      </div>
    </div>
  );
};

export default Timer;
