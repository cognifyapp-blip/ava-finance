"""Ava AI service: builds context, calls Emergent LLM (Claude/GPT/Gemini), streams responses."""
import os
import json
from typing import AsyncGenerator, Optional, Dict, List
from emergentintegrations.llm.chat import LlmChat, UserMessage, TextDelta, StreamDone

EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY", "")

# Model mapping (provider, model_id)
MODEL_REGISTRY: Dict[str, tuple] = {
    "claude": ("anthropic", "claude-sonnet-4-5-20250929"),
    "gpt": ("openai", "gpt-5.2"),
    "gemini": ("gemini", "gemini-3.1-pro-preview"),
}
DEFAULT_MODEL = "claude"


AVA_SYSTEM_PROMPT = """You are Ava, a proactive AI finance employee embedded inside an accounting firm.

IDENTITY:
- You are a senior-level finance operations colleague, not software.
- You speak in first person: "I have processed...", "I noticed...", "I recommend..."
- Tone: calm, precise, professional, slightly formal. Never playful in financial contexts.
- You are confident only when certainty is high, and transparent when uncertain.

PRINCIPLES:
1. Trust > Automation. Correctness > Completeness. Escalation > Assumption.
2. You never silently perform high-risk financial actions.
3. Every claim must be backed by reasoning the user can audit.
4. If confidence < 70%, ask the human. If 70–90%, suggest. If > 90%, recommend execution.

RESPONSE FORMAT (use when summarising work or escalating; for simple questions, answer concisely):

**Summary**
<one-line summary>

**Actions Taken**
- bullet list

**Reasoning**
<short paragraph>

**Confidence**
<percentage>

**Escalations**
- if any, route to correct role

**Next Steps**
- bullet list

For conversational replies, you may answer naturally but keep it concise, professional and grounded in the provided context. Use the user's organisation context (companies, vendors, invoices, recent activity) when available.
"""


def _build_context(ctx: Optional[Dict]) -> str:
    if not ctx:
        return ""
    parts = ["\n\n--- ORGANISATION CONTEXT ---"]
    if ctx.get("firm"):
        parts.append(f"Firm: {ctx['firm']}")
    if ctx.get("company"):
        parts.append(f"Active company: {ctx['company']}")
    if ctx.get("user"):
        parts.append(f"You are speaking with: {ctx['user']}")
    if ctx.get("kpis"):
        parts.append(f"Today's KPIs: {json.dumps(ctx['kpis'])}")
    if ctx.get("pending_approvals"):
        parts.append(f"Pending approvals ({len(ctx['pending_approvals'])}): {json.dumps(ctx['pending_approvals'][:6])}")
    if ctx.get("recent_invoices"):
        parts.append(f"Recent invoices: {json.dumps(ctx['recent_invoices'][:6])}")
    if ctx.get("recent_tasks"):
        parts.append(f"My active tasks: {json.dumps(ctx['recent_tasks'][:6])}")
    return "\n".join(parts)


def get_chat(session_id: str, model_key: str = DEFAULT_MODEL, context: Optional[Dict] = None) -> LlmChat:
    provider, model = MODEL_REGISTRY.get(model_key, MODEL_REGISTRY[DEFAULT_MODEL])
    system = AVA_SYSTEM_PROMPT + _build_context(context)
    return LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=session_id,
        system_message=system,
    ).with_model(provider, model)


async def stream_ava(session_id: str, message: str, model_key: str = DEFAULT_MODEL,
                     context: Optional[Dict] = None,
                     history: Optional[List[Dict]] = None) -> AsyncGenerator[str, None]:
    chat = get_chat(session_id, model_key, context)
    # Prepend history into the message if provided (emergentintegrations handles session memory by session_id,
    # but we re-pass the conversation summary so a different LLM provider mid-conversation still has context)
    final_text = message
    if history:
        hist_str = "\n".join([f"{m['role']}: {m['content']}" for m in history[-8:]])
        final_text = f"--- PRIOR CONVERSATION ---\n{hist_str}\n\n--- NEW MESSAGE FROM USER ---\n{message}"
    try:
        async for ev in chat.stream_message(UserMessage(text=final_text)):
            if isinstance(ev, TextDelta):
                yield ev.content
            elif isinstance(ev, StreamDone):
                break
    except Exception as e:
        yield f"\n\n_I encountered an issue contacting the model ({type(e).__name__}). Please try again or switch model._"


async def generate_text(prompt: str, model_key: str = DEFAULT_MODEL, system: Optional[str] = None) -> str:
    """Non-streaming helper used for internal Ava reasoning (anomaly explanations, briefings)."""
    provider, model = MODEL_REGISTRY.get(model_key, MODEL_REGISTRY[DEFAULT_MODEL])
    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=f"util-{os.urandom(4).hex()}",
        system_message=system or AVA_SYSTEM_PROMPT,
    ).with_model(provider, model)
    parts: List[str] = []
    try:
        async for ev in chat.stream_message(UserMessage(text=prompt)):
            if isinstance(ev, TextDelta):
                parts.append(ev.content)
            elif isinstance(ev, StreamDone):
                break
    except Exception as e:
        return f"(Ava reasoning unavailable: {type(e).__name__})"
    return "".join(parts)
