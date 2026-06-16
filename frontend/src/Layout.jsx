import React, { useEffect, useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { Sidebar } from "@/components/Sidebar";
import { Topbar } from "@/components/Topbar";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";

export default function Layout() {
  const { user, loading, companyId } = useAuth();
  const nav = useNavigate();
  const [approvalsCount, setApprovalsCount] = useState(0);

  useEffect(() => {
    if (!loading && !user) nav("/login");
  }, [loading, user, nav]);

  useEffect(() => {
    if (!companyId) return;
    let mounted = true;
    api.approvals(companyId).then((rows) => mounted && setApprovalsCount(rows.length)).catch(() => {});
    return () => { mounted = false; };
  }, [companyId]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FDFCF8]">
        <div className="text-stone-500 font-display text-lg">Loading Ava…</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#FDFCF8] text-stone-900 font-body">
      <Sidebar approvalsCount={approvalsCount} />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar approvalsCount={approvalsCount} />
        <main className="flex-1 overflow-y-auto thin-scroll">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
