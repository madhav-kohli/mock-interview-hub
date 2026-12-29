import React, { useEffect, useRef, useState } from "react";

const SCRAMBLE = "01#@$%&*/[]{}<>_=+ABCDEF";

interface GlitchTextProps {
  text: string;
  className?: string;
  speed?: number;
}

export const GlitchText: React.FC<GlitchTextProps> = ({ text, className = "", speed = 26 }) => {
  const [display, setDisplay] = useState(text);
  const timerRef = useRef<number | null>(null);

  const runDecode = () => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setDisplay(text);
      return;
    }

    if (timerRef.current) window.clearInterval(timerRef.current);
    let iteration = 0;

    timerRef.current = window.setInterval(() => {
      setDisplay(
        text
          .split("")
          .map((char, idx) => {
            if (char === " ") return " ";
            if (idx < iteration) return text[idx];
            return SCRAMBLE[Math.floor(Math.random() * SCRAMBLE.length)];
          })
          .join("")
      );
      iteration += 0.65;
      if (iteration >= text.length) {
        if (timerRef.current) window.clearInterval(timerRef.current);
        setDisplay(text);
      }
    }, speed);
  };

  useEffect(() => {
    runDecode();
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  return (
    <span className={className} onMouseEnter={runDecode}>
      {display}
    </span>
  );
};
