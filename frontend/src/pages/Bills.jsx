import React, { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { api, formatZAR, formatDate } from "@/lib/api";
import { Loader2, Receipt } from "lucide-react";

export default function Bills() {
  const { companyId } = useAuth();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!companyId) return;
    setLoading(true);
    api.bills(companyId).then(setRows).finally(() => setLoading(false));
  }, [companyId]);

  const total = rows.reduce((s, b) => s + (b.amount || 0), 0);

  return (
    <div className="p-8 max-w-[1100px] mx-auto" data-testid="bills-page">
      <h1 className="font-display text-3xl text-stone-900">Bills</h1>
      <p className="text-stone-500 mt-1">Scheduled supplier payments. I prepare and route these per your autonomy policy.</p>

      <div className="mt-6 grid grid-cols-3 gap-5">
        <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm">
          <div className="text-[12px] text-stone-500">Total scheduled</div>
          <div className="text-2xl font-semibold tabular mt-1">{formatZAR(total)}</div>
        </div>
        <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm">
          <div className="text-[12px] text-stone-500">Bills count</div>
          <div className="text-2xl font-semibold tabular mt-1">{rows.length}</div>
        </div>
        <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm">
          <div className="text-[12px] text-stone-500">Next due</div>
          <div className="text-2xl font-semibold mt-1">{rows[0] ? formatDate(rows[0].due_date) : "—"}</div>
        </div>
      </div>

      <div className="mt-6 bg-white border border-stone-200 rounded-2xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-10 flex justify-center text-stone-500"><Loader2 className="w-5 h-5 animate-spin" /></div>
        ) : rows.length === 0 ? (
          <div className="p-12 text-center text-stone-500">
            <Receipt className="w-8 h-8 mx-auto text-stone-300" />
            <div className="mt-3">No bills scheduled.</div>
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            <div className="grid grid-cols-12 px-5 py-3 text-[11px] uppercase tracking-[0.08em] text-stone-500 font-semibold">
              <div className="col-span-6">Vendor</div>
              <div className="col-span-3">Due</div>
              <div className="col-span-2 text-right">Amount</div>
              <div className="col-span-1 text-right">Status</div>
            </div>
            {rows.map((b) => (
              <div key={b.id} className="grid grid-cols-12 px-5 py-3.5 items-center text-[13.5px]" data-testid={`bill-${b.id}`}>
                <div className="col-span-6 font-medium text-stone-900">{b.vendor_name}</div>
                <div className="col-span-3 text-stone-500">{formatDate(b.due_date)}</div>
                <div className="col-span-2 text-right tabular font-semibold">{formatZAR(b.amount)}</div>
                <div className="col-span-1 text-right"><span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 capitalize">{b.status.replace("_", " ")}</span></div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
