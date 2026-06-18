import React, { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { api, formatZAR, formatDate } from "@/lib/api";
import { Upload, Loader2, Search, FileText, Filter } from "lucide-react";
import { toast } from "sonner";

const STATUS_STYLE = {
  auto_approved: "bg-emerald-50 text-emerald-700 border-emerald-100",
  approved: "bg-emerald-50 text-emerald-700 border-emerald-100",
  needs_review: "bg-amber-50 text-amber-700 border-amber-100",
  on_hold: "bg-stone-100 text-stone-700 border-stone-200",
  blocked: "bg-rose-50 text-rose-700 border-rose-100",
  rejected: "bg-rose-50 text-rose-700 border-rose-100",
  paid: "bg-indigo-50 text-indigo-700 border-indigo-100",
  processing: "bg-stone-100 text-stone-700 border-stone-200",
};

const STATUS_LABEL = {
  auto_approved: "Auto-approved", approved: "Approved", needs_review: "Needs review",
  on_hold: "On hold", blocked: "Blocked", rejected: "Rejected", paid: "Paid", processing: "Processing",
};

export default function Invoices() {
  const { companyId } = useAuth();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [direction, setDirection] = useState("payable");
  const [status, setStatus] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const load = async () => {
    if (!companyId) return;
    setLoading(true);
    const r = await api.invoices(companyId, { direction, ...(status ? { status_filter: status } : {}), ...(q ? { q } : {}) });
    setRows(r); setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [companyId, direction, status]);

  const onUpload = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const inv = await api.extractInvoice(companyId, file);
      toast.success(`Extracted ${inv.invoice_number || "invoice"}`);
      load();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Extraction failed");
    } finally { setUploading(false); }
  };

  return (
    <div className="p-8 max-w-[1400px] mx-auto" data-testid="invoices-page">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-display text-3xl text-stone-900">Invoices</h1>
          <p className="text-stone-500 mt-1">All AP and AR invoices I've processed.</p>
        </div>
        <div className="flex gap-2">
          <input
            ref={fileRef} type="file" hidden accept="application/pdf,image/*"
            onChange={(e) => onUpload(e.target.files?.[0])}
            data-testid="invoice-file-input"
          />
          <button
            data-testid="upload-invoice-btn"
            onClick={() => fileRef.current?.click()} disabled={uploading}
            className="h-11 px-4 rounded-xl bg-stone-900 text-white text-[13px] font-medium hover:bg-stone-800 inline-flex items-center gap-2 disabled:opacity-60"
          >
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            {uploading ? "Extracting…" : "Upload & extract"}
          </button>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[260px] max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
          <input
            data-testid="invoice-search"
            value={q} onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") load(); }}
            placeholder="Search vendor or number…"
            className="w-full h-10 pl-10 pr-3 rounded-xl border border-stone-200 bg-white text-[13px] outline-none focus:border-amber-300"
          />
        </div>
        <div className="flex gap-1.5">
          {[["payable", "Payable"], ["receivable", "Receivable"]].map(([k, l]) => (
            <button
              key={k} data-testid={`dir-${k}`}
              onClick={() => setDirection(k)}
              className={`h-10 px-4 rounded-xl text-[12px] font-medium border ${direction === k ? "border-amber-300 bg-amber-50 text-amber-900" : "border-stone-200 bg-white text-stone-600 hover:bg-stone-50"}`}
            >{l}</button>
          ))}
        </div>
        <select
          data-testid="status-filter"
          value={status} onChange={(e) => setStatus(e.target.value)}
          className="h-10 px-3 rounded-xl border border-stone-200 bg-white text-[13px] outline-none focus:border-amber-300"
        >
          <option value="">All statuses</option>
          {Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </div>

      <div className="mt-5 bg-white border border-stone-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="grid grid-cols-12 px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-stone-500 border-b border-stone-100">
          <div className="col-span-3">Invoice</div>
          <div className="col-span-3">Vendor / Customer</div>
          <div className="col-span-2">Date</div>
          <div className="col-span-2 text-right">Total</div>
          <div className="col-span-2 text-right">Status</div>
        </div>
        {loading ? (
          <div className="p-10 flex justify-center text-stone-500"><Loader2 className="w-5 h-5 animate-spin" /></div>
        ) : rows.length === 0 ? (
          <div className="p-12 text-center text-stone-500">
            <FileText className="w-8 h-8 mx-auto text-stone-300" />
            <div className="mt-3">No invoices match these filters.</div>
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {rows.map((inv) => (
              <Link
                key={inv.id} to={`/invoice/${inv.id}`}
                data-testid={`invoice-${inv.id}`}
                className="grid grid-cols-12 px-5 py-3.5 items-center text-[13.5px] hover:bg-stone-50/70 transition"
              >
                <div className="col-span-3">
                  <div className="font-semibold text-stone-900">{inv.invoice_number}</div>
                  <div className="text-[11px] text-stone-400">{inv.po_number ? `PO ${inv.po_number}` : "No PO"}</div>
                </div>
                <div className="col-span-3 text-stone-700 truncate">{inv.vendor_name || inv.customer_name || "—"}</div>
                <div className="col-span-2 text-stone-500">{formatDate(inv.invoice_date)}</div>
                <div className="col-span-2 text-right font-semibold tabular text-stone-900">{formatZAR(inv.total)}</div>
                <div className="col-span-2 flex justify-end gap-2">
                  <span className={`text-[11px] px-2.5 py-1 rounded-full border ${STATUS_STYLE[inv.status] || STATUS_STYLE.processing}`}>
                    {STATUS_LABEL[inv.status] || inv.status}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
