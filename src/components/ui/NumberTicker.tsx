"use client";

import { useEffect, useState } from "react";
import { animate } from "framer-motion";

interface NumberTickerProps {
  value: number;
  decimals?: number;
  className?: string;
}

export function NumberTicker({
  value,
  decimals = 1,
  className = "",
}: NumberTickerProps) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const controls = animate(display, value, {
      duration: 0.45,
      ease: "easeOut",
      onUpdate: (latest) => setDisplay(latest),
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <span className={`font-mono tabular-nums ${className}`}>
      {display.toFixed(decimals)}
    </span>
  );
}
