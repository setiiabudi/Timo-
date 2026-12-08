export function HeroWaves() {
  return <svg className="hero-wave-layers" viewBox="0 0 670 220" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="hero-wave-back" x1="0" y1="0" x2="1" y2=".35">
        <stop offset="0" stopColor="#c2d7ff" stopOpacity=".72" />
        <stop offset=".38" stopColor="#acc6ff" stopOpacity=".92" />
        <stop offset=".78" stopColor="#b5ceff" stopOpacity=".9" />
        <stop offset="1" stopColor="#c0d4ff" stopOpacity=".7" />
      </linearGradient>
      <linearGradient id="hero-wave-mid" x1="0" y1=".2" x2="1" y2=".6">
        <stop offset="0" stopColor="#acc7ff" stopOpacity=".72" />
        <stop offset=".42" stopColor="#9ebdff" stopOpacity=".88" />
        <stop offset=".82" stopColor="#aac6ff" stopOpacity=".88" />
        <stop offset="1" stopColor="#bbd2ff" stopOpacity=".68" />
      </linearGradient>
      <linearGradient id="hero-wave-front" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#bcd2ff" stopOpacity=".56" />
        <stop offset=".5" stopColor="#a9c5ff" stopOpacity=".76" />
        <stop offset="1" stopColor="#9fbfff" stopOpacity=".82" />
      </linearGradient>
    </defs>
    <path className="hero-wave-shape" fill="url(#hero-wave-back)" d="M0 174C120 177 190 169 265 154C320 143 331 87 385 63C442 37 484 74 514 116C550 167 610 152 670 96V220H0Z" />
    <path className="hero-wave-shape" fill="url(#hero-wave-mid)" d="M0 193C110 196 183 187 270 175C327 167 348 129 397 108C448 86 485 111 522 149C560 188 617 177 670 128V220H0Z" />
    <path className="hero-wave-shape" fill="url(#hero-wave-front)" d="M0 210C112 212 188 202 275 193C335 187 360 158 407 143C459 126 494 143 530 174C570 209 619 199 670 155V220H0Z" />
    <path className="hero-wave-line" d="M0 171C120 174 195 164 270 148C327 136 339 78 390 53C444 26 486 64 518 108C554 158 615 140 668 90" />
    <path className="hero-wave-line hero-wave-line-soft" d="M0 190C116 193 190 182 274 169C333 160 352 121 400 100C450 78 490 104 526 140C564 179 620 166 669 122" />
  </svg>
}
