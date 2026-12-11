/** The Acme Cloud mark and name. Matches app/icon.svg. */
export function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2.5 font-display text-xl font-semibold tracking-tight text-ink">
      <svg aria-hidden="true" focusable="false" viewBox="0 0 32 32" className="size-8">
        <rect width="32" height="32" rx="7" fill="#4e6658" />
        <path
          fill="#ffffff"
          d="M10.5 23a5 5 0 0 1-.7-9.95 7 7 0 0 1 13.2 1.1A4.5 4.5 0 0 1 22.5 23z"
        />
      </svg>
      Acme Cloud
    </span>
  );
}
