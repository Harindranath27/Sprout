import React from 'react';
import { motion } from 'motion/react';

/**
 * Full Horizontal Sprout Brand Lockup
 * Combines the emblem, the serif wordmark, and the approved tagline
 * "Grow Better Money Habits."
 */
export const SproutBrandLockup: React.FC<{ className?: string }> = ({ className = '' }) => {
  return (
    <div className={`flex items-center select-none ${className}`}>
      <img
        src="/sprout-logo-full.png"
        alt="Sprout — Grow Better Money Habits."
        className="block h-auto w-full max-w-full object-contain"
        draggable={false}
      />
    </div>
  );
};

export const NatureIllustrationHero: React.FC<{ className?: string }> = ({ className = '' }) => {
  return (
    <svg
      viewBox="0 0 280 180"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`ambient-motion select-none pointer-events-none ${className}`}
    >
      {/* Gentle hills */}
      <path
        d="M-20 180 C40 130 110 145 180 170 C220 182 260 175 300 180 Z"
        fill="#DDE8D5"
        fillOpacity="0.45"
      />
      <path
        d="M30 180 C90 145 160 150 240 180 Z"
        fill="#A8BE98"
        fillOpacity="0.3"
      />

      {/* Warm sun in the sky with breathing animation */}
      <motion.circle
        cx="220"
        cy="55"
        r="28"
        fill="#F2D18B"
        fillOpacity="0.55"
        animate={{ scale: [1, 1.035, 1], opacity: [0.55, 0.62, 0.55] }}
        transition={{
          duration: 8,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      />
      <circle cx="220" cy="55" r="18" fill="#F2D18B" fillOpacity="0.85" />

      {/* Stylized organic plants / leaves with living wind sway */}
      <motion.g
        transform="translate(45, 75)"
        animate={{ rotate: [-1, 1.5, -1] }}
        transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
        style={{ transformOrigin: 'bottom center' }}
      >
        <path d="M12 70 C12 50 15 35 18 10" stroke="#456B43" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M18 18 C28 12 36 20 34 32 C26 34 20 28 18 18 Z" fill="#456B43" />
        <path d="M16 35 C6 28 2 38 6 48 C12 48 15 42 16 35 Z" fill="#669164" />
        <circle cx="18" cy="8" r="3" fill="#E9A18E" />
      </motion.g>

      {/* Secondary mini sprout */}
      <motion.g
        transform="translate(105, 105)"
        animate={{ rotate: [0.8, -1.2, 0.8] }}
        transition={{ duration: 9, delay: 0.8, repeat: Infinity, ease: 'easeInOut' }}
        style={{ transformOrigin: 'bottom center' }}
      >
        <path d="M8 48 C8 32 10 24 12 12" stroke="#456B43" strokeWidth="2" strokeLinecap="round" />
        <path d="M12 18 C18 13 24 18 22 26 C17 28 13 24 12 18 Z" fill="#527A50" />
        <path d="M10 28 C4 23 2 30 5 36 C9 36 10 32 10 28 Z" fill="#A8BE98" />
      </motion.g>

    </svg>
  );
};
