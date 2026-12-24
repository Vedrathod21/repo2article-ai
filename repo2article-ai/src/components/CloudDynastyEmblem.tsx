/**
 * Original Cloud Dynasty Geometric Emblem
 * Sovereign diamond axis inside a celestial orbital ring in silver-white and selective gold.
 */

export function CloudDynastyEmblem({
  size = 34,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Outer celestial orbital ring */}
      <g className="cd-emblem-orbit">
        <circle
          cx="32"
          cy="32"
          r="27"
          stroke="url(#cdRingGrad)"
          strokeWidth="1"
          strokeDasharray="6 4 28 4"
        />
        <circle cx="32" cy="5" r="1.8" fill="#C8A96B" />
      </g>

      {/* Architectural horizon arc (cloud crest) */}
      <path
        d="M15 37 C21 29, 43 29, 49 37"
        stroke="#D9E0E8"
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.85"
      />

      {/* Sovereign diamond crown */}
      <path
        d="M32 14 L44 32 L32 50 L20 32 Z"
        stroke="#D9E0E8"
        strokeWidth="1.2"
        fill="rgba(49, 93, 145, 0.14)"
      />

      {/* Inner infinity star core */}
      <path
        d="M32 23 L36 32 L32 41 L28 32 Z"
        stroke="#C8A96B"
        strokeWidth="1.1"
        fill="rgba(200, 169, 107, 0.18)"
      />
      <circle cx="32" cy="32" r="1.6" fill="#F4F3EF" />

      <defs>
        <linearGradient id="cdRingGrad" x1="5" y1="5" x2="59" y2="59" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D9E0E8" />
          <stop offset="50%" stopColor="#315D91" />
          <stop offset="100%" stopColor="#C8A96B" />
        </linearGradient>
      </defs>
    </svg>
  );
}
