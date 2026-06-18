import React, { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { api, timeAgo } from "@/lib/api";
import { Loader2, Activity } from "lucide-react";

export default function Audit() {
  const { companyId } = useAuth();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!companyId) return;
    setLoading(true);
    api.audit(companyId).then(setRows).finally(() => setLoading(false));
  }, [companyId]);

  return (
    <div className="p-8 max-w-[1100px] mx-auto" data-testid="audit-page">
      <h1 className="font-display text-3xl text-stone-900">Audit trail</h1>
      <p className="text-stone-500 mt-1">Every action — by Ava or by you — is logged here for review and compliance.</p>

      <div className="mt-6 bg-white border border-stone-200 rounded-2xl shadow-sm overflow-hidden">
        {loading ? <div className="p-10 flex justify-center text-stone-500"><Loader2 className="w-5 h-5 animate-spin" /></div> : rows.length === 0 ? (
          <div className="p-12 text-center text-stone-500"><Activity className="w-8 h-8 mx-auto text-stone-300" /><div className="mt-3">No audit events yet.</div></div>
        ) : (
          <ul className="divide-y divide-stone-100">
            {rows.map((a) => (
              <li key={a.id} className="p-4 px-5 flex items-center gap-4" data-testid={`audit-${a.id}`}>
                <div className="w-9 h-9 rounded-lg bg-stone-100 flex items-center justify-center text-[12px] font-semibold text-stone-700">
                  {a.actor_name?.slice(0, 1) || "A"}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[13.5px] text-stone-900">
                    <span className="font-medium">{a.actor_name}</span>{" "}
                    <span className="text-stone-500">{a.action}</span>
                  </div>
                  <div className="text-[12px] text-stone-500 truncate">{a.summary}</div>
                </div>
                <div className="text-[11px] text-stone-400 shrink-0">{timeAgo(a.created_at)}</div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
