import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  CheckCircle2, AlertTriangle, AlertOctagon, Info, FileText, Receipt,
  Wallet, AlertCircle, ThumbsUp, ThumbsDown, MessageCircle, ArrowRight,
  Loader2, Sparkles,
} from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from "recharts";
import { useAuth } from "@/lib/auth";
import { api, formatZAR, formatNumber, timeAgo } from "@/lib/api";
import { AvaAvatar } from "@/components/AvaLogo";

const KPI_TILES = [
  { key: "invoices", icon: FileText, color: "emerald", title: "Invoices processed" },
  { key: "bills", icon: Receipt, color: "amber", title: "Bills to pay" },
  { key: "cash", icon: Wallet, color: "indigo", title: "Cash position" },
  { key: "overdue", icon: AlertCircle, color: "rose", title: "Overdue invoices" },
];

const COLOR_MAP = {
  emerald: "bg-emerald-50 text-emerald-600",
  amber: "bg-amber-50 text-amber-700",
  indigo: "bg-indigo-50 text-indigo-600",
  rose: "bg-rose-50 text-rose-600",
};

const ICON_FOR = (k) => ({
  check: <CheckCircle2 className="w-4 h-4 text-emerald-600" />,
  alert: <AlertTriangle className="w-4 h-4 text-amber-600" />,
  warn: <AlertOctagon className="w-4 h-4 text-rose-600" />,
  info: <Info className="w-4 h-4 text-indigo-500" />,
}[k] || <Info className="w-4 h-4 text-stone-400" />);

const RISK_BADGE = {
  high: "text-rose-700 bg-rose-50 border-rose-100",
  medium: "text-amber-700 bg-amber-50 border-amber-100",
  low: "text-emerald-700 bg-emerald-50 border-emerald-100",
};

export default function Dashboard() {
  const { user, companyId, activeCompany } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [briefing, setBriefing] = useState("");
  const [briefingLoading, setBriefingLoading] = useState(false);
  const nav = useNavigate();

  useEffect(() => {
    if (!companyId) return;
    setLoading(true);
    api.dashboard(companyId).then((d) => setData(d)).finally(() => setLoading(false));
  }, [companyId]);

  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 18) return "Good afternoon";
    return "Good evening";
  }, []);

  const tileValue = (k) => {
    if (!data) return "—";
    const { kpis } = data;
    if (k === "invoices") return formatNumber(kpis.invoices_processed_today);
    if (k === "bills") return formatNumber(kpis.bills_count);
    if (k === "cash") return formatZAR(kpis.cash_position);
    if (k === "overdue") return formatNumber(kpis.overdue_count);
  };

  const tileSubline = (k) => {
    if (!data) return null;
    const { kpis } = data;
    if (k === "invoices") return <span className="text-emerald-700">{kpis.invoices_auto_approved} auto-approved</span>;
    if (k === "bills") return <span className="text-amber-700">{formatZAR(kpis.bills_total)} total</span>;
    if (k === "cash") return <span className="text-indigo-700">Updated just now</span>;
    if (k === "overdue") return <span className="text-rose-700">{formatZAR(kpis.overdue_total)} overdue</span>;
  };

  const askBriefing = async () => {
    setBriefingLoading(true);
    setBriefing("");
    try {
      const res = await api.briefing(companyId);
      setBriefing(res.briefing);
    } catch (e) {
      setBriefing("I couldn't reach my analysis layer just now. Please try again.");
    } finally {
      setBriefingLoading(false);
    }
  };

  if (loading || !data) {
    return (
      <div className="p-12 flex items-center gap-3 text-stone-500">
        <Loader2 className="w-5 h-5 animate-spin" /> Loading your morning update…
      </div>
    );
  }

  return (
    <div className="p-8 max-w-[1480px] mx-auto" data-testid="dashboard">
      {/* Greeting */}
      <div className="rise">
        <h1 className="font-display text-4xl tracking-tight text-stone-900">
          {greeting}, {user?.name?.split(" ")[0]} <span className="inline-block">👋</span>
        </h1>
        <p className="mt-1.5 text-stone-500">I've prepared your morning update for {activeCompany?.name}.</p>
      </div>

      {/* KPI tiles */}
      <div className="mt-7 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        {KPI_TILES.map((t, i) => (
          <div
            key={t.key}
            data-testid={`kpi-${t.key}`}
            className="relative bg-white border border-stone-200/80 rounded-2xl p-5 shadow-[0_1px_2px_rgba(28,25,23,0.04)] hover:shadow-md transition-shadow tile-noise rise"
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <div className="flex items-start justify-between">
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${COLOR_MAP[t.color]}`}>
                <t.icon className="w-5 h-5" strokeWidth={1.8} />
              </div>
            </div>
            <div className="mt-5 text-[13px] text-stone-500">{t.title}</div>
            <div className="mt-1 flex items-baseline gap-2">
              <div className="text-3xl font-semibold tabular text-stone-900">{tileValue(t.key)}</div>
              {t.key === "invoices" && <span className="text-xs text-stone-400">Today</span>}
              {t.key === "bills" && <span className="text-xs text-stone-400">Next 7 days</span>}
              {t.key === "cash" && <span className="text-xs text-stone-400">Available</span>}
              {t.key === "overdue" && <span className="text-xs text-stone-400">Total</span>}
            </div>
            <div className="mt-3 text-[12px] font-medium">{tileSubline(t.key)}</div>
          </div>
        ))}
      </div>

      {/* Main grid */}
      <div className="mt-6 grid grid-cols-12 gap-6">
        {/* Left col: Ava chat card */}
        <div className="col-span-12 lg:col-span-8 space-y-6">
          <div className="bg-white border border-stone-200/80 rounded-2xl p-6 shadow-sm rise" data-testid="ava-morning-card">
            <div className="flex items-start gap-3">
              <AvaAvatar size={40} withHalo />
              <div className="flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="font-display text-[18px] text-stone-900">Ava</span>
                  <span className="text-xs text-stone-400">{new Date().toLocaleTimeString("en-ZA", { hour: "2-digit", minute: "2-digit" })}</span>
                </div>
                <p className="mt-2 text-[15px] text-stone-700 leading-relaxed">
                  Good morning {user?.name?.split(" ")[0]},
                </p>
                <p className="mt-2 text-[15px] text-stone-700 leading-relaxed">
                  I've completed the overnight processing and found a few items that need your attention.
                  Please review the highlights below.
                </p>

                {/* Highlights block */}
                <div className="mt-5 rounded-2xl bg-stone-50/70 border border-stone-200/70 p-5">
                  <div className="text-[13px] font-semibold text-stone-900 mb-3">Today's highlights</div>
                  <ul className="space-y-3">
                    {data.morning_brief.items.map((it, i) => (
                      <li key={i} className="flex items-start gap-3 text-[14px]">
                        <span className="mt-0.5 shrink-0">{ICON_FOR(it.icon)}</span>
                        <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-1">
                          <div className="font-medium text-stone-900">{it.title}</div>
                          <div className="text-stone-500">{it.detail}</div>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-5 flex items-center justify-between">
                    <div className="flex gap-1.5">
                      <button data-testid="brief-thumbs-up" className="w-9 h-9 rounded-lg border border-stone-200 hover:bg-stone-100 flex items-center justify-center"><ThumbsUp className="w-4 h-4 text-stone-500" /></button>
                      <button data-testid="brief-thumbs-down" className="w-9 h-9 rounded-lg border border-stone-200 hover:bg-stone-100 flex items-center justify-center"><ThumbsDown className="w-4 h-4 text-stone-500" /></button>
                      <button data-testid="brief-comment" className="w-9 h-9 rounded-lg border border-stone-200 hover:bg-stone-100 flex items-center justify-center"><MessageCircle className="w-4 h-4 text-stone-500" /></button>
                    </div>
                    <button
                      data-testid="brief-full-summary"
                      onClick={askBriefing}
                      className="text-[13px] font-medium text-stone-700 hover:text-stone-900 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-200 hover:bg-stone-50"
                    >
                      {briefingLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-amber-600" />}
                      View full summary
                    </button>
                  </div>
                  {briefing && (
                    <div className="mt-4 p-4 rounded-xl bg-white border border-stone-200 text-[13px] text-stone-700 whitespace-pre-wrap leading-relaxed">
                      {briefing}
                    </div>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap gap-2">
                  {["Why is cash low in 14 days?", "Show overdue invoices", "Let's review the flagged items"].map((q) => (
                    <button
                      key={q}
                      onClick={() => nav(`/ava?q=${encodeURIComponent(q)}`)}
                      className="px-3.5 py-2 rounded-xl bg-white border border-stone-200 text-[13px] text-stone-700 hover:border-amber-300 hover:bg-amber-50/40 transition"
                      data-testid={`suggested-${q.slice(0,12).replace(/\s/g,'-')}`}
                    >
                      {q}
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => nav("/ava")}
                  className="mt-4 w-full flex items-center gap-3 p-3 rounded-xl bg-stone-50 border border-stone-200 hover:bg-white text-left transition"
                  data-testid="open-ava-chat"
                >
                  <span className="text-stone-400 text-[14px] flex-1">Message Ava…</span>
                  <ArrowRight className="w-4 h-4 text-stone-400" />
                </button>
              </div>
            </div>
          </div>

          {/* Cash flow chart */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-stone-200/80 rounded-2xl p-6 shadow-sm md:col-span-1" data-testid="cash-flow-chart">
              <div className="flex items-center justify-between mb-2">
                <div className="font-medium text-stone-900">Cash flow overview</div>
                <div className="flex gap-4 text-[12px]">
                  <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-emerald-500"></span>Incoming</span>
                  <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-rose-500"></span>Outgoing</span>
                </div>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.cash_flow}>
                    <defs>
                      <linearGradient id="gIn" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10b981" stopOpacity={0.25} />
                        <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="gOut" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#f43f5e" stopOpacity={0.2} />
                        <stop offset="100%" stopColor="#f43f5e" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f5f5f4" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#a8a29e" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "#a8a29e" }} axisLine={false} tickLine={false} tickFormatter={(v) => `R${(v / 1000).toFixed(0)}k`} />
                    <Tooltip
                      contentStyle={{ borderRadius: 12, border: "1px solid #e7e5e4", fontSize: 12 }}
                      formatter={(v) => formatZAR(v)}
                    />
                    <Area type="monotone" dataKey="incoming" stroke="#10b981" strokeWidth={2} fill="url(#gIn)" />
                    <Area type="monotone" dataKey="outgoing" stroke="#f43f5e" strokeWidth={2} fill="url(#gOut)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="bg-white border border-stone-200/80 rounded-2xl p-6 shadow-sm" data-testid="ava-insight">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-600" />
                <div className="font-medium text-stone-900">Ava's insight</div>
              </div>
              <p className="mt-3 text-[14px] text-stone-700 leading-relaxed">
                Cash is expected to drop below <span className="font-semibold">R300,000 on 2 June</span> unless
                a portion of the scheduled payment run is deferred.
              </p>
              <p className="mt-2 text-[13px] text-stone-500 leading-relaxed">
                This is due to large supplier payments aligning with delayed receivables from Urban Construction and Summit.
              </p>
              <button
                onClick={() => nav("/reports")}
                className="mt-5 px-4 py-2.5 rounded-xl bg-stone-900 text-white text-[13px] font-medium hover:bg-stone-800 inline-flex items-center gap-2"
                data-testid="full-analysis-btn"
              >
                View full analysis <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Right col */}
        <div className="col-span-12 lg:col-span-4 space-y-6">
          {/* Needs your approval */}
          <div className="bg-white border border-stone-200/80 rounded-2xl shadow-sm" data-testid="needs-approval-card">
            <div className="flex items-center justify-between px-5 pt-5">
              <div className="flex items-center gap-2">
                <div className="font-medium text-stone-900">Needs your approval</div>
                <span className="text-[11px] font-semibold bg-rose-100 text-rose-700 px-2 py-0.5 rounded-full">{data.approvals.length}</span>
              </div>
              <Link to="/approvals" className="text-[12px] font-medium text-amber-700 hover:text-amber-900">View all</Link>
            </div>
            <div className="mt-2 divide-y divide-stone-100">
              {data.approvals.slice(0, 5).map((a) => (
                <Link
                  key={a.id} to="/approvals"
                  data-testid={`approval-row-${a.id}`}
                  className="flex items-center gap-3 px-5 py-3.5 hover:bg-stone-50/70 transition"
                >
                  <div className="w-9 h-9 rounded-lg bg-rose-50 text-rose-500 flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[13px] font-medium text-stone-900 truncate">{a.title}</div>
                    <div className="text-[11px] text-stone-500 capitalize">{a.subject_type.replace("_", " ")}</div>
                  </div>
                  <div className="text-right shrink-0">
                    {a.amount ? <div className="text-[13px] font-semibold tabular text-stone-900">{formatZAR(a.amount)}</div> : null}
                    <div className={`mt-0.5 inline-block text-[10px] px-2 py-0.5 rounded-full border capitalize ${RISK_BADGE[a.risk] || RISK_BADGE.low}`}>
                      {a.risk} risk
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Tasks Ava is working on */}
          <div className="bg-white border border-stone-200/80 rounded-2xl shadow-sm" data-testid="tasks-card">
            <div className="flex items-center justify-between px-5 pt-5">
              <div className="font-medium text-stone-900">Tasks Ava is working on</div>
              <Link to="/workfeed" className="text-[12px] font-medium text-amber-700 hover:text-amber-900">View all</Link>
            </div>
            <ul className="mt-3 divide-y divide-stone-100">
              {data.tasks.slice(0, 5).map((t) => (
                <li key={t.id} className="flex items-center gap-3 px-5 py-3" data-testid={`task-${t.id}`}>
                  <div className={`w-2.5 h-2.5 rounded-full ${t.status === "completed" ? "bg-emerald-500" : "bg-amber-500 animate-pulse"}`}></div>
                  <div className="flex-1 text-[13px] text-stone-700">{t.title}</div>
                  <div className="text-[11px] text-stone-500 capitalize">
                    {t.status === "in_progress" ? "In progress" : t.status}
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Top overdue clients */}
          <div className="bg-white border border-stone-200/80 rounded-2xl shadow-sm" data-testid="top-overdue-card">
            <div className="flex items-center justify-between px-5 pt-5">
              <div className="font-medium text-stone-900">Top overdue clients</div>
              <Link to="/receivables" className="text-[12px] font-medium text-amber-700 hover:text-amber-900">View all</Link>
            </div>
            <ul className="mt-3 divide-y divide-stone-100">
              {data.top_overdue_clients.length === 0 && <li className="px-5 py-4 text-[13px] text-stone-500">No overdue clients 🎉</li>}
              {data.top_overdue_clients.map((c) => (
                <li key={c.name} className="flex items-center gap-3 px-5 py-3" data-testid={`overdue-${c.name}`}>
                  <div className="flex-1 text-[13px] font-medium text-stone-900 truncate">{c.name}</div>
                  <div className="text-[13px] tabular text-stone-900">{formatZAR(c.amount)}</div>
                  <div className="text-[11px] text-stone-500 ml-3">{c.days} days</div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
