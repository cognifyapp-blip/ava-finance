import React, { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { api, timeAgo } from "@/lib/api";
import { AvaAvatar } from "@/components/AvaLogo";
import { Loader2, CheckCircle2, AlertTriangle, ShieldCheck, Activity } from "lucide-react";

const CAT_ICON = {
  ap: <CheckCircle2 className="w-3.5 h-3.5" />,
  ar: <Activity className="w-3.5 h-3.5" />,
  bank: <ShieldCheck className="w-3.5 h-3.5" />,
  fraud: <AlertTriangle className="w-3.5 h-3.5" />,
  cfo: <Activity className="w-3.5 h-3.5" />,
  approval: <ShieldCheck className="w-3.5 h-3.5" />,
  system: <Activity className="w-3.5 h-3.5" />,
};

export default function Workfeed() {
  const { companyId } = useAuth();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!companyId) return;
    setLoading(true);
    api.workfeed(companyId).then(setRows).finally(() => setLoading(false));
  }, [companyId]);

  return (
    <div className="p-8 max-w-[1100px] mx-auto" data-testid="workfeed-page">
      <h1 className="font-display text-3xl text-stone-900">Workfeed</h1>
      <p className="text-stone-500 mt-1">Everything I've done — what was processed, flagged, escalated, and why.</p>

      <div className="mt-6 bg-white border border-stone-200 rounded-2xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-10 flex justify-center text-stone-500"><Loader2 className="w-5 h-5 animate-spin" /></div>
        ) : rows.length === 0 ? (
          <div className="p-12 text-center text-stone-500">Nothing in the feed yet.</div>
        ) : (
          <ul className="divide-y divide-stone-100">
            {rows.map((r) => (
              <li key={r.id} className="p-5 flex items-start gap-4" data-testid={`feed-${r.id}`}>
                {r.actor === "ava" ? <AvaAvatar size={36} /> :
                  <div className="w-9 h-9 rounded-full bg-stone-200 flex items-center justify-center text-[12px] font-semibold text-stone-700">U</div>}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[14px] font-semibold text-stone-900">{r.title}</span>
                    <span className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wide font-semibold ${r.risk === "high" ? "bg-rose-100 text-rose-700" : r.risk === "medium" ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"}`}>
                      {CAT_ICON[r.category] || CAT_ICON.system} {r.category}
                    </span>
                  </div>
                  {r.body && <p className="mt-1.5 text-[13.5px] text-stone-600 leading-relaxed">{r.body}</p>}
                  <div className="mt-2 text-[11px] text-stone-400">
                    {timeAgo(r.created_at)} · {Math.round((r.confidence || 0) * 100)}% confidence
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
