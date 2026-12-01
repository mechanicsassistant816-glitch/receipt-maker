/** Tilted stencil lockup for non-scan / Lubbock addressing mode. */
export function HomeDepotStencilLogo() {
  return (
    <div className="hd-brand-row">
      <svg className="hd-stencil" viewBox="0 0 112 108" aria-hidden="true">
        <g transform="rotate(-10 56 54)">
          <rect
            x="6"
            y="6"
            width="100"
            height="100"
            fill="none"
            stroke="#111"
            strokeWidth="4.5"
          />
          <text
            x="16"
            y="30"
            fill="#111"
            fontFamily="Impact, Haettenschweiler, Arial Black, sans-serif"
            fontSize="15"
            fontWeight="900"
          >
            THE
          </text>
          <text
            x="14"
            y="58"
            fill="#111"
            fontFamily="Impact, Haettenschweiler, Arial Black, sans-serif"
            fontSize="23"
            fontWeight="900"
            letterSpacing="-0.5"
          >
            HOME
          </text>
          <text
            x="14"
            y="86"
            fill="#111"
            fontFamily="Impact, Haettenschweiler, Arial Black, sans-serif"
            fontSize="23"
            fontWeight="900"
            letterSpacing="-0.5"
          >
            DEPOT
          </text>
          <text x="88" y="98" fill="#111" fontFamily="Arial, sans-serif" fontSize="11">
            ®
          </text>
        </g>
      </svg>
      <div className="hd-slogan-stack">
        <span>More saving.</span>
        <span>More doing.℠</span>
      </div>
    </div>
  );
}