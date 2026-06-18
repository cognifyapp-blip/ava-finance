import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "@/lib/api";
import { AvaWordmark } from "@/components/AvaLogo";
import { Lock, Loader2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

export default function ResetPassword() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const email = params.get("email") || "";
  const token = params.get("token") || "";

  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (pw.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }
    if (pw !== pw2) {
      toast.error("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await api.resetPassword(email, token, pw);
      setDone(true);
      setTimeout(() => nav("/login", { replace: true }), 1800);
    } catch (err) {
      toast.error(err.response?.data?.detail || "Reset failed. The link may be invalid or expired.");
    } finally { setBusy(false); }
  };

  if (!email || !token) {
    return (
      <div className="min-h-screen bg-[#FDFCF8] font-body flex items-center justify-center px-6">
        <div className="text-center" data-testid="reset-invalid">
          <AvaWordmark height={36} />
          <p className="mt-8 text-stone-600">This reset link is missing required info.</p>
          <Link to="/login" className="mt-6 inline-block text-amber-700 font-medium">Back to sign in</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FDFCF8] font-body flex flex-col items-center justify-center px-6 py-10">
      <div className="w-full max-w-md" data-testid="reset-password-page">
        <AvaWordmark height={36} />
        {done ? (
          <div className="mt-10 text-center" data-testid="reset-success">
            <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-600" />
            <h1 className="font-display text-3xl mt-4 text-stone-900">Password updated</h1>
            <p className="mt-3 text-stone-500">Redirecting you to sign in…</p>
          </div>
        ) : (
          <>
            <h1 className="font-display text-4xl mt-10 text-stone-900">Set a new password</h1>
            <p className="mt-3 text-stone-500">Choose a strong password for <span className="font-medium text-stone-800">{email}</span>.</p>
            <form onSubmit={submit} className="mt-8 space-y-4">
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-[0.1em] text-stone-500">New password</span>
                <div className="relative mt-1.5">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                  <input
                    data-testid="reset-pw"
                    type="password" required minLength={8} value={pw} onChange={(e) => setPw(e.target.value)}
                    className="w-full h-12 pl-10 pr-4 rounded-xl bg-white border border-stone-200 focus:border-amber-400 focus:ring-2 focus:ring-amber-100 outline-none transition"
                  />
                </div>
              </label>
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-[0.1em] text-stone-500">Confirm password</span>
                <div className="relative mt-1.5">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                  <input
                    data-testid="reset-pw2"
                    type="password" required minLength={8} value={pw2} onChange={(e) => setPw2(e.target.value)}
                    className="w-full h-12 pl-10 pr-4 rounded-xl bg-white border border-stone-200 focus:border-amber-400 focus:ring-2 focus:ring-amber-100 outline-none transition"
                  />
                </div>
              </label>
              <button
                data-testid="reset-submit"
                disabled={busy}
                className="w-full h-12 rounded-xl bg-stone-900 text-white font-medium hover:bg-stone-800 transition flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />} Update password
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
