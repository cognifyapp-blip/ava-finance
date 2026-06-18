import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api, tokenStore } from "./api";

const AuthCtx = createContext(null);

const COMPANY_KEY = "ava_company_id";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [firm, setFirm] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [companyId, setCompanyIdState] = useState(localStorage.getItem(COMPANY_KEY) || "");
  const [loading, setLoading] = useState(true);

  const setCompanyId = useCallback((id) => {
    setCompanyIdState(id);
    if (id) localStorage.setItem(COMPANY_KEY, id);
    else localStorage.removeItem(COMPANY_KEY);
  }, []);

  const hydrate = useCallback(async () => {
    const t = tokenStore.get();
    if (!t) { setLoading(false); return; }
    try {
      const res = await api.me();
      tokenStore.set(res.access_token);
      setUser(res.user); setFirm(res.firm); setCompanies(res.companies);
      const stored = localStorage.getItem(COMPANY_KEY);
      const chosen = stored && res.companies.some((c) => c.id === stored)
        ? stored : res.companies[0]?.id || "";
      setCompanyId(chosen);
    } catch (e) {
      tokenStore.clear();
    } finally { setLoading(false); }
  }, [setCompanyId]);

  useEffect(() => { hydrate(); }, [hydrate]);

  const login = async (email, password) => {
    const res = await api.login(email, password);
    tokenStore.set(res.access_token);
    setUser(res.user); setFirm(res.firm); setCompanies(res.companies);
    setCompanyId(res.companies[0]?.id || "");
    return res;
  };

  const registerFirm = async (data) => {
    // Backend now requires email verification first; no token returned here.
    return await api.registerFirm(data);
  };

  const completeVerification = async (email, token) => {
    const res = await api.verifyEmail(email, token);
    tokenStore.set(res.access_token);
    setUser(res.user); setFirm(res.firm); setCompanies(res.companies);
    setCompanyId(res.companies[0]?.id || "");
    return res;
  };

  const logout = () => {
    tokenStore.clear();
    localStorage.removeItem(COMPANY_KEY);
    setUser(null); setFirm(null); setCompanies([]); setCompanyId("");
  };

  const refreshCompanies = async () => {
    const cs = await api.companies();
    setCompanies(cs);
    return cs;
  };

  const activeCompany = companies.find((c) => c.id === companyId) || companies[0];

  return (
    <AuthCtx.Provider
      value={{ user, firm, companies, companyId, setCompanyId, activeCompany,
               loading, login, registerFirm, completeVerification, logout, refreshCompanies }}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);
