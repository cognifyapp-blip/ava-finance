import React, { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { api, formatZAR, formatDate } from "@/lib/api";
import { Loader2, Landmark, CheckCircle2, Circle } from "lucide-react";
import { toast } from "sonner";

export default function Banking() {
  const { companyId } = useAuth();
  const [accounts, setAccounts] = useState([]);
  const [txns, setTxns] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!companyId) return;
    setLoading(true);
    const [a, t] = await Promise.all([
      api.bankAccounts(companyId), api.bankTransactions(companyId),
    ]);
    setAccounts(a); setTxns(t); setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [companyId]);

  const reconcile = async (id) => {
    try { await api.reconcile(id); toast.success("Marked reconciled"); load(); }
    catch { toast.error("Failed"); }
  };

  return (
    <div className="p-8 max-w-[1280px] mx-auto" data-testid="banking-page">
      <h1 className="font-display text-3xl text-stone-900">Banking</h1>
      <p className="text-stone-500 mt-1">Accounts and transactions. I match transactions to invoices and flag the unexplained.</p>

      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {accounts.map((a) => (
          <div key={a.id} className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm" data-testid={`bank-${a.id}`}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center"><Landmark className="w-5 h-5" /></div>
              <div className="flex-1">
                <div className="text-[14px] font-semibold text-stone-900">{a.name}</div>
                <div className="text-[11px] text-stone-500">{a.bank} · {a.account_number_masked}</div>
              </div>
            </div>
            <div className="mt-4 text-[12px] text-stone-500">Available balance</div>
            <div className="text-2xl font-semibold tabular text-stone-900">{formatZAR(a.balance)}</div>
          </div>
        ))}
      </div>

      <div className="mt-8 bg-white border border-stone-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-stone-100 font-medium text-stone-900">Transactions</div>
        {loading ? (
          <div className="p-10 flex justify-center text-stone-500"><Loader2 className="w-5 h-5 animate-spin" /></div>
        ) : (
          <div className="divide-y divide-stone-100">
            <div className="grid grid-cols-12 px-5 py-3 text-[11px] uppercase tracking-[0.08em] text-stone-500 font-semibold">
              <div className="col-span-2">Date</div>
              <div className="col-span-6">Description</div>
              <div className="col-span-2 text-right">Amount</div>
              <div className="col-span-2 text-right">Reconciled</div>
            </div>
            {txns.map((t) => (
              <div key={t.id} className="grid grid-cols-12 px-5 py-3.5 items-center text-[13.5px]" data-testid={`txn-${t.id}`}>
                <div className="col-span-2 text-stone-500">{formatDate(t.date)}</div>
                <div className="col-span-6 text-stone-700 truncate">{t.description}</div>
                <div className={`col-span-2 text-right tabular font-semibold ${t.amount < 0 ? "text-rose-600" : "text-emerald-600"}`}>{formatZAR(t.amount)}</div>
                <div className="col-span-2 text-right">
                  {t.reconciled ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 text-[12px]"><CheckCircle2 className="w-4 h-4" /> Yes</span>
                  ) : (
                    <button onClick={() => reconcile(t.id)} className="inline-flex items-center gap-1 text-stone-500 hover:text-stone-900 text-[12px]" data-testid={`reconcile-${t.id}`}><Circle className="w-4 h-4" /> Reconcile</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
