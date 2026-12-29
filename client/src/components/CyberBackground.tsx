import React from "react";
import { MatrixRain } from "./MatrixRain.tsx";

interface CyberBackgroundProps {
  rainOpacity?: number;
}

export const CyberBackground: React.FC<CyberBackgroundProps> = ({ rainOpacity = 0.2 }) => {
  return (
    <>
      <MatrixRain opacity={rainOpacity} />
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-0 cyber-grid"
      />
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-0 bg-[radial-gradient(circle_at_20%_15%,rgba(16,185,129,0.12),transparent_42%),radial-gradient(circle_at_80%_75%,rgba(6,182,212,0.1),transparent_45%)]"
      />
    </>
  );
};
