import React, { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { api, formatZAR, timeAgo } from "@/lib/api";
import { AvaAvatar } from "@/components/AvaLogo";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { ShieldCheck, X, ArrowUpRight, Loader2, FileText } from "lucide-react";
import { toast } from "sonner";

const RISK_BADGE = {
  high: "text-rose-700 bg-rose-50 border-rose-100",
  medium: "text-amber-700 bg-amber-50 border-amber-100",
  low: "text-emerald-700 bg-emerald-50 border-emerald-100",
};

const TABS = [
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
  { key: "escalated", label: "Escalated" },
];

export default function Approvals() {
  const { companyId } = useAuth();
  const [tab, setTab] = useState("pending");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(null); // approval object
  const [note, setNote] = useState("");
  const [acting, setActing] = useState(false);

  const load = async () => {
    if (!companyId) return;
    setLoading(true);
    const r = await api.approvals(companyId, tab);
    setRows(r); setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [companyId, tab]);

  const decide = async (decision) => {
    if (!open) return;
    setActing(true);
    try {
      await api.decideApproval(open.id, decision, note);
      toast.success(`Approval ${decision}`);
      setOpen(null); setNote("");
      load();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Decision failed");
    } finally { setActing(false); }
  };

  return (
    <div className="p-8 max-w-[1280px] mx-auto" data-testid="approvals-page">
      <h1 className="font-display text-3xl text-stone-900">Approval Center</h1>
      <p className="text-stone-500 mt-1">Items I've prepared for your review. Each includes my reasoning, confidence, and recommended action.</p>

      <div className="mt-6 flex items-center gap-2 border-b border-stone-200">
        {TABS.map((t) => (
          <button
            key={t.key} data-testid={`approval-tab-${t.key}`}
            onClick={() => setTab(t.key)}
            className={`px-4 py-3 text-[13px] font-medium border-b-2 -mb-px transition ${tab === t.key
              ? "border-amber-600 text-stone-900" : "border-transparent text-stone-500 hover:text-stone-800"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-6 bg-white border border-stone-200 rounded-2xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-10 flex items-center justify-center text-stone-500"><Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading…</div>
        ) : rows.length === 0 ? (
          <div className="p-12 text-center text-stone-500">
            <ShieldCheck className="w-8 h-8 mx-auto text-stone-300" />
            <div className="mt-3">No items in {tab}.</div>
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {rows.map((a) => (
              <button
                key={a.id} onClick={() => setOpen(a)}
                data-testid={`approval-${a.id}`}
                className="w-full text-left flex items-center gap-4 p-5 hover:bg-stone-50/70 transition"
              >
                <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center"><FileText className="w-5 h-5" /></div>
                <div className="flex-1 min-w-0">
                  <div className="text-[14px] font-semibold text-stone-900 truncate">{a.title}</div>
                  <div className="text-[12px] text-stone-500 mt-0.5 line-clamp-1">{a.reasoning}</div>
                </div>
                <div className="hidden md:flex flex-col items-end text-right shrink-0">
                  {a.amount ? <div className="text-[14px] font-semibold tabular text-stone-900">{formatZAR(a.amount)}</div> : <div className="text-[12px] text-stone-400">—</div>}
                  <div className="text-[11px] text-stone-500 capitalize mt-0.5">{a.assignee_role.replace("_", " ")}</div>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <span className={`text-[10px] px-2 py-0.5 rounded-full border capitalize ${RISK_BADGE[a.risk]}`}>{a.risk} risk</span>
                  <span className="text-[11px] text-stone-400">{Math.round((a.confidence || 0) * 100)}% confidence</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <Dialog open={!!open} onOpenChange={(v) => { if (!v) { setOpen(null); setNote(""); } }}>
        <DialogContent className="max-w-2xl" data-testid="approval-dialog">
          {open && (
            <>
              <DialogHeader>
                <DialogTitle className="font-display text-2xl">{open.title}</DialogTitle>
                <DialogDescription className="capitalize">{open.subject_type.replace("_", " ")}</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <span className={`text-[11px] px-2.5 py-1 rounded-full border capitalize ${RISK_BADGE[open.risk]}`}>{open.risk} risk</span>
                  <span className="text-[11px] px-2.5 py-1 rounded-full bg-stone-100 text-stone-700">{Math.round((open.confidence || 0) * 100)}% confidence</span>
                  {open.amount ? <span className="text-[13px] font-semibold tabular text-stone-900 ml-auto">{formatZAR(open.amount)}</span> : null}
                </div>
                <div className="flex gap-3 p-4 rounded-2xl bg-stone-50 border border-stone-200">
                  <AvaAvatar size={32} />
                  <div className="flex-1">
                    <div className="text-[12px] font-semibold text-stone-500">Ava's reasoning</div>
                    <p className="mt-1 text-[14px] text-stone-700 leading-relaxed">{open.reasoning || "—"}</p>
                  </div>
                </div>
                {open.status === "pending" && (
                  <textarea
                    data-testid="approval-note"
                    value={note} onChange={(e) => setNote(e.target.value)}
                    placeholder="Add a note (optional)…" rows={2}
                    className="w-full p-3 rounded-xl border border-stone-200 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-100 text-[14px]"
                  />
                )}
              </div>
              {open.status === "pending" && (
                <DialogFooter className="gap-2 flex flex-row">
                  <button
                    data-testid="reject-btn"
                    onClick={() => decide("rejected")} disabled={acting}
                    className="px-4 py-2.5 rounded-xl border border-stone-200 text-stone-700 hover:bg-stone-50 inline-flex items-center gap-1.5">
                    <X className="w-4 h-4" /> Reject
                  </button>
                  <button
                    data-testid="escalate-btn"
                    onClick={() => decide("escalated")} disabled={acting}
                    className="px-4 py-2.5 rounded-xl border border-amber-200 text-amber-800 bg-amber-50 hover:bg-amber-100 inline-flex items-center gap-1.5">
                    <ArrowUpRight className="w-4 h-4" /> Escalate
                  </button>
                  <button
                    data-testid="approve-btn"
                    onClick={() => decide("approved")} disabled={acting}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 inline-flex items-center gap-1.5">
                    {acting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />} Approve
                  </button>
                </DialogFooter>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
