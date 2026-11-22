/**
 * Jambh Bhakti mark — stylized lotus/aura petals in a rounded badge.
 * Inherits color from `currentColor` so it themes with the navbar.
 */
export default function LogoIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden
    >
      <rect x="1" y="1" width="30" height="30" rx="9" fill="currentColor" fillOpacity="0.12" />
      <path
        d="M16 5c2.4 3.1 3.6 6.3 3.6 9.6 0 2.6-1.2 4.9-3.6 6.9-2.4-2-3.6-4.3-3.6-6.9C12.4 11.3 13.6 8.1 16 5Z"
        fill="currentColor"
      />
      <path
        d="M7.5 13.8c3.6.4 6.5 1.8 8.7 4.2 1.7 1.9 2.7 4 3 6.4-3.3.7-6.3.2-8.9-1.6-2.4-1.7-3.7-4.6-2.8-9Z"
        fill="currentColor"
        fillOpacity="0.75"
      />
      <path
        d="M24.5 13.8c.9 4.4-.4 7.3-2.8 9-2.6 1.8-5.6 2.3-8.9 1.6.3-2.4 1.3-4.5 3-6.4 2.2-2.4 5.1-3.8 8.7-4.2Z"
        fill="currentColor"
        fillOpacity="0.75"
      />
      <circle cx="16" cy="24.5" r="2.1" fill="currentColor" />
    </svg>
  );
}
