import { motion, type Variants } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { getCurrentLang, subscribeLang, type AppLang } from "./i18n/langState";

export const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const staggerContainer = (stagger = 0.07, delay = 0.05): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren: stagger, delayChildren: delay } },
});

export const containerVariants: Variants = staggerContainer();

export const itemVariants: Variants = {
  hidden: { opacity: 0, y: 14, scale: 0.98, filter: "blur(8px)" },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    filter: "blur(0px)",
    transition: { duration: 0.55, ease: EASE },
  },
};

export const rowVariants: Variants = {
  hidden: { opacity: 0, y: 6 },
  show: (i: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.35,
      delay: 0.15 + Math.min(i, 12) * 0.025,
      ease: EASE,
    },
  }),
};

export function Stagger({
  children,
  className = "space-y-4",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      exit={{
        opacity: 0,
        y: -8,
        filter: "blur(6px)",
        transition: { duration: 0.25, ease: EASE },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function Item({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div variants={itemVariants} className={className}>
      {children}
    </motion.div>
  );
}

export function NumberTicker({
  value,
  decimals = 0,
  prefix = "",
  suffix = "",
  duration = 1000,
}: {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
}) {
  const [display, setDisplay] = useState(0);
  const [lang, setLang] = useState<AppLang>(() => getCurrentLang());
  const raf = useRef<number | undefined>(undefined);
  const fromRef = useRef(0);

  useEffect(() => {
    return subscribeLang((next) => setLang(next));
  }, []);

  useEffect(() => {
    const from = fromRef.current;
    const start = performance.now();

    const tick = (now: number) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      const current = from + (value - from) * eased;
      fromRef.current = current;
      setDisplay(current);
      if (t < 1) raf.current = requestAnimationFrame(tick);
    };

    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [value, duration]);

  const locale = lang === "bn" ? "bn-BD" : "en-US";

  return (
    <span style={{ fontVariantNumeric: "tabular-nums lining-nums" }}>
      {prefix}
      {display.toLocaleString(locale, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
      {suffix}
    </span>
  );
}

export function AnimatedBars({
  data,
  height = 180,
  className,
  barClassName,
  barColor,
}: {
  data: number[];
  height?: number;
  className?: string;
  barClassName?: string;
  barColor?: string;
}) {
  const max = Math.max(...data, 1);
  return (
    <div
      className={className}
      style={{ display: "flex", alignItems: "flex-end", gap: 6, height }}
    >
      {data.map((v, i) => (
        <motion.div
          key={i}
          className={barClassName}
          initial={{ scaleY: 0 }}
          animate={{ scaleY: 1 }}
          transition={{ duration: 0.6, delay: 0.25 + i * 0.03, ease: EASE }}
          style={{
            height: `${(v / max) * 100}%`,
            flex: 1,
            transformOrigin: "bottom",
            borderRadius: 999,
            background: barColor,
          }}
        />
      ))}
    </div>
  );
}

export function AnimatedProgress({
  value,
  delay = 0.3,
  className,
  barClassName,
  barColor,
}: {
  value: number;
  delay?: number;
  className?: string;
  barClassName?: string;
  barColor?: string;
}) {
  return (
    <div className={className} style={{ overflow: "hidden" }}>
      <motion.div
        className={barClassName}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: Math.min(Math.max(value, 0), 100) / 100 }}
        transition={{ duration: 0.9, delay, ease: EASE }}
        style={{
          width: "100%",
          height: "100%",
          transformOrigin: "left",
          background: barColor,
        }}
      />
    </div>
  );
}
