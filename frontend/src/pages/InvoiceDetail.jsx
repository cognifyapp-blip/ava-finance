import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { api, formatZAR, formatDate } from "@/lib/api";
import { AvaAvatar } from "@/components/AvaLogo";
import { ArrowLeft, ShieldCheck, AlertTriangle, Loader2, FileText } from "lucide-react";
import { toast } from "sonner";

const RISK = { high: "bg-rose-50 text-rose-700 border-rose-100", medium: "bg-amber-50 text-amber-700 border-amber-100", low: "bg-emerald-50 text-emerald-700 border-emerald-100" };

export default function InvoiceDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const [inv, setInv] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.invoice(id).then(setInv).catch(() => nav("/invoices"));
  }, [id, nav]);

  const approve = async () => {
    setBusy(true);
    try {
      await api.approveInvoice(id);
      toast.success("Invoice approved");
      const fresh = await api.invoice(id);
      setInv(fresh);
    } catch (e) { toast.error("Failed"); }
    setBusy(false);
  };

  if (!inv) return <div className="p-12 text-stone-500"><Loader2 className="w-5 h-5 animate-spin" /></div>;

  return (
    <div className="p-8 max-w-[1280px] mx-auto" data-testid="invoice-detail">
      <button onClick={() => nav(-1)} className="text-[13px] text-stone-500 hover:text-stone-900 inline-flex items-center gap-1.5">
        <ArrowLeft className="w-4 h-4" /> Back
      </button>
      <div className="mt-3 flex items-start gap-4 flex-wrap">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3">
            <h1 className="font-display text-3xl text-stone-900">{inv.invoice_number}</h1>
            <span className="text-[11px] px-2.5 py-1 rounded-full bg-stone-100 capitalize">{inv.status.replace("_", " ")}</span>
          </div>
          <div className="mt-1 text-stone-500">{inv.vendor_name || inv.customer_name} · {formatDate(inv.invoice_date)}</div>
        </div>
        {(inv.status === "needs_review" || inv.status === "on_hold") && (
          <button onClick={approve} disabled={busy}
            data-testid="invoice-approve-btn"
            className="h-11 px-4 rounded-xl bg-emerald-600 text-white inline-flex items-center gap-2 hover:bg-emerald-700 disabled:opacity-60">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />} Approve
          </button>
        )}
      </div>

      <div className="mt-6 grid grid-cols-12 gap-6">
        <div className="col-span-12 lg:col-span-8 space-y-6">
          <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm">
            <div className="text-[12px] font-semibold uppercase tracking-[0.08em] text-stone-500 mb-3">Line items</div>
            <table className="w-full text-[13px]">
              <thead>
                <tr className="text-left text-[11px] text-stone-500 border-b border-stone-100">
                  <th className="py-2">Description</th>
                  <th className="py-2 text-right">Qty</th>
                  <th className="py-2 text-right">Unit</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {(inv.line_items || []).map((li, i) => (
                  <tr key={i} className="border-b border-stone-50">
                    <td className="py-2.5">{li.description}</td>
                    <td className="py-2.5 text-right tabular">{li.quantity}</td>
                    <td className="py-2.5 text-right tabular">{formatZAR(li.unit_price)}</td>
                    <td className="py-2.5 text-right tabular font-medium">{formatZAR(li.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-4 max-w-xs ml-auto space-y-1.5 text-[13px]">
              <div className="flex justify-between"><span className="text-stone-500">Subtotal</span><span className="tabular">{formatZAR(inv.subtotal)}</span></div>
              <div className="flex justify-between"><span className="text-stone-500">VAT</span><span className="tabular">{formatZAR(inv.vat)}</span></div>
              <div className="flex justify-between pt-1.5 border-t border-stone-100 font-semibold text-stone-900"><span>Total</span><span className="tabular">{formatZAR(inv.total)}</span></div>
            </div>
          </div>

          {inv.anomalies?.length > 0 && (
            <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm">
              <div className="text-[12px] font-semibold uppercase tracking-[0.08em] text-stone-500 mb-3">Anomalies I've flagged</div>
              <ul className="space-y-3">
                {inv.anomalies.map((a, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${RISK[a.severity] || RISK.low}`}>
                      <AlertTriangle className="w-4 h-4" />
                    </div>
                    <div className="flex-1">
                      <div className="text-[13.5px] font-medium text-stone-900 capitalize">{a.code.replace(/_/g, " ")}</div>
                      <div className="text-[12.5px] text-stone-600">{a.message}</div>
                    </div>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full border capitalize ${RISK[a.severity]}`}>{a.severity}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="col-span-12 lg:col-span-4 space-y-6">
          <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm">
            <div className="flex items-start gap-3">
              <AvaAvatar size={36} withHalo />
              <div className="flex-1">
                <div className="font-display text-[16px] text-stone-900">Ava's reasoning</div>
                <p className="mt-2 text-[13px] text-stone-700 leading-relaxed">{inv.ava_reasoning || "No additional reasoning recorded."}</p>
                <div className="mt-3 text-[11px] text-stone-500">Confidence: <span className="font-semibold text-stone-700">{Math.round((inv.confidence || 0) * 100)}%</span></div>
              </div>
            </div>
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm space-y-2 text-[13px]">
            <div className="flex justify-between"><span className="text-stone-500">PO number</span><span>{inv.po_number || "—"}</span></div>
            <div className="flex justify-between"><span className="text-stone-500">Due date</span><span>{inv.due_date ? formatDate(inv.due_date) : "—"}</span></div>
            <div className="flex justify-between"><span className="text-stone-500">Currency</span><span>{inv.currency}</span></div>
            <div className="flex justify-between"><span className="text-stone-500">Direction</span><span className="capitalize">{inv.direction}</span></div>
            {inv.source_file && (
              <div className="flex justify-between gap-2"><span className="text-stone-500">Source</span><span className="text-stone-700 truncate text-right inline-flex items-center gap-1"><FileText className="w-3.5 h-3.5" /> {inv.source_file.split("_").slice(1).join("_") || inv.source_file}</span></div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
