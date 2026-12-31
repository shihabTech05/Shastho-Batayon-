import React from 'react';

interface IllustrationProps {
  className?: string;
}

/**
 * Lightweight, 100% offline-safe flat vector illustration for the Health Feed hero.
 * Depicts a welcoming rural Bangladesh community health clinic scene with sun, greenery,
 * and health cross emblem.
 */
export const HeroHealthIllustration: React.FC<IllustrationProps> = ({ className = 'h-28 w-28' }) => (
  <svg
    viewBox="0 0 160 128"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Soft sky glow & sun */}
    <circle cx="118" cy="30" r="24" fill="#FDE68A" fillOpacity="0.28" />
    <circle cx="118" cy="30" r="14" fill="#FBBF24" />
    {/* Soft clouds */}
    <path
      d="M26 36C26 31.58 29.58 28 34 28C36.05 28 37.92 28.77 39.34 30.04C40.7 26.51 44.11 24 48.1 24C53.29 24 57.5 28.21 57.5 33.4C57.5 33.6 57.49 33.8 57.48 34H60C63.31 34 66 36.69 66 40C66 43.31 63.31 46 60 46H32C28.69 46 26 43.31 26 40V36Z"
      fill="#FFFFFF"
      fillOpacity="0.24"
    />
    {/* Distant hills / Bengal greenery */}
    <ellipse cx="42" cy="116" rx="64" ry="30" fill="#8F917C" />
    <ellipse cx="122" cy="118" rx="62" ry="26" fill="#064E7B" />
    {/* Stylized palm/tree left */}
    <rect x="23" y="68" width="5" height="32" rx="2.5" fill="#043B5E" />
    <circle cx="25.5" cy="62" r="14" fill="#8F917C" />
    <circle cx="32" cy="66" r="9" fill="#064E7B" />
    {/* Stylized tree right */}
    <rect x="131" y="72" width="4.5" height="28" rx="2.25" fill="#043B5E" />
    <circle cx="133" cy="66" r="12" fill="#8F917C" />
    <circle cx="126" cy="70" r="8" fill="#064E7B" />
    {/* Community clinic building */}
    <rect x="52" y="58" width="56" height="44" rx="6" fill="#FFFFFF" />
    {/* Clinic roof */}
    <path d="M44 62L80 40L116 62H44Z" fill="#064E7B" />
    <path d="M47 62L80 42.5L113 62H47Z" fill="#3F7E74" />
    {/* Clinic door */}
    <rect x="72" y="78" width="16" height="24" rx="4" fill="#E4EFF7" />
    <circle cx="84.5" cy="90" r="1.5" fill="#043B5E" />
    {/* Windows */}
    <rect x="58" y="70" width="9" height="10" rx="2.5" fill="#E4ECF7" />
    <rect x="93" y="70" width="9" height="10" rx="2.5" fill="#E4ECF7" />
    {/* Medical cross badge */}
    <circle cx="80" cy="62" r="10.5" fill="#B43232" stroke="#FFFFFF" strokeWidth="2.5" />
    <rect x="78" y="56.5" width="4" height="11" rx="1.2" fill="#FFFFFF" />
    <rect x="74.5" y="60" width="11" height="4" rx="1.2" fill="#FFFFFF" />
    {/* Ground pathway */}
    <path d="M72 102H88L96 122H64L72 102Z" fill="#F6EBD4" fillOpacity="0.55" />
    {/* Floating heart accent */}
    <path
      d="M112 46C112 43.8 113.8 42 116 42C117.2 42 118.3 42.6 119 43.5C119.7 42.6 120.8 42 122 42C124.2 42 126 43.8 126 46C126 49.5 119 54 119 54C119 54 112 49.5 112 46Z"
      fill="#7D412C"
    />
  </svg>
);

/**
 * Friendly flat avatar & welcome illustration for Jiggasha AI chat.
 */
export const JiggashaWelcomeIllustration: React.FC<IllustrationProps> = ({ className = 'h-24 w-28' }) => (
  <svg
    viewBox="0 0 140 112"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Background soft blob */}
    <circle cx="70" cy="58" r="46" fill="#E4EFF7" />
    <circle cx="106" cy="28" r="10" fill="#F6EBD4" />
    <circle cx="30" cy="84" r="8" fill="#E4ECF7" />
    {/* Floating chat bubble back */}
    <rect x="74" y="24" width="44" height="28" rx="12" fill="#274978" fillOpacity="0.14" />
    <path d="M84 52L79 58V50L84 52Z" fill="#274978" fillOpacity="0.14" />
    <rect x="83" y="34" width="24" height="4" rx="2" fill="#274978" fillOpacity="0.45" />
    <rect x="83" y="42" width="16" height="3.5" rx="1.75" fill="#274978" fillOpacity="0.3" />
    {/* Friendly assistant card */}
    <rect x="34" y="38" width="54" height="48" rx="16" fill="#064E7B" />
    {/* Antenna dot */}
    <rect x="59" y="29" width="4" height="9" rx="2" fill="#3F7E74" />
    <circle cx="61" cy="27" r="4" fill="#E5D2AE" />
    {/* Screen face */}
    <rect x="42" y="46" width="38" height="24" rx="9" fill="#FFFFFF" />
    {/* Friendly eyes */}
    <circle cx="53" cy="57" r="3.2" fill="#064E7B" />
    <circle cx="69" cy="57" r="3.2" fill="#064E7B" />
    {/* Warm smile */}
    <path d="M55 63.5C57.5 66 64.5 66 67 63.5" stroke="#064E7B" strokeWidth="2.5" strokeLinecap="round" />
    {/* Small medical cross badge on chest */}
    <circle cx="61" cy="79" r="5" fill="#FFFFFF" fillOpacity="0.24" />
    <rect x="59.8" y="76" width="2.4" height="6" rx="1" fill="#FFFFFF" />
    <rect x="58" y="77.8" width="6" height="2.4" rx="1" fill="#FFFFFF" />
    {/* Sparkle dots */}
    <circle cx="28" cy="40" r="3.5" fill="#D0BEA3" />
    <path d="M108 68L110 73L115 75L110 77L108 82L106 77L101 75L106 73L108 68Z" fill="#8F917C" />
  </svg>
);

/**
 * Compact flat brand badge for Auth / Login bottom sheet header & intro.
 */
export const AuthWelcomeBadge: React.FC<IllustrationProps> = ({ className = 'h-14 w-14' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect width="64" height="64" rx="20" fill="#E4EFF7" />
    <rect x="16" y="14" width="32" height="36" rx="9" fill="#064E7B" />
    <rect x="20" y="19" width="24" height="24" rx="5" fill="#FFFFFF" />
    <rect x="30" y="24" width="4" height="14" rx="1.5" fill="#064E7B" />
    <rect x="25" y="29" width="14" height="4" rx="1.5" fill="#064E7B" />
    <circle cx="32" cy="46.5" r="1.8" fill="#B9CFE2" />
    <circle cx="48" cy="16" r="7" fill="#F6EBD4" stroke="#FFFFFF" strokeWidth="2" />
    <path d="M45.5 16L47.3 17.8L50.8 14.3" stroke="#5E4111" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * Clean flat empty-state illustration for lists, records, and modules.
 */
export const EmptyRecordsIllustration: React.FC<IllustrationProps> = ({ className = 'h-24 w-28' }) => (
  <svg
    viewBox="0 0 128 104"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <ellipse cx="64" cy="86" rx="44" ry="10" fill="#F4EAE5" />
    {/* Back sheet */}
    <rect x="36" y="18" width="44" height="56" rx="8" transform="rotate(-6 36 18)" fill="#E4ECF7" />
    {/* Front document */}
    <rect x="40" y="22" width="52" height="62" rx="10" fill="#FFFFFF" stroke="#E0DDE3" strokeWidth="2" />
    {/* Document lines */}
    <rect x="50" y="34" width="20" height="5" rx="2.5" fill="#064E7B" fillOpacity="0.85" />
    <rect x="50" y="45" width="32" height="4" rx="2" fill="#D5D2D8" />
    <rect x="50" y="54" width="26" height="4" rx="2" fill="#D5D2D8" />
    <rect x="50" y="63" width="18" height="4" rx="2" fill="#E9E6EC" />
    {/* Plus badge */}
    <circle cx="92" cy="70" r="13" fill="#064E7B" stroke="#FFFFFF" strokeWidth="3" />
    <rect x="90.5" y="64" width="3" height="12" rx="1.5" fill="#FFFFFF" />
    <rect x="86" y="68.5" width="12" height="3" rx="1.5" fill="#FFFFFF" />
    {/* Small accents */}
    <circle cx="28" cy="44" r="4" fill="#F6EBD4" />
    <circle cx="102" cy="28" r="3" fill="#B9C7E0" />
  </svg>
);

/**
 * Flat illustration for Dashboard welcome / quick health check card.
 */
export const DashboardCareIllustration: React.FC<IllustrationProps> = ({ className = 'h-20 w-24' }) => (
  <svg
    viewBox="0 0 120 96"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <circle cx="66" cy="50" r="38" fill="#FFFFFF" fillOpacity="0.32" />
    <rect x="26" y="24" width="52" height="56" rx="12" fill="#FFFFFF" />
    <rect x="35" y="34" width="22" height="5" rx="2.5" fill="#E4EFF7" />
    <rect x="35" y="45" width="34" height="4" rx="2" fill="#E0DDE3" />
    <rect x="35" y="54" width="26" height="4" rx="2" fill="#E0DDE3" />
    <rect x="35" y="63" width="30" height="4" rx="2" fill="#E4ECF7" />
    {/* Heart shield */}
    <circle cx="84" cy="40" r="16" fill="#EBDBD3" />
    <path
      d="M78 39C78 36.8 79.8 35 82 35C83.1 35 84.1 35.5 84.8 36.3C85.5 35.5 86.5 35 87.6 35C89.8 35 91.6 36.8 91.6 39C91.6 42.3 84.8 46.8 84.8 46.8C84.8 46.8 78 42.3 78 39Z"
      fill="#7D412C"
    />
    {/* Check dot */}
    <circle cx="80" cy="68" r="11" fill="#E6ECE5" stroke="#064E7B" strokeWidth="2.5" />
    <path d="M75.5 68L78.5 71L84.5 65" stroke="#064E7B" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * Compact flat doctor / search banner illustration.
 */
export const SearchCareIllustration: React.FC<IllustrationProps> = ({ className = 'h-20 w-24' }) => (
  <svg
    viewBox="0 0 120 96"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <circle cx="62" cy="48" r="38" fill="#FFFFFF" fillOpacity="0.16" />
    {/* Map pin */}
    <path
      d="M60 18C48.95 18 40 26.95 40 38C40 53 60 76 60 76C60 76 80 53 80 38C80 26.95 71.05 18 60 18Z"
      fill="#FFFFFF"
    />
    <circle cx="60" cy="38" r="11" fill="#B43232" />
    <rect x="58" y="32" width="4" height="12" rx="1.5" fill="#FFFFFF" />
    <rect x="54" y="36" width="12" height="4" rx="1.5" fill="#FFFFFF" />
    {/* Magnifier badge */}
    <circle cx="86" cy="62" r="12" fill="#F6EBD4" stroke="#FFFFFF" strokeWidth="2.5" />
    <circle cx="84.5" cy="60.5" r="4.5" stroke="#5E4111" strokeWidth="2" />
    <path d="M88 64L91 67" stroke="#5E4111" strokeWidth="2" strokeLinecap="round" />
    {/* Ground ellipse */}
    <ellipse cx="60" cy="80" rx="20" ry="5" fill="#043B5E" fillOpacity="0.35" />
  </svg>
);
