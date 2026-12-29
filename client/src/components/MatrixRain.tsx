import React, { useEffect, useRef } from "react";

const GLYPHS = "01アイウエオカキクケコサシスセソタチツテト#$%&*+-/<>[]{}ABCDEF";

interface MatrixRainProps {
  opacity?: number;
}

export const MatrixRain: React.FC<MatrixRainProps> = ({ opacity = 0.22 }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    let animId = 0;
    const fontSize = 14;
    let columns = 0;
    let drops: number[] = [];

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      columns = Math.floor(canvas.width / fontSize);
      drops = Array.from({ length: columns }, () => Math.floor(Math.random() * -40));
    };

    resize();
    window.addEventListener("resize", resize);

    let lastTime = 0;
    const frameInterval = 55;

    const draw = (time: number) => {
      animId = requestAnimationFrame(draw);
      if (time - lastTime < frameInterval) return;
      lastTime = time;

      ctx.fillStyle = "rgba(4, 7, 6, 0.085)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.font = `${fontSize}px "JetBrains Mono", monospace`;

      for (let i = 0; i < drops.length; i++) {
        const y = drops[i] * fontSize;
        const char = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        const isBrightHead = Math.random() > 0.92;
        const isCyan = i % 9 === 0;

        if (isBrightHead) {
          ctx.fillStyle = "#dcfce7";
        } else if (isCyan) {
          ctx.fillStyle = "#06b6d4";
        } else {
          ctx.fillStyle = "#10b981";
        }

        if (y >= 0) {
          ctx.fillText(char, i * fontSize, y);
        }

        if (y > canvas.height && Math.random() > 0.975) {
          drops[i] = 0;
        }
        drops[i]++;
      }
    };

    animId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0"
      style={{ opacity }}
    />
  );
};
