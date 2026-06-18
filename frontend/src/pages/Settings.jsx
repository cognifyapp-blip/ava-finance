import React, { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { AvaAvatar } from "@/components/AvaLogo";
import { Loader2, Building2, Users, Check, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";

const AUTONOMY = [
  { lvl: 1, name: "Observer", desc: "No actions — insights only." },
  { lvl: 2, name: "Assistant", desc: "Prepares work, requires approval for execution." },
  { lvl: 3, name: "Trusted Teammate", desc: "Executes low-risk tasks, asks for medium-risk." },
  { lvl: 4, name: "Autonomous Operator", desc: "Executes most workflows, escalates exceptions." },
  { lvl: 5, name: "Elite Finance Employee", desc: "Full autonomy within policy constraints." },
];

export default function Settings() {
  const { activeCompany, refreshCompanies, user, firm } = useAuth();
  const [lvl, setLvl] = useState(activeCompany?.autonomy_level || 3);
  const [saving, setSaving] = useState(false);
  const [users, setUsers] = useState([]);
  const [addOpen, setAddOpen] = useState(false);
  const [newUser, setNewUser] = useState({ name: "", email: "", password: "", role: "accountant" });

  useEffect(() => { setLvl(activeCompany?.autonomy_level || 3); }, [activeCompany]);
  useEffect(() => { api.users().then(setUsers).catch(() => {}); }, []);

  const save = async (n) => {
    setLvl(n); setSaving(true);
    try {
      await api.setAutonomy(activeCompany.id, n);
      await refreshCompanies();
      toast.success(`Autonomy set to Level ${n}`);
    } catch (e) {
      toast.error(e.response?.data?.detail || "Failed");
    } finally { setSaving(false); }
  };

  const addUser = async () => {
    try {
      await api.createUser(newUser);
      toast.success("User added");
      setAddOpen(false);
      setNewUser({ name: "", email: "", password: "", role: "accountant" });
      api.users().then(setUsers);
    } catch (e) { toast.error(e.response?.data?.detail || "Failed"); }
  };

  return (
    <div className="p-8 max-w-[1100px] mx-auto" data-testid="settings-page">
      <h1 className="font-display text-3xl text-stone-900">Settings</h1>
      <p className="text-stone-500 mt-1">Firm-level configuration, autonomy, and team management.</p>

      <div className="mt-6 bg-white border border-stone-200 rounded-2xl p-6 shadow-sm">
        <div className="flex items-start gap-4">
          <AvaAvatar size={44} withHalo />
          <div className="flex-1">
            <div className="font-medium text-stone-900">Ava's autonomy — {activeCompany?.name}</div>
            <p className="text-[13px] text-stone-500 mt-1">Choose how much initiative I take on this client.</p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-1 md:grid-cols-5 gap-2">
          {AUTONOMY.map((a) => (
            <button
              key={a.lvl} onClick={() => save(a.lvl)} disabled={saving}
              data-testid={`autonomy-level-${a.lvl}`}
              className={`p-4 rounded-2xl border text-left transition relative ${lvl === a.lvl
                ? "border-amber-400 bg-amber-50/60 shadow-sm" : "border-stone-200 bg-white hover:border-stone-300"}`}
            >
              <div className="text-[11px] uppercase tracking-[0.08em] text-stone-500">Level {a.lvl}</div>
              <div className="font-display text-[15px] mt-0.5 text-stone-900">{a.name}</div>
              <div className="text-[11.5px] text-stone-500 mt-1 leading-relaxed">{a.desc}</div>
              {lvl === a.lvl && <Check className="w-4 h-4 text-amber-600 absolute top-3 right-3" />}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 bg-white border border-stone-200 rounded-2xl p-6 shadow-sm">
        <div className="flex items-start gap-4">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center"><Building2 className="w-5 h-5" /></div>
          <div className="flex-1">
            <div className="font-medium text-stone-900">Firm</div>
            <div className="text-[13px] text-stone-500">{firm?.name} · plan {firm?.subscription_plan}</div>
          </div>
        </div>
      </div>

      <div className="mt-6 bg-white border border-stone-200 rounded-2xl shadow-sm">
        <div className="p-5 flex items-center justify-between">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center"><Users className="w-5 h-5" /></div>
            <div>
              <div className="font-medium text-stone-900">Team members</div>
              <div className="text-[12px] text-stone-500">Invite finance staff with role-based permissions.</div>
            </div>
          </div>
          {user?.role === "admin" && (
            <button onClick={() => setAddOpen(true)} data-testid="add-user-btn"
              className="h-9 px-3 rounded-lg bg-stone-900 text-white text-[13px] inline-flex items-center gap-1.5 hover:bg-stone-800"><Plus className="w-3.5 h-3.5" /> Add user</button>
          )}
        </div>
        <div className="divide-y divide-stone-100 border-t border-stone-100">
          {users.map((u) => (
            <div key={u.id} className="px-5 py-3.5 flex items-center gap-3 text-[13.5px]" data-testid={`user-${u.id}`}>
              <div className="w-9 h-9 rounded-full bg-stone-200 flex items-center justify-center text-[12px] font-semibold text-stone-700">{u.name.slice(0,1)}</div>
              <div className="flex-1">
                <div className="font-medium text-stone-900">{u.name}</div>
                <div className="text-[11.5px] text-stone-500">{u.email}</div>
              </div>
              <div className="text-[11px] uppercase tracking-[0.08em] text-stone-500">{u.role.replace("_", " ")}</div>
            </div>
          ))}
        </div>
      </div>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle className="font-display">Invite a team member</DialogTitle></DialogHeader>
          <div className="space-y-3">
            {[
              ["name", "Full name"], ["email", "Email"], ["password", "Temp password"],
            ].map(([k, l]) => (
              <label key={k} className="block">
                <span className="text-[11px] uppercase tracking-[0.08em] text-stone-500">{l}</span>
                <input
                  data-testid={`new-user-${k}`}
                  type={k === "password" ? "password" : k === "email" ? "email" : "text"}
                  value={newUser[k]} onChange={(e) => setNewUser({ ...newUser, [k]: e.target.value })}
                  className="mt-1 w-full h-10 px-3 rounded-xl border border-stone-200 outline-none focus:border-amber-400"
                />
              </label>
            ))}
            <label className="block">
              <span className="text-[11px] uppercase tracking-[0.08em] text-stone-500">Role</span>
              <select
                data-testid="new-user-role"
                value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                className="mt-1 w-full h-10 px-3 rounded-xl border border-stone-200 bg-white">
                {["admin", "cfo", "finance_manager", "procurement_manager", "accountant", "viewer"].map((r) =>
                  <option key={r} value={r}>{r.replace("_", " ")}</option>)}
              </select>
            </label>
          </div>
          <DialogFooter>
            <button onClick={addUser} data-testid="add-user-submit"
              className="h-10 px-4 rounded-xl bg-stone-900 text-white hover:bg-stone-800">Invite user</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
