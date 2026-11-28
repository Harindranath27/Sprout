import React from 'react';

interface BotanicalGardenProps {
  level: number; // 1 to 4
  daysTracked: number;
  className?: string;
  isHovered?: boolean;
}

export const BotanicalGardenSVG: React.FC<BotanicalGardenProps> = ({
  level,
  className = '',
  isHovered = false,
}) => {
  return (
    <svg
      viewBox="0 0 240 180"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`select-none transition-transform duration-500 ${isHovered ? 'scale-105' : 'scale-100'} ${className}`}
    >
      {/* Soft circular ground background */}
      <circle cx="120" cy="110" r="64" fill="#DDE8D5" fillOpacity="0.6" />
      {/* Terracotta/Earth Mound */}
      <ellipse cx="120" cy="142" rx="48" ry="12" fill="#D3DEC8" />
      <ellipse cx="120" cy="145" rx="36" ry="7" fill="#C0CFAF" />

      {/* Sun glow in background with gentle pulse */}
      <circle cx="180" cy="48" r="22" fill="#F2D18B" fillOpacity="0.4" className="animate-pulse-subtle" />
      <circle cx="180" cy="48" r="14" fill="#F2D18B" fillOpacity="0.8" />

      {/* Stage 1: Seed / Sprout */}
      {level === 1 && (
        <g transform="translate(105, 95)" className="animate-sprout-grow">
          {/* Seed pod */}
          <ellipse cx="15" cy="44" rx="8" ry="5" fill="#8C6514" />
          {/* Small stem */}
          <path
            d="M15 44 C15 32 17 24 16 14"
            stroke="#456B43"
            strokeWidth="3"
            strokeLinecap="round"
          />
          {/* First tiny leaves with flutter */}
          <g className="animate-leaf-flutter">
            <path
              d="M16 16 C22 13 26 18 24 23 C19 24 16 20 16 16 Z"
              fill="#5E8C5C"
            />
            <path
              d="M15 20 C10 17 6 22 8 26 C12 27 15 24 15 20 Z"
              fill="#7CA879"
            />
          </g>
          <circle cx="16" cy="11" r="2.5" fill="#E99583" />
        </g>
      )}

      {/* Stage 2: Growing Sapling */}
      {level === 2 && (
        <g transform="translate(95, 65)" className="animate-sprout-grow">
          <path
            d="M25 75 C25 50 22 35 25 10"
            stroke="#385836"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          {/* Lower leaves */}
          <path
            d="M23 48 C12 40 4 52 10 62 C18 62 23 55 23 48 Z"
            fill="#456B43"
          />
          <path
            d="M26 40 C38 32 46 44 40 54 C32 55 26 47 26 40 Z"
            fill="#5E8C5C"
          />
          {/* Upper leaves */}
          <g className="animate-leaf-flutter">
            <path
              d="M24 25 C14 17 8 28 14 36 C20 36 24 30 24 25 Z"
              fill="#6B9968"
            />
            <path
              d="M26 16 C36 10 42 20 38 28 C30 29 26 22 26 16 Z"
              fill="#7CA879"
            />
          </g>
          <circle cx="25" cy="8" r="3.5" fill="#E99583" />
        </g>
      )}

      {/* Stage 3: Flourishing Plant */}
      {level === 3 && (
        <g transform="translate(85, 45)" className="animate-sprout-grow">
          {/* Main stem */}
          <path
            d="M35 95 C35 65 32 40 35 15"
            stroke="#26382C"
            strokeWidth="4"
            strokeLinecap="round"
          />
          {/* Branch Left */}
          <path
            d="M34 65 C20 58 10 45 6 35"
            stroke="#385836"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path d="M6 35 C0 26 8 18 16 24 C16 32 10 36 6 35 Z" fill="#456B43" />

          {/* Branch Right */}
          <path
            d="M36 55 C50 48 60 38 64 26"
            stroke="#385836"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path d="M64 26 C72 18 64 8 55 16 C55 24 61 27 64 26 Z" fill="#5E8C5C" />

          {/* Lush foliage */}
          <g className="animate-leaf-flutter">
            <path
              d="M33 38 C22 28 15 42 24 50 C31 49 33 42 33 38 Z"
              fill="#456B43"
            />
            <path
              d="M37 30 C48 20 55 34 46 42 C39 42 37 34 37 30 Z"
              fill="#669164"
            />
          </g>

          {/* Blossoms */}
          <circle cx="35" cy="12" r="5" fill="#E99583" />
          <circle cx="35" cy="12" r="2.5" fill="#FFF2E5" />
          <circle cx="6" cy="33" r="3" fill="#E7C56A" />
        </g>
      )}

      {/* Stage 4: Abundant Garden Tree with butterflies */}
      {level >= 4 && (
        <g transform="translate(75, 30)" className="animate-sprout-grow">
          {/* Robust trunk */}
          <path
            d="M45 110 C45 80 40 50 45 20"
            stroke="#26382C"
            strokeWidth="5"
            strokeLinecap="round"
          />
          {/* Lush foliage canopy clusters */}
          <g className="animate-float-gentle">
            <ellipse cx="45" cy="35" rx="36" ry="24" fill="#456B43" fillOpacity="0.9" />
            <ellipse cx="28" cy="48" rx="22" ry="16" fill="#5E8C5C" />
            <ellipse cx="62" cy="45" rx="24" ry="17" fill="#6B9968" />
            <ellipse cx="45" cy="22" rx="20" ry="14" fill="#7CA879" />
          </g>

          {/* Little fruits of mindful awareness */}
          <circle cx="28" cy="36" r="4" fill="#E99583" />
          <circle cx="58" cy="32" r="4" fill="#E7C56A" />
          <circle cx="42" cy="50" r="3.5" fill="#E99583" />
          <circle cx="68" cy="54" r="3" fill="#E7C56A" />
          <circle cx="45" cy="14" r="4.5" fill="#FFF2E5" />

          {/* Playful Garden Butterfly */}
          <g transform="translate(18, 12)" className="animate-leaf-flutter">
            <path d="M0 0 C4 -4 8 -2 6 4 C2 6 0 2 0 0 Z" fill="#E7C56A" />
            <path d="M-2 2 C-6 0 -6 6 -1 5 Z" fill="#E99583" />
          </g>
        </g>
      )}

      {/* Floating gentle seeds/leaves */}
      <circle cx="70" cy="90" r="2" fill="#456B43" fillOpacity="0.5" />
      <circle cx="165" cy="75" r="2.5" fill="#E99583" fillOpacity="0.7" />
      <circle cx="195" cy="120" r="2" fill="#E7C56A" fillOpacity="0.8" />
    </svg>
  );
};
