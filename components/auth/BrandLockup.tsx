/**
 * Core5 brand lockup for the top of the login card: monogram tile + "CORE5"
 * wordmark + tagline. This is the app's own mark rendered crisply (not a stock
 * icon). If you have the official logo file, drop it at `public/logo.png` and
 * replace the markup below with:
 *   <img src="/logo.png" alt="Core5" className="mx-auto h-auto w-[340px] max-w-[85%] object-contain" />
 */
export function BrandLockup() {
  return (
    <div className="flex flex-col items-center">
      <div className="flex items-center gap-3">
        {/* monogram tile */}
        <span
          className="relative flex items-center justify-center rounded-[14px] shadow-md"
          style={{
            width: 56,
            height: 56,
            background: "linear-gradient(135deg, #0B1F5B 0%, #07183D 100%)",
            boxShadow: "0 6px 16px rgba(11,31,91,0.28)",
          }}
        >
          <span
            className="font-display font-extrabold leading-none"
            style={{ fontSize: 26, letterSpacing: "-0.04em" }}
          >
            <span style={{ color: "#ffffff" }}>C</span>
            <span style={{ color: "#F4C84A" }}>5</span>
          </span>
          <span
            className="absolute bottom-0 left-1/2 -translate-x-1/2 rounded-full"
            style={{ width: 28, height: 3, background: "#D4A017", transform: "translate(-50%, 6px)" }}
          />
        </span>

        {/* wordmark */}
        <span
          className="font-display font-extrabold leading-none"
          style={{ fontSize: 44, letterSpacing: "0.02em" }}
        >
          <span style={{ color: "#0B1F5B" }}>CORE</span>
          <span style={{ color: "#D4A017" }}>5</span>
        </span>
      </div>

      {/* tagline */}
      <div
        className="mt-3 font-semibold"
        style={{ color: "#667085", fontSize: 12.5, letterSpacing: "0.22em" }}
      >
        RELIABLE • INNOVATIVE • FUTURE READY
      </div>
    </div>
  );
}
