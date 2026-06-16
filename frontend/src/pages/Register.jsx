import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { AvaWordmark } from "@/components/AvaLogo";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

export default function Register() {
  const { registerFirm } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({
    firm_name: "", admin_name: "", admin_email: "", password: "", company_name: "",
  });
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await registerFirm(form);
      toast.success("Firm registered. Welcome to Ava.");
      nav("/", { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.detail || "Registration failed");
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen bg-[#FDFCF8] font-body flex flex-col items-center px-6 py-10">
      <div className="w-full max-w-lg">
        <AvaWordmark height={36} />
        <h1 className="font-display text-4xl mt-10 text-stone-900">Register your firm</h1>
        <p className="mt-2 text-stone-500">Set up Ava for your accounting firm — invite staff and connect clients after.</p>
        <form onSubmit={submit} className="mt-8 space-y-4">
          {[
            ["firm_name", "Firm name", "Brightline Accounting"],
            ["admin_name", "Your full name", "Sarah van der Merwe"],
            ["admin_email", "Admin email", "you@firm.co"],
            ["password", "Password", ""],
            ["company_name", "First client company (optional)", "Brightline Accounting"],
          ].map(([k, label, ph]) => (
            <label key={k} className="block">
              <span className="text-xs font-semibold uppercase tracking-[0.1em] text-stone-500">{label}</span>
              <input
                data-testid={`reg-${k}`}
                type={k === "password" ? "password" : k === "admin_email" ? "email" : "text"}
                required={k !== "company_name"}
                value={form[k]} onChange={set(k)} placeholder={ph}
                className="mt-1.5 w-full h-12 px-4 rounded-xl bg-white border border-stone-200 focus:border-amber-400 focus:ring-2 focus:ring-amber-100 outline-none transition"
              />
            </label>
          ))}
          <button
            data-testid="reg-submit"
            disabled={busy}
            className="w-full h-12 rounded-xl bg-stone-900 text-white font-medium hover:bg-stone-800 transition flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />} Create firm
          </button>
        </form>
        <div className="mt-6 text-sm text-stone-500">
          Already have an account?{" "}
          <Link to="/login" className="text-amber-700 font-medium hover:text-amber-900">Sign in</Link>
        </div>
      </div>
    </div>
  );
}
