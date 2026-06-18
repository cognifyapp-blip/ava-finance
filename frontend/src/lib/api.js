import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

const TOKEN_KEY = "ava_token";

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export const http = axios.create({ baseURL: API });
http.interceptors.request.use((cfg) => {
  const t = tokenStore.get();
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

export const api = {
  login: (email, password) => http.post("/auth/login", { email, password }).then((r) => r.data),
  registerFirm: (data) => http.post("/auth/register-firm", data).then((r) => r.data),
  me: () => http.get("/auth/me").then((r) => r.data),
  verifyEmail: (email, token) => http.post("/auth/verify-email", { email, token }).then((r) => r.data),
  resendVerification: (email) => http.post("/auth/resend-verification", { email }).then((r) => r.data),
  forgotPassword: (email) => http.post("/auth/forgot-password", { email }).then((r) => r.data),
  resetPassword: (email, token, new_password) =>
    http.post("/auth/reset-password", { email, token, new_password }).then((r) => r.data),

  companies: () => http.get("/companies").then((r) => r.data),
  createCompany: (data) => http.post("/companies", data).then((r) => r.data),

  users: () => http.get("/users").then((r) => r.data),
  createUser: (data) => http.post("/users", data).then((r) => r.data),

  dashboard: (cid) => http.get(`/dashboard/${cid}`).then((r) => r.data),

  invoices: (cid, params = {}) =>
    http.get(`/invoices/${cid}`, { params }).then((r) => r.data),
  invoice: (id) => http.get(`/invoice/${id}`).then((r) => r.data),
  createInvoice: (data) => http.post("/invoices", data).then((r) => r.data),
  extractInvoice: (cid, file) => {
    const fd = new FormData();
    fd.append("company_id", cid);
    fd.append("file", file);
    return http.post("/invoices/extract", fd, {
      headers: { "Content-Type": "multipart/form-data" },
    }).then((r) => r.data);
  },
  approveInvoice: (id) => http.post(`/invoice/${id}/approve`).then((r) => r.data),

  bills: (cid) => http.get(`/bills/${cid}`).then((r) => r.data),

  bankAccounts: (cid) => http.get(`/bank/accounts/${cid}`).then((r) => r.data),
  bankTransactions: (cid) => http.get(`/bank/transactions/${cid}`).then((r) => r.data),
  reconcile: (id) => http.post(`/bank/reconcile/${id}`).then((r) => r.data),

  vendors: (cid) => http.get(`/vendors/${cid}`).then((r) => r.data),
  customers: (cid) => http.get(`/customers/${cid}`).then((r) => r.data),

  approvals: (cid, status = "pending") =>
    http.get(`/approvals/${cid}`, { params: { status_filter: status } }).then((r) => r.data),
  decideApproval: (id, decision, note) =>
    http.post(`/approval/${id}/decide`, { decision, note }).then((r) => r.data),

  tasks: (cid) => http.get(`/tasks/${cid}`).then((r) => r.data),
  workfeed: (cid) => http.get(`/workfeed/${cid}`).then((r) => r.data),
  audit: (cid) => http.get(`/audit/${cid}`).then((r) => r.data),

  setAutonomy: (cid, level) =>
    http.put(`/company/${cid}/autonomy`, { autonomy_level: level }).then((r) => r.data),

  conversations: (cid) => http.get(`/ava/conversations/${cid}`).then((r) => r.data),
  messages: (convId) => http.get(`/ava/messages/${convId}`).then((r) => r.data),
  models: () => http.get("/ava/models").then((r) => r.data),
  briefing: (cid) => http.post(`/ava/briefing/${cid}`).then((r) => r.data),

  // SSE-style streaming chat. onDelta(chunk), returns conversation_id once available.
  streamChat: async ({ message, company_id, conversation_id, model, onDelta, onConv, onDone }) => {
    const token = tokenStore.get();
    const res = await fetch(`${API}/ava/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ message, company_id, conversation_id, model }),
    });
    if (!res.ok || !res.body) {
      const t = await res.text();
      throw new Error(t || "Chat failed");
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split("\n\n");
      buf = lines.pop() || "";
      for (const block of lines) {
        const ev = /event: (\w+)/.exec(block)?.[1];
        const data = /data: ([\s\S]*)$/.exec(block)?.[1] ?? "";
        if (ev === "delta") onDelta?.(data.replace(/\\n/g, "\n"));
        else if (ev === "conv") onConv?.(data);
        else if (ev === "done") onDone?.();
      }
    }
  },
};

export const formatZAR = (n) =>
  new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR", maximumFractionDigits: 0 }).format(n || 0);

export const formatNumber = (n) =>
  new Intl.NumberFormat("en-ZA", { maximumFractionDigits: 0 }).format(n || 0);

export const formatDate = (iso) => {
  try {
    return new Date(iso).toLocaleDateString("en-ZA", { day: "2-digit", month: "short", year: "numeric" });
  } catch {
    return iso;
  }
};

export const timeAgo = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  const s = Math.floor((Date.now() - d.getTime()) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};
