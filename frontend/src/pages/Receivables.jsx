import React, { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { api, formatZAR, formatDate } from "@/lib/api";
import { Loader2, Send } from "lucide-react";

export default function Receivables() {
  const { companyId } = useAuth();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!companyId) return;
    setLoading(true);
    api.invoices(companyId, { direction: "receivable" }).then(setRows).finally(() => setLoading(false));
  }, [companyId]);

  const overdue = rows.filter((r) => r.due_date && new Date(r.due_date) < new Date());
  const overdueTotal = overdue.reduce((s, r) => s + (r.total || 0), 0);

  return (
    <div className="p-8 max-w-[1200px] mx-auto" data-testid="receivables-page">
      <h1 className="font-display text-3xl text-stone-900">Receivables</h1>
      <p className="text-stone-500 mt-1">Customer invoices, overdue tracking and reminders.</p>

      <div className="mt-6 grid grid-cols-3 gap-5">
        <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm">
          <div className="text-[12px] text-stone-500">Total outstanding</div>
          <div className="text-2xl font-semibold tabular mt-1">{formatZAR(rows.reduce((s, r) => s + r.total, 0))}</div>
        </div>
        <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm">
          <div className="text-[12px] text-stone-500">Overdue</div>
          <div className="text-2xl font-semibold tabular mt-1 text-rose-600">{formatZAR(overdueTotal)}</div>
        </div>
        <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm">
          <div className="text-[12px] text-stone-500">Overdue invoices</div>
          <div className="text-2xl font-semibold tabular mt-1">{overdue.length}</div>
        </div>
      </div>

      <div className="mt-6 bg-white border border-stone-200 rounded-2xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-10 flex justify-center text-stone-500"><Loader2 className="w-5 h-5 animate-spin" /></div>
        ) : (
          <div className="divide-y divide-stone-100">
            <div className="grid grid-cols-12 px-5 py-3 text-[11px] uppercase tracking-[0.08em] text-stone-500 font-semibold">
              <div className="col-span-3">Invoice</div>
              <div className="col-span-3">Customer</div>
              <div className="col-span-2">Due</div>
              <div className="col-span-2 text-right">Amount</div>
              <div className="col-span-2 text-right">Action</div>
            </div>
            {rows.map((r) => {
              const isOverdue = r.due_date && new Date(r.due_date) < new Date();
              return (
                <div key={r.id} className="grid grid-cols-12 px-5 py-3.5 items-center text-[13.5px]" data-testid={`rec-${r.id}`}>
                  <div className="col-span-3 font-medium text-stone-900">{r.invoice_number}</div>
                  <div className="col-span-3 text-stone-700 truncate">{r.customer_name || "—"}</div>
                  <div className={`col-span-2 ${isOverdue ? "text-rose-600 font-medium" : "text-stone-500"}`}>{formatDate(r.due_date)}</div>
                  <div className="col-span-2 text-right tabular font-semibold">{formatZAR(r.total)}</div>
                  <div className="col-span-2 text-right">
                    <button className="text-[12px] text-amber-700 hover:text-amber-900 inline-flex items-center gap-1" data-testid={`remind-${r.id}`}>
                      <Send className="w-3.5 h-3.5" /> Send reminder
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
