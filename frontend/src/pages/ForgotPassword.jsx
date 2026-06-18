import React, { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { AvaWordmark } from "@/components/AvaLogo";
import { Mail, Loader2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.forgotPassword(email);
      setSent(true);
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen bg-[#FDFCF8] font-body flex flex-col items-center justify-center px-6 py-10">
      <div className="w-full max-w-md" data-testid="forgot-password-page">
        <AvaWordmark height={36} />
        {sent ? (
          <div className="mt-10 text-center" data-testid="forgot-success">
            <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-600" />
            <h1 className="font-display text-3xl mt-4 text-stone-900">Check your email</h1>
            <p className="mt-3 text-stone-500">
              If an account exists for <span className="font-medium text-stone-800">{email}</span>, we've sent a password reset link.
              The link expires in 1 hour.
            </p>
            <Link
              data-testid="forgot-back-login"
              to="/login"
              className="mt-8 inline-block w-full h-12 leading-[3rem] rounded-xl bg-stone-900 text-white font-medium hover:bg-stone-800 transition"
            >
              Back to sign in
            </Link>
          </div>
        ) : (
          <>
            <h1 className="font-display text-4xl mt-10 text-stone-900">Forgot your password?</h1>
            <p className="mt-3 text-stone-500">Enter the email you signed up with and we'll send you a reset link.</p>
            <form onSubmit={submit} className="mt-8 space-y-4">
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-[0.1em] text-stone-500">Email</span>
                <div className="relative mt-1.5">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                  <input
                    data-testid="forgot-email"
                    type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-12 pl-10 pr-4 rounded-xl bg-white border border-stone-200 focus:border-amber-400 focus:ring-2 focus:ring-amber-100 outline-none transition"
                  />
                </div>
              </label>
              <button
                data-testid="forgot-submit"
                disabled={busy}
                className="w-full h-12 rounded-xl bg-stone-900 text-white font-medium hover:bg-stone-800 transition flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />} Send reset link
              </button>
            </form>
            <div className="mt-6 text-sm text-stone-500 text-center">
              Remembered it?{" "}
              <Link to="/login" className="text-amber-700 font-medium hover:text-amber-900" data-testid="forgot-goto-login">
                Sign in
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
