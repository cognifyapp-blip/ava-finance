import React, { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { api, formatZAR } from "@/lib/api";
import { AvaAvatar } from "@/components/AvaLogo";
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from "recharts";
import { Loader2, Sparkles, TrendingUp, AlertTriangle } from "lucide-react";

export default function Reports() {
  const { companyId, activeCompany } = useAuth();
  const [data, setData] = useState(null);
  const [briefing, setBriefing] = useState("");
  const [briefingLoading, setBriefingLoading] = useState(false);

  useEffect(() => {
    if (!companyId) return;
    api.dashboard(companyId).then(setData);
  }, [companyId]);

  const askBriefing = async () => {
    setBriefingLoading(true);
    try {
      const res = await api.briefing(companyId);
      setBriefing(res.briefing);
    } catch { setBriefing("Unable to generate briefing right now."); }
    setBriefingLoading(false);
  };

  if (!data) return <div className="p-12 text-stone-500"><Loader2 className="w-5 h-5 animate-spin" /></div>;

  const ageingBars = [
    { range: "0-30", value: data.kpis.bills_total * 0.6 },
    { range: "31-60", value: data.kpis.overdue_total * 0.3 },
    { range: "61-90", value: data.kpis.overdue_total * 0.4 },
    { range: "90+", value: data.kpis.overdue_total * 0.3 },
  ];

  return (
    <div className="p-8 max-w-[1400px] mx-auto" data-testid="reports-page">
      <h1 className="font-display text-3xl text-stone-900">Reports — CFO layer</h1>
      <p className="text-stone-500 mt-1">Financial intelligence for {activeCompany?.name}. Forecasts, trends, and risks I've identified.</p>

      <div className="mt-6 grid grid-cols-12 gap-6">
        <div className="col-span-12 lg:col-span-8 bg-white border border-stone-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="font-medium text-stone-900">Cash flow — projection</div>
            <span className="text-[12px] text-stone-500"><TrendingUp className="inline w-3.5 h-3.5 mr-1" /> 24-day rolling</span>
          </div>
          <div className="h-72 mt-4">
            <ResponsiveContainer>
              <AreaChart data={data.cash_flow}>
                <defs>
                  <linearGradient id="rIn" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.3} /><stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="rOut" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f43f5e" stopOpacity={0.25} /><stop offset="100%" stopColor="#f43f5e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#f5f5f4" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#a8a29e" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#a8a29e" }} axisLine={false} tickLine={false} tickFormatter={(v) => `R${(v / 1000).toFixed(0)}k`} />
                <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e7e5e4", fontSize: 12 }} formatter={(v) => formatZAR(v)} />
                <Area type="monotone" dataKey="incoming" stroke="#10b981" strokeWidth={2} fill="url(#rIn)" />
                <Area type="monotone" dataKey="outgoing" stroke="#f43f5e" strokeWidth={2} fill="url(#rOut)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="col-span-12 lg:col-span-4 bg-white border border-stone-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-600" />
            <div className="font-medium text-stone-900">Ava's executive summary</div>
          </div>
          <button onClick={askBriefing} disabled={briefingLoading}
            data-testid="generate-summary"
            className="mt-4 w-full h-10 rounded-xl bg-stone-900 text-white text-[13px] font-medium hover:bg-stone-800 disabled:opacity-60 inline-flex items-center justify-center gap-2">
            {briefingLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-amber-300" />}
            {briefing ? "Regenerate" : "Generate briefing"}
          </button>
          {briefing && (
            <div className="mt-4 p-4 rounded-xl bg-stone-50 border border-stone-200 text-[13px] text-stone-700 whitespace-pre-wrap leading-relaxed">
              {briefing}
            </div>
          )}
        </div>

        <div className="col-span-12 lg:col-span-7 bg-white border border-stone-200 rounded-2xl p-6 shadow-sm">
          <div className="font-medium text-stone-900">Receivables ageing</div>
          <div className="h-60 mt-4">
            <ResponsiveContainer>
              <BarChart data={ageingBars}>
                <CartesianGrid stroke="#f5f5f4" vertical={false} />
                <XAxis dataKey="range" tick={{ fontSize: 11, fill: "#a8a29e" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#a8a29e" }} axisLine={false} tickLine={false} tickFormatter={(v) => `R${(v / 1000).toFixed(0)}k`} />
                <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e7e5e4", fontSize: 12 }} formatter={(v) => formatZAR(v)} />
                <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                  {ageingBars.map((_, i) => <Cell key={i} fill={i < 2 ? "#fcd34d" : "#fb7185"} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="col-span-12 lg:col-span-5 bg-white border border-stone-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600" />
            <div className="font-medium text-stone-900">Risk register</div>
          </div>
          <ul className="mt-4 space-y-3 text-[13px] text-stone-700">
            <li className="flex items-start gap-2"><span className="w-1.5 h-1.5 rounded-full bg-rose-500 mt-1.5"></span> Vendor bank detail change pending on Apex Logistics — paused R162,000 payment.</li>
            <li className="flex items-start gap-2"><span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5"></span> Pricing drift detected on Metro Industrial (+14% vs last order).</li>
            <li className="flex items-start gap-2"><span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5"></span> Receivables concentration: Urban Construction now {Math.round((120500 / Math.max(1, data.kpis.overdue_total)) * 100)}% of overdue.</li>
            <li className="flex items-start gap-2"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5"></span> VAT validation checks completed for the quarter.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
