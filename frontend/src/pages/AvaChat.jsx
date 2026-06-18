import React, { useEffect, useRef, useState, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { AvaAvatar } from "@/components/AvaLogo";
import { Send, Loader2, Plus, Paperclip, Sparkles } from "lucide-react";
import { toast } from "sonner";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

const MODELS = [
  { key: "claude", label: "Claude Sonnet 4.5" },
  { key: "gpt", label: "GPT-5.2" },
  { key: "gemini", label: "Gemini 3 Pro" },
];

export default function AvaChat() {
  const { user, companyId, activeCompany } = useAuth();
  const [params] = useSearchParams();
  const initialQ = params.get("q");
  const [conversations, setConversations] = useState([]);
  const [convId, setConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [model, setModel] = useState("claude");
  const bottomRef = useRef(null);
  const skipNextLoadRef = useRef(false);

  const refreshConvs = useCallback(async () => {
    if (!companyId) return;
    const cs = await api.conversations(companyId);
    setConversations(cs);
  }, [companyId]);

  useEffect(() => { refreshConvs(); }, [refreshConvs]);

  useEffect(() => {
    if (!convId) { setMessages([]); return; }
    if (skipNextLoadRef.current) { skipNextLoadRef.current = false; return; }
    api.messages(convId).then(setMessages).catch(() => {});
  }, [convId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streaming]);

  const send = useCallback(async (override) => {
    const msg = (override ?? text).trim();
    if (!msg || streaming) return;
    setText("");
    const optimisticUser = { id: `tmp-${Date.now()}`, role: "user", content: msg, created_at: new Date().toISOString() };
    const optimisticAssistant = { id: `tmp-a-${Date.now()}`, role: "assistant", content: "", created_at: new Date().toISOString(), streaming: true };
    setMessages((m) => [...m, optimisticUser, optimisticAssistant]);
    setStreaming(true);
    let newConv = convId;
    try {
      await api.streamChat({
        message: msg, company_id: companyId, conversation_id: convId, model,
        onConv: (id) => { newConv = id; /* defer setConvId until after stream to avoid messages refetch wiping optimistic bubble */ },
        onDelta: (chunk) => {
          setMessages((prev) => prev.map((m) =>
            m.id === optimisticAssistant.id ? { ...m, content: m.content + chunk } : m));
        },
        onDone: () => { /* committed by backend */ },
      });
      setMessages((prev) => prev.map((m) =>
        m.id === optimisticAssistant.id ? { ...m, streaming: false } : m));
      // Only refresh conversation list; keep streamed messages visible
      if (!convId && newConv) {
        // Set convId WITHOUT triggering messages refetch by using a flag — easier: just refresh conv list
        skipNextLoadRef.current = true;
        setConvId(newConv);
      }
      refreshConvs();
    } catch (e) {
      toast.error(e.message || "Chat failed");
      setMessages((prev) => prev.filter((m) => m.id !== optimisticAssistant.id));
    } finally {
      setStreaming(false);
    }
  }, [text, streaming, convId, companyId, model, refreshConvs]);

  // Auto-send query from dashboard link
  useEffect(() => {
    if (initialQ && messages.length === 0 && !streaming) {
      send(initialQ);
    }
    // eslint-disable-next-line
  }, [initialQ]);

  return (
    <div className="flex h-[calc(100vh-4rem)]" data-testid="ava-chat-page">
      {/* Conversation list */}
      <aside className="w-72 border-r border-stone-200 bg-white/60 flex flex-col">
        <div className="p-4 border-b border-stone-200">
          <button
            onClick={() => { setConvId(null); setMessages([]); }}
            data-testid="new-conv-btn"
            className="w-full h-10 rounded-xl bg-stone-900 text-white text-[13px] font-medium hover:bg-stone-800 flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" /> New conversation
          </button>
        </div>
        <div className="flex-1 overflow-y-auto thin-scroll p-2">
          {conversations.length === 0 && (
            <div className="text-[12px] text-stone-500 text-center mt-6">No conversations yet.</div>
          )}
          {conversations.map((c) => (
            <button
              key={c.id}
              data-testid={`conv-${c.id}`}
              onClick={() => setConvId(c.id)}
              className={`w-full text-left p-3 rounded-xl mb-1 hover:bg-stone-100 transition ${convId === c.id ? "bg-amber-50 border border-amber-100" : ""}`}
            >
              <div className="text-[13px] font-medium text-stone-900 truncate">{c.title}</div>
              <div className="text-[11px] text-stone-400 mt-0.5">{new Date(c.last_message_at).toLocaleDateString()}</div>
            </button>
          ))}
        </div>
      </aside>

      {/* Chat area */}
      <div className="flex-1 flex flex-col">
        <div className="h-16 border-b border-stone-200 px-6 flex items-center gap-3 bg-white/60">
          <AvaAvatar size={36} withHalo online />
          <div className="flex-1">
            <div className="font-display text-[17px] text-stone-900 leading-tight">Ava</div>
            <div className="text-[11px] text-stone-500">{activeCompany?.name} · AI Finance Employee</div>
          </div>
          <Select value={model} onValueChange={setModel}>
            <SelectTrigger className="w-[200px]" data-testid="model-select"><SelectValue /></SelectTrigger>
            <SelectContent>
              {MODELS.map((m) => <SelectItem key={m.key} value={m.key}>{m.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div className="flex-1 overflow-y-auto thin-scroll px-6 py-6 space-y-5" data-testid="messages-container">
          {messages.length === 0 && (
            <div className="max-w-2xl mx-auto text-center mt-16">
              <AvaAvatar size={72} withHalo />
              <h2 className="font-display text-3xl mt-6 text-stone-900">How can I help you, {user?.name?.split(" ")[0]}?</h2>
              <p className="mt-2 text-stone-500">Ask me about invoices, vendors, cash flow or risks. I have full context of {activeCompany?.name}.</p>
              <div className="mt-8 grid grid-cols-2 gap-3 max-w-xl mx-auto">
                {[
                  "Summarise today's flagged invoices",
                  "Why is cash projected to drop?",
                  "Which suppliers are highest risk?",
                  "Draft a reminder for Urban Construction",
                ].map((q) => (
                  <button
                    key={q}
                    onClick={() => send(q)}
                    className="text-left p-4 rounded-2xl bg-white border border-stone-200 hover:border-amber-300 hover:bg-amber-50/40 text-[14px] text-stone-700 transition"
                    data-testid={`prompt-${q.slice(0,10).replace(/\s/g,'-')}`}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-600 mb-2" />
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m) => (
            <div key={m.id} className={`flex gap-3 ${m.role === "user" ? "justify-end" : ""}`}>
              {m.role !== "user" && <AvaAvatar size={32} />}
              <div className={`max-w-[680px] rounded-2xl p-4 leading-relaxed text-[14.5px] ${m.role === "user"
                ? "bg-stone-900 text-stone-50 rounded-br-md"
                : "bg-white border border-stone-200 text-stone-800 rounded-tl-md shadow-sm"}`}
                data-testid={`msg-${m.role}`}
              >
                <div className="whitespace-pre-wrap">{m.content}</div>
                {m.streaming && (
                  <div className="flex gap-1 mt-2">
                    <span className="typing-dot w-1.5 h-1.5 rounded-full bg-stone-400"></span>
                    <span className="typing-dot w-1.5 h-1.5 rounded-full bg-stone-400"></span>
                    <span className="typing-dot w-1.5 h-1.5 rounded-full bg-stone-400"></span>
                  </div>
                )}
              </div>
              {m.role === "user" && (
                <div className="w-8 h-8 rounded-full bg-stone-200 flex items-center justify-center text-[12px] font-semibold text-stone-700">
                  {(user?.name || "?").slice(0, 1)}
                </div>
              )}
            </div>
          ))}
          <div ref={bottomRef} />
        </div>

        {/* Composer */}
        <div className="border-t border-stone-200 bg-white p-4">
          <form
            onSubmit={(e) => { e.preventDefault(); send(); }}
            className="max-w-3xl mx-auto flex items-end gap-2 bg-stone-50 border border-stone-200 rounded-2xl px-3 py-2"
          >
            <button type="button" className="w-9 h-9 rounded-lg hover:bg-stone-200 flex items-center justify-center" data-testid="attach-btn">
              <Paperclip className="w-4 h-4 text-stone-500" />
            </button>
            <textarea
              data-testid="chat-input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
              }}
              rows={1}
              placeholder="Message Ava…"
              className="flex-1 bg-transparent resize-none outline-none text-[14.5px] py-2 placeholder:text-stone-400"
              style={{ minHeight: 36, maxHeight: 160 }}
            />
            <button
              type="submit" disabled={streaming || !text.trim()}
              data-testid="send-btn"
              className="w-10 h-10 rounded-xl bg-stone-900 text-white hover:bg-stone-800 disabled:opacity-40 flex items-center justify-center"
            >
              {streaming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
