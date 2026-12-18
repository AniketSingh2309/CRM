import { Suspense } from "react";
import { Users } from "lucide-react";
import { LoginForm } from "./LoginForm";
import { BrandLockup } from "@/components/auth/BrandLockup";

export default function LoginPage() {
  return (
    <main className="relative flex h-screen min-h-screen w-full overflow-hidden bg-[#eaf0fb]">
      {/* Corporate background (building + navy/gold decorations baked in) */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/login-bg.png"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      {/* light scrim — keeps the card readable on small screens where the
          building sits behind it; invisible on desktop */}
      <div className="absolute inset-0 bg-white/35 md:bg-transparent" />

      {/* Login card — sits in the bright right-hand area of the artwork */}
      <div className="relative z-10 flex h-full w-full items-center justify-center overflow-y-auto px-5 py-6 md:justify-end md:pr-[clamp(32px,8vw,180px)]">
        <div
          className="relative w-[560px] max-w-[94%] overflow-hidden rounded-[24px] px-[clamp(24px,3.4vw,48px)] py-[clamp(26px,4vh,44px)]"
          style={{
            background: "rgba(255,255,255,0.92)",
            border: "1px solid rgba(180,195,225,0.70)",
            boxShadow: "0 24px 64px rgba(16,37,88,0.22), 0 2px 8px rgba(16,37,88,0.08)",
            backdropFilter: "blur(8px)",
          }}
        >
          {/* Brand lockup */}
          <BrandLockup />

          {/* divider */}
          <div className="mx-auto mt-6 h-px w-full max-w-[420px] bg-gradient-to-r from-transparent via-[#dbe3f2] to-transparent" />

          {/* Heading */}
          <div className="mt-6 flex flex-col items-center text-center">
            <div className="flex items-center gap-3">
              <span
                className="flex items-center justify-center rounded-[12px]"
                style={{
                  width: 46,
                  height: 46,
                  background: "linear-gradient(135deg, #0B1F5B 0%, #07183D 100%)",
                  boxShadow: "0 6px 14px rgba(11,31,91,0.26)",
                }}
              >
                <Users size={24} className="text-white" strokeWidth={2.2} />
              </span>
              <h1
                className="font-display font-bold leading-none"
                style={{ fontSize: "clamp(28px, 3.4vw, 38px)", color: "#0B1F5B" }}
              >
                Core5 CRM
              </h1>
            </div>
            <p className="mt-2.5 font-medium" style={{ fontSize: 19, color: "#596579" }}>
              Internal Sales Pipeline
            </p>
          </div>

          {/* Form */}
          <div className="mt-7">
            <Suspense>
              <LoginForm />
            </Suspense>
          </div>

          {/* gold bottom accent */}
          <div
            className="absolute inset-x-0 bottom-0 h-[3px]"
            style={{ background: "linear-gradient(90deg, transparent 0%, #D4A017 25%, #F4C84A 50%, #D4A017 75%, transparent 100%)" }}
          />
        </div>
      </div>
    </main>
  );
}
