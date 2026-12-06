/** Red seal with an "S". */
const Logo = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 40 40" role="img" aria-label="Sacala" className={className}>
    <rect x="1" y="1" width="38" height="38" rx="5" fill="var(--color-accent)" />
    <rect x="4" y="4" width="32" height="32" rx="3" fill="none" stroke="#fff" strokeWidth="1" opacity="0.85" />
    <text x="20" y="29" fill="#fff" fontFamily="var(--font-display)" fontWeight="800" fontSize="26" textAnchor="middle">
      S
    </text>
  </svg>
);

export default Logo;
