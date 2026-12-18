"use client";

import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { User, Lock, Eye, EyeOff, ArrowRight, Loader2, ShieldCheck } from "lucide-react";

export function LoginForm() {
  const params = useSearchParams();
  const urlError = params.get("error");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);
    const res = await signIn("password", {
      username,
      password,
      redirect: false,
      callbackUrl: "/crm",
    });
    if (res?.error) {
      setLoading(false);
      setError("Incorrect username or password.");
      return;
    }
    // keep the button disabled through the navigation
    window.location.href = res?.url || "/crm";
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={submit} noValidate>
      {(error || urlError) && (
        <div
          role="alert"
          className="rounded-[12px] border-l-4 bg-red-50 px-4 py-3 text-[15px] font-medium text-[#8a1c1c]"
          style={{ borderLeftColor: "#ef4444" }}
        >
          {error || "Sign-in failed. Please try again."}
        </div>
      )}

      {/* Username */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="username" className="sr-only">Username or email</label>
        <div className="relative">
          <User
            size={20}
            strokeWidth={2}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#8795ad]"
          />
          <input
            id="username"
            name="username"
            className="h-[62px] w-full rounded-[13px] border border-[#C9D4E8] bg-white pl-12 pr-4 text-[18px] font-medium text-[#1B2A49] outline-none transition placeholder:text-[#778196] focus:border-[#173B78] focus:ring-4 focus:ring-[#173B78]/15"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Username or Email"
            autoFocus
            autoComplete="username"
          />
        </div>
      </div>

      {/* Password */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="password" className="sr-only">Password</label>
        <div className="relative">
          <Lock
            size={20}
            strokeWidth={2}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#8795ad]"
          />
          <input
            id="password"
            name="password"
            type={showPw ? "text" : "password"}
            className="h-[62px] w-full rounded-[13px] border border-[#C9D4E8] bg-white pl-12 pr-12 text-[18px] font-medium text-[#1B2A49] outline-none transition placeholder:text-[#778196] focus:border-[#173B78] focus:ring-4 focus:ring-[#173B78]/15"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            autoComplete="current-password"
          />
          <button
            type="button"
            onClick={() => setShowPw((s) => !s)}
            aria-label={showPw ? "Hide password" : "Show password"}
            aria-pressed={showPw}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[#8795ad] transition hover:bg-[#eef2fb] hover:text-[#173B78]"
          >
            {showPw ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        </div>
      </div>

      {/* Sign in */}
      <button
        type="submit"
        disabled={loading || !username || !password}
        className="group mt-1 flex h-[66px] w-full items-center justify-center gap-2.5 rounded-[14px] text-[22px] font-semibold text-white transition-all disabled:cursor-not-allowed disabled:opacity-60"
        style={{
          background: "linear-gradient(180deg, #123172 0%, #0B1F5B 100%)",
          boxShadow: "0 10px 24px rgba(11,31,91,0.30)",
        }}
      >
        {loading ? (
          <>
            <Loader2 size={22} className="animate-spin" />
            Signing in…
          </>
        ) : (
          <>
            Sign In
            <ArrowRight size={22} className="transition-transform group-hover:translate-x-0.5" />
          </>
        )}
      </button>

      {/* Restricted access */}
      <div className="flex items-center justify-center gap-2 pt-1 text-[15px] font-medium text-[#667085]">
        <ShieldCheck size={16} className="text-[#98a4bb]" />
        Access restricted to Core5 team members only.
      </div>
    </form>
  );
}
