import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { AvaWordmark } from "@/components/AvaLogo";
import { CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const { completeVerification } = useAuth();
  const [state, setState] = useState("verifying"); // verifying | success | error
  const [message, setMessage] = useState("");
  const [resendBusy, setResendBusy] = useState(false);
  const ran = useRef(false);

  const email = params.get("email") || "";
  const token = params.get("token") || "";

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    if (!email || !token) {
      setState("error");
      setMessage("This verification link is missing required information.");
      return;
    }
    completeVerification(email, token)
      .then(() => {
        setState("success");
        setTimeout(() => nav("/", { replace: true }), 1500);
      })
      .catch((err) => {
        setState("error");
        setMessage(err.response?.data?.detail || "Invalid or expired verification link.");
      });
  }, [email, token, completeVerification, nav]);

  const resend = async () => {
    if (!email) return;
    setResendBusy(true);
    try {
      await api.resendVerification(email);
      toast.success("A new verification link has been sent (if the account is unverified).");
    } catch {
      toast.error("Couldn't resend right now. Please try again later.");
    } finally { setResendBusy(false); }
  };

  return (
    <div className="min-h-screen bg-[#FDFCF8] font-body flex flex-col items-center justify-center px-6 py-10">
      <div className="w-full max-w-md text-center" data-testid="verify-email-page">
        <AvaWordmark height={36} />
        {state === "verifying" && (
          <div className="mt-10">
            <Loader2 className="w-8 h-8 mx-auto animate-spin text-stone-400" />
            <h1 className="font-display text-2xl mt-4 text-stone-900">Verifying your email…</h1>
          </div>
        )}
        {state === "success" && (
          <div className="mt-10" data-testid="verify-success">
            <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-600" />
            <h1 className="font-display text-3xl mt-4 text-stone-900">You&apos;re in.</h1>
            <p className="mt-2 text-stone-500">Taking you to Ava…</p>
          </div>
        )}
        {state === "error" && (
          <div className="mt-10" data-testid="verify-error">
            <AlertCircle className="w-12 h-12 mx-auto text-amber-600" />
            <h1 className="font-display text-3xl mt-4 text-stone-900">Verification failed</h1>
            <p className="mt-3 text-stone-500">{message}</p>
            {email && (
              <button
                data-testid="resend-verification"
                onClick={resend}
                disabled={resendBusy}
                className="mt-6 w-full h-12 rounded-xl bg-stone-900 text-white font-medium hover:bg-stone-800 transition flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {resendBusy && <Loader2 className="w-4 h-4 animate-spin" />} Send a new link
              </button>
            )}
            <button
              data-testid="back-to-login-error"
              onClick={() => nav("/login")}
              className="mt-3 w-full h-12 rounded-xl bg-white border border-stone-200 text-stone-700 hover:bg-stone-50 transition"
            >
              Back to sign in
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
