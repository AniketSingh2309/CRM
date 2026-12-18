"use client";

import { useState, useTransition } from "react";
import { KeyRound, CheckCircle2 } from "lucide-react";
import { changePassword } from "@/app/actions/account";
import { useToast } from "@/components/ui/toast";
import { Hl } from "@/components/brand/Highlight";

export function ChangePasswordClient() {
  const { toast } = useToast();
  const [pending, start] = useTransition();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState(false);

  const mismatch = confirm.length > 0 && next !== confirm;
  const tooShort = next.length > 0 && next.length < 6;
  const canSubmit = current && next.length >= 6 && next === confirm && !pending;

  function submit() {
    if (!canSubmit) return;
    start(async () => {
      const res = await changePassword(current, next);
      if (!res.ok) {
        toast({ kind: "danger", title: "Could not change password", message: res.error });
        return;
      }
      toast({ title: "Password updated" });
      setCurrent(""); setNext(""); setConfirm(""); setDone(true);
    });
  }

  return (
    <div className="mx-auto w-full max-w-2xl p-6">
      <h1 className="mb-4 text-xl font-bold tracking-tight text-gray-900">Change <Hl>Password</Hl></h1>

      <div className="o-card p-5">
        <div className="mb-3 flex items-center gap-2 text-md font-semibold text-gray-700">
          <KeyRound size={18} className="text-brand" /> Update your sign-in password
        </div>
        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1">
            <span className="o-label">Current password</span>
            <input className="o-input" type="password" value={current} autoComplete="current-password"
              onChange={(e) => { setCurrent(e.target.value); setDone(false); }} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="o-label">New password</span>
            <input className="o-input" type="password" value={next} autoComplete="new-password"
              onChange={(e) => { setNext(e.target.value); setDone(false); }} />
            {tooShort && <span className="text-sm font-medium text-o-danger">At least 6 characters.</span>}
          </label>
          <label className="flex flex-col gap-1">
            <span className="o-label">Confirm new password</span>
            <input className="o-input" type="password" value={confirm} autoComplete="new-password"
              onChange={(e) => { setConfirm(e.target.value); setDone(false); }} />
            {mismatch && <span className="text-sm font-medium text-o-danger">Passwords do not match.</span>}
          </label>
          <div className="mt-1 flex items-center gap-3">
            <button className="o-btn o-btn-primary" disabled={!canSubmit} onClick={submit}>
              {pending ? "Saving…" : "Save new password"}
            </button>
            {done && (
              <span className="flex items-center gap-1 text-sm font-semibold text-o-success">
                <CheckCircle2 size={15} /> Updated
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
