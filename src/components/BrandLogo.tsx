import React from 'react';

interface LogoProps {
  className?: string;
  size?: number;
}

export const SproutLogo: React.FC<LogoProps> = ({ className = '', size = 36 }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`flex-shrink-0 ${className}`}
    >
      {/* Soft circular ground background */}
      <circle cx="22" cy="22" r="21" fill="#DDE8D5" />
      {/* Mound / Soil mound */}
      <ellipse cx="22" cy="35" rx="14" ry="4.5" fill="#C9D9BE" />
      
      {/* Stem */}
      <path
        d="M22 35.5 C22 28 20.5 21 21.5 13"
        stroke="#26352B"
        strokeWidth="2.5"
        strokeLinecap="round"
      />

      {/* Primary Leaf (Right) */}
      <path
        d="M21.5 18 C26.5 15.5 33 17 33 24 C28 26 22 22.5 21.5 18 Z"
        fill="#456B43"
      />
      
      {/* Secondary Leaf (Left - soft accent) */}
      <path
        d="M21 23 C16 20.5 10 23.5 11 29.5 C16 31 20.5 27 21 23 Z"
        fill="#669164"
      />

      {/* Tiny dewdrop / growth point */}
      <circle cx="21.5" cy="12" r="2" fill="#E9A18E" />
    </svg>
  );
};

export const NatureIllustrationHero: React.FC<{ className?: string }> = ({ className = '' }) => {
  return (
    <svg
      viewBox="0 0 280 180"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`select-none pointer-events-none ${className}`}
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
      
      {/* Warm sun in the sky */}
      <circle cx="220" cy="55" r="28" fill="#F2D18B" fillOpacity="0.55" />
      <circle cx="220" cy="55" r="18" fill="#F2D18B" fillOpacity="0.85" />

      {/* Stylized organic plants / leaves */}
      <g transform="translate(45, 75)">
        <path d="M12 70 C12 50 15 35 18 10" stroke="#456B43" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M18 18 C28 12 36 20 34 32 C26 34 20 28 18 18 Z" fill="#456B43" />
        <path d="M16 35 C6 28 2 38 6 48 C12 48 15 42 16 35 Z" fill="#669164" />
        <circle cx="18" cy="8" r="3" fill="#E9A18E" />
      </g>

      {/* Secondary mini sprout */}
      <g transform="translate(105, 105)">
        <path d="M8 48 C8 32 10 24 12 12" stroke="#456B43" strokeWidth="2" strokeLinecap="round" />
        <path d="M12 18 C18 13 24 18 22 26 C17 28 13 24 12 18 Z" fill="#527A50" />
        <path d="M10 28 C4 23 2 30 5 36 C9 36 10 32 10 28 Z" fill="#A8BE98" />
      </g>

      {/* Floating gentle seeds / pollen */}
      <circle cx="150" cy="45" r="2.5" fill="#E9A18E" fillOpacity="0.7" />
      <circle cx="175" cy="70" r="2" fill="#456B43" fillOpacity="0.5" />
      <circle cx="85" cy="50" r="2.5" fill="#F2D18B" fillOpacity="0.8" />
    </svg>
  );
};
