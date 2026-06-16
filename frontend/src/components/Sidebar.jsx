import React from "react";
import { NavLink } from "react-router-dom";
import {
  Home, MessageSquare, ListTodo, ShieldCheck, FileText, Receipt,
  Landmark, Users, BarChart3, Contact, Settings, Activity,
} from "lucide-react";
import { AvaWordmark, AvaAvatar } from "./AvaLogo";
import { useAuth } from "@/lib/auth";

const NAV = [
  { to: "/", label: "Home", icon: Home, end: true, testId: "nav-home" },
  { to: "/ava", label: "Ava Chat", icon: MessageSquare, testId: "nav-ava" },
  { to: "/workfeed", label: "Workfeed", icon: ListTodo, testId: "nav-workfeed" },
  { to: "/approvals", label: "Approvals", icon: ShieldCheck, badge: "approvals", testId: "nav-approvals" },
  { to: "/invoices", label: "Invoices", icon: FileText, testId: "nav-invoices" },
  { to: "/bills", label: "Bills", icon: Receipt, testId: "nav-bills" },
  { to: "/banking", label: "Banking", icon: Landmark, testId: "nav-banking" },
  { to: "/receivables", label: "Receivables", icon: Users, testId: "nav-receivables" },
  { to: "/reports", label: "Reports", icon: BarChart3, testId: "nav-reports" },
  { to: "/contacts", label: "Contacts", icon: Contact, testId: "nav-contacts" },
  { to: "/audit", label: "Audit Trail", icon: Activity, testId: "nav-audit" },
  { to: "/settings", label: "Settings", icon: Settings, testId: "nav-settings" },
];

const AUTONOMY_LABELS = ["Observer", "Assistant", "Trusted Teammate", "Autonomous Operator", "Elite Finance Employee"];

export function Sidebar({ approvalsCount = 0 }) {
  const { activeCompany } = useAuth();
  const lvl = activeCompany?.autonomy_level || 3;
  return (
    <aside className="w-64 shrink-0 bg-[#F8F4EC] border-r border-stone-200 flex flex-col" data-testid="sidebar">
      <div className="px-5 py-5 border-b border-stone-200/70">
        <AvaWordmark height={32} />
      </div>
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto thin-scroll">
        {NAV.map((n) => (
          <NavLink
            key={n.to} to={n.to} end={n.end}
            data-testid={n.testId}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[14px] font-medium transition-all group ` +
              (isActive
                ? "bg-white text-stone-900 shadow-sm border border-stone-200/80"
                : "text-stone-600 hover:bg-white/60 hover:text-stone-900")
            }
          >
            <n.icon className="w-[18px] h-[18px]" strokeWidth={1.8} />
            <span className="flex-1">{n.label}</span>
            {n.badge === "approvals" && approvalsCount > 0 && (
              <span className="text-[11px] font-semibold bg-rose-100 text-rose-700 px-2 py-0.5 rounded-full">
                {approvalsCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto p-4">
        <div className="rounded-2xl bg-white border border-stone-200 p-4 shadow-sm" data-testid="autonomy-widget">
          <div className="flex items-center gap-3">
            <AvaAvatar size={40} withHalo online />
            <div className="flex-1 min-w-0">
              <div className="font-display text-[15px] text-stone-900 leading-tight">Ava</div>
              <div className="text-[11px] text-stone-500">AI Finance Employee · Online</div>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">Autonomy</span>
            <NavLink to="/settings" className="text-[11px] font-semibold text-amber-700 hover:text-amber-900">Manage</NavLink>
          </div>
          <div className="mt-1 text-[13px] text-stone-700">
            Level {lvl} — {AUTONOMY_LABELS[lvl - 1]}
          </div>
          <div className="mt-2 flex gap-1">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className={`h-1.5 flex-1 rounded-full ${i <= lvl ? "bg-gradient-to-r from-amber-300 to-amber-600" : "bg-stone-200"}`} />
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
