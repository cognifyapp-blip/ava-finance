import React, { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { api, formatZAR } from "@/lib/api";
import { Loader2, Building, User } from "lucide-react";

export default function Contacts() {
  const { companyId } = useAuth();
  const [tab, setTab] = useState("vendors");
  const [vendors, setVendors] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!companyId) return;
    setLoading(true);
    Promise.all([api.vendors(companyId), api.customers(companyId)])
      .then(([v, c]) => { setVendors(v); setCustomers(c); })
      .finally(() => setLoading(false));
  }, [companyId]);

  const rows = tab === "vendors" ? vendors : customers;

  return (
    <div className="p-8 max-w-[1200px] mx-auto" data-testid="contacts-page">
      <h1 className="font-display text-3xl text-stone-900">Contacts</h1>
      <p className="text-stone-500 mt-1">Vendors and customers. I monitor changes in bank details and behaviour patterns.</p>

      <div className="mt-6 flex items-center gap-2 border-b border-stone-200">
        {[["vendors", "Vendors"], ["customers", "Customers"]].map(([k, l]) => (
          <button key={k} data-testid={`contacts-tab-${k}`} onClick={() => setTab(k)}
            className={`px-4 py-3 text-[13px] font-medium border-b-2 -mb-px transition ${tab === k ? "border-amber-600 text-stone-900" : "border-transparent text-stone-500 hover:text-stone-800"}`}>
            {l}
          </button>
        ))}
      </div>

      <div className="mt-6 bg-white border border-stone-200 rounded-2xl shadow-sm overflow-hidden">
        {loading ? <div className="p-10 flex justify-center text-stone-500"><Loader2 className="w-5 h-5 animate-spin" /></div> : (
          <div className="divide-y divide-stone-100">
            {rows.map((r) => (
              <div key={r.id} className="p-5 flex items-center gap-4" data-testid={`contact-${r.id}`}>
                <div className="w-10 h-10 rounded-xl bg-stone-100 text-stone-600 flex items-center justify-center">
                  {tab === "vendors" ? <Building className="w-5 h-5" /> : <User className="w-5 h-5" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[14px] font-semibold text-stone-900">{r.name}</div>
                  <div className="text-[12px] text-stone-500 truncate">{r.email || "—"}</div>
                </div>
                {tab === "vendors" && (
                  <>
                    <div className="text-[12px] text-stone-500 hidden md:block">{r.bank_name} {r.bank_account}</div>
                    <div className="text-right">
                      <div className={`text-[11px] px-2 py-0.5 rounded-full ${r.risk_score > 0.3 ? "bg-rose-50 text-rose-700" : r.risk_score > 0.15 ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}>
                        Risk {(r.risk_score * 100).toFixed(0)}%
                      </div>
                    </div>
                  </>
                )}
                {tab === "customers" && (
                  <>
                    <div className="text-[12px] text-stone-500 hidden md:block">{r.payment_terms_days} day terms</div>
                    <div className="text-right text-[12px] text-stone-500">{formatZAR(r.credit_limit)} limit</div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
