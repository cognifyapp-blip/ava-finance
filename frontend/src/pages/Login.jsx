import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { AvaLogo, AvaWordmark, AvaWordmarkOnDark } from "@/components/AvaLogo";
import { Loader2, Lock, Mail } from "lucide-react";
import { toast } from "sonner";

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState("sarah@brightline.co");
  const [password, setPassword] = useState("Ava2026!");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await login(email, password);
      toast.success("Welcome back");
      nav("/", { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.detail || "Login failed");
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen flex bg-[#FDFCF8] font-body">
      <div className="flex-1 flex flex-col p-10">
        <AvaWordmark height={36} />
        <div className="flex-1 flex flex-col justify-center max-w-md mx-auto w-full">
          <h1 className="font-display text-5xl tracking-tight text-stone-900 leading-tight">
            Welcome to <em className="text-amber-700 not-italic font-semibold">Ava</em>.
          </h1>
          <p className="mt-3 text-stone-500">
            Sign in to your finance OS. Ava has prepared your morning update.
          </p>
          <form onSubmit={submit} className="mt-10 space-y-4">
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-[0.1em] text-stone-500">Email</span>
              <div className="relative mt-1.5">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                <input
                  data-testid="login-email"
                  type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-12 pl-10 pr-4 rounded-xl bg-white border border-stone-200 focus:border-amber-400 focus:ring-2 focus:ring-amber-100 outline-none transition"
                />
              </div>
            </label>
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-[0.1em] text-stone-500">Password</span>
              <div className="relative mt-1.5">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                <input
                  data-testid="login-password"
                  type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-12 pl-10 pr-4 rounded-xl bg-white border border-stone-200 focus:border-amber-400 focus:ring-2 focus:ring-amber-100 outline-none transition"
                />
              </div>
            </label>
            <button
              data-testid="login-submit"
              disabled={busy}
              className="w-full h-12 rounded-xl bg-stone-900 text-white font-medium hover:bg-stone-800 transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />} Sign in to Ava
            </button>
            <div className="text-right">
              <Link to="/forgot-password" className="text-sm text-stone-500 hover:text-amber-700" data-testid="goto-forgot">
                Forgot password?
              </Link>
            </div>
          </form>
          <div className="mt-6 text-sm text-stone-500">
            Don't have an account?{" "}
            <Link to="/register" className="text-amber-700 font-medium hover:text-amber-900" data-testid="goto-register">
              Register your firm
            </Link>
          </div>
          <div className="mt-8 p-4 rounded-2xl bg-amber-50/60 border border-amber-100 text-[12px] text-stone-600">
            Demo credentials are pre-filled. Sarah is a Finance Manager at Brightline Accounting.
          </div>
        </div>
      </div>
      <div className="hidden lg:flex flex-1 items-center justify-center bg-stone-900 relative overflow-hidden">
        <div className="absolute inset-0 opacity-30" style={{ backgroundImage: "radial-gradient(rgba(252,211,77,0.3) 1px, transparent 1px)", backgroundSize: "24px 24px" }} />
        <div className="relative z-10 text-center text-stone-100 max-w-md p-10">
          <div className="flex justify-center">
            <AvaWordmarkOnDark height={88} />
          </div>
          <h2 className="font-display text-4xl mt-10 leading-tight">A proactive finance employee, not software.</h2>
          <p className="mt-4 text-stone-400 leading-relaxed">
            Ava processes invoices, reconciles bank accounts, flags fraud, and escalates intelligently — with full audit-trail.
          </p>
          <div className="mt-10 grid grid-cols-3 gap-3 text-left">
            {[
              ["Trust", "over automation"],
              ["Explainable", "decisions"],
              ["Audit-ready", "by design"],
            ].map(([a, b]) => (
              <div key={a} className="p-4 rounded-xl bg-stone-800/70 border border-stone-700">
                <div className="font-display text-amber-300">{a}</div>
                <div className="text-xs text-stone-400 mt-1">{b}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
