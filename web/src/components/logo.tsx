type LogoProps = {
  tone?: "dark" | "light";
  wordmark?: boolean;
  className?: string;
};

export function Logo({ tone = "dark", wordmark = true, className = "" }: LogoProps) {
  return (
    <span className={`logo logo--${tone} ${className}`.trim()}>
      <span className="logo-mark" aria-hidden="true">
        <svg viewBox="0 0 100 100" role="presentation">
          <rect x="2" y="2" width="96" height="96" rx="26" fill="var(--logo-seal)" />
          <path
            d="M66 27 C66 15 52 10 42 15 C28 22 26 39 40 46 C54 53 66 58 61 70 C56 82 39 82 28 73"
            fill="none"
            stroke="var(--logo-s)"
            strokeWidth="5.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="71" cy="70" r="3" fill="var(--flare)" />
        </svg>
      </span>
      {wordmark ? <span className="logo-word">Solyn</span> : null}
    </span>
  );
}
