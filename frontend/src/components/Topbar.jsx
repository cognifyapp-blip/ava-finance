import React from "react";
import { Bell, Search, ChevronDown, LogOut, Building2 } from "lucide-react";
import { useAuth } from "@/lib/auth";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent,
  DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

export function Topbar({ approvalsCount = 0 }) {
  const { user, firm, companies, companyId, setCompanyId, logout } = useAuth();
  const company = companies.find((c) => c.id === companyId);
  const initials = (user?.name || "?")
    .split(" ").map((s) => s[0]).slice(0, 2).join("").toUpperCase();

  return (
    <header className="h-16 bg-[#FDFCF8] border-b border-stone-200 px-6 flex items-center gap-4" data-testid="topbar">
      <div className="flex-1 max-w-xl">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
          <input
            data-testid="global-search"
            placeholder="Search invoices, vendors, transactions…"
            className="w-full h-10 pl-10 pr-4 rounded-full bg-stone-100/70 border border-transparent focus:border-amber-300 focus:bg-white text-sm outline-none transition"
          />
        </div>
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            data-testid="company-switcher"
            className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl hover:bg-stone-100 transition group"
          >
            <div className={`w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center text-amber-800 font-semibold text-sm`}>
              {(company?.name || firm?.name || "?").slice(0, 1)}
            </div>
            <div className="text-left leading-tight">
              <div className="text-[13px] font-semibold text-stone-900">{company?.name || "Select company"}</div>
              <div className="text-[11px] text-amber-700">Switch company</div>
            </div>
            <ChevronDown className="w-4 h-4 text-stone-400 group-hover:text-stone-600" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuLabel className="font-display text-base">{firm?.name}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {companies.map((c) => (
            <DropdownMenuItem
              key={c.id}
              data-testid={`company-${c.id}`}
              onClick={() => setCompanyId(c.id)}
              className={c.id === companyId ? "bg-amber-50 text-amber-900" : ""}
            >
              <Building2 className="w-4 h-4 mr-2" /> {c.name}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <button data-testid="notifications-btn"
        className="relative w-10 h-10 rounded-full hover:bg-stone-100 flex items-center justify-center">
        <Bell className="w-[18px] h-[18px] text-stone-600" />
        {approvalsCount > 0 && (
          <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-[#FDFCF8]">
            {approvalsCount}
          </span>
        )}
      </button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button data-testid="user-menu-btn" className="flex items-center gap-2 pr-1 pl-1 py-1 rounded-full hover:bg-stone-100">
            <div className="w-9 h-9 rounded-full overflow-hidden bg-stone-200">
              {user?.avatar_url ? <img src={user.avatar_url} alt="" className="w-full h-full object-cover" /> :
                <div className="w-full h-full flex items-center justify-center text-sm font-semibold text-stone-700">{initials}</div>}
            </div>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>
            <div className="leading-tight">
              <div className="font-medium text-stone-900">{user?.name}</div>
              <div className="text-xs text-stone-500">{user?.email}</div>
              <div className="text-xs text-stone-500 capitalize">Role: {user?.role?.replace("_", " ")}</div>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={logout} data-testid="logout-btn">
            <LogOut className="w-4 h-4 mr-2" /> Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
