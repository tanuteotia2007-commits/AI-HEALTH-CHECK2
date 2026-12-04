// Decorative layered landscape drawn with SVG and gradients. Purely visual, no data.
export function Landscape() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-[#F7C7A6] via-[#F8E3C8] to-sand-100" />
      <div className="absolute left-1/2 top-[10%] h-48 w-48 -translate-x-1/2 rounded-full bg-[#FBE08E] shadow-[0_0_80px_30px_rgba(251,224,142,0.45)] sm:h-64 sm:w-64" />
      <svg
        className="absolute bottom-0 left-0 h-[48%] w-full"
        viewBox="0 0 1440 420"
        preserveAspectRatio="none"
      >
        <path d="M0 260 L220 120 L420 240 L640 90 L880 230 L1100 110 L1440 250 L1440 420 L0 420 Z" fill="#B9A9DF" opacity="0.75" />
        <path d="M0 320 C240 240 420 330 640 280 C860 230 1060 320 1440 270 L1440 420 L0 420 Z" fill="#8DB9A5" opacity="0.85" />
        <path d="M0 370 C300 310 520 390 800 350 C1080 310 1260 380 1440 345 L1440 420 L0 420 Z" fill="#2F6B6A" />
      </svg>
    </div>
  );
}
