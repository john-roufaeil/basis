import { http, HttpResponse } from "msw";
import { API_ENDPOINTS } from "@/lib/constants/api";
import { apiUrl } from "@/mocks/url";
import { getCurrentUser, unauthorized } from "@/mocks/auth-context";
import { emit } from "@/mocks/stream";
import { buildReply } from "@/mocks/chat-replies";
import { getData, scenarioFromPayload } from "@/mocks/handlers/investments";
import type {
  InvestmentAllocation,
  InvestmentPlanPayload,
} from "@/types/investment-scenario";

function scheduleReply(userId: string, conversationId: string, userText: string) {
  const reply = buildReply(userId, userText);
  const id = `msg-${crypto.randomUUID().slice(0, 8)}`;
  const started = Date.now();
  emit(userId, "chat_agent_selected", {
    conversation_id: conversationId,
    agent: "advisor",
  });
  const words = reply.content.split(" ");
  let i = 0;
  const tick = () => {
    if (i < words.length) {
      emit(userId, "chat_token", {
        conversation_id: conversationId,
        data: words[i++] + (i < words.length ? " " : ""),
      });
      setTimeout(tick, 40);
      return;
    }
    const thinking = {
      steps: [{ kind: "agent", agent: "advisor" }],
      duration_ms: Date.now() - started,
    };
    getMessages(conversationId).push({
      id,
      sender: "assistant",
      content: reply.content,
      stage: "general",
      widget: reply.widget,
      references: null,
      suggestions: reply.suggestions,
      thinking_json: thinking,
      created_at: new Date().toISOString(),
    });
    emit(userId, "chat_message", {
      conversation_id: conversationId,
      id,
      content: reply.content,
      widget: reply.widget,
      references: null,
      suggestions: reply.suggestions,
      thinking,
    });
  };
  setTimeout(tick, 600);
}

/** Raw wire shape, matching RawMessage in api/chat.ts. */
export interface MockMessage {
  id: string;
  sender: "user" | "assistant";
  content: string;
  stage: string | null;
  widget: { type: string | null; payload: unknown };
  references: { target_type: string; target_id: string }[] | null;
  suggestions: string[] | null;
  thinking_json: unknown;
  created_at: string;
}

interface MockConversation {
  id: string;
  title: string;
}

const conversations = new Map<string, MockConversation[]>();
const messages = new Map<string, MockMessage[]>(); // keyed by conversation id

const notFound = () => HttpResponse.json({ detail: "Not found." }, { status: 404 });

export function getConversations(userId: string): MockConversation[] {
  let list = conversations.get(userId);
  if (!list) {
    list = [];
    conversations.set(userId, list);
  }
  return list;
}

export function getMessages(conversationId: string): MockMessage[] {
  let list = messages.get(conversationId);
  if (!list) {
    list = [];
    messages.set(conversationId, list);
  }
  return list;
}

export const chatHandlers = [
  http.get(apiUrl(API_ENDPOINTS.chatConversations), ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    return HttpResponse.json([...getConversations(user.id)].reverse());
  }),

  http.post(apiUrl(API_ENDPOINTS.chatConversations), ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const conv = { id: `conv-${crypto.randomUUID().slice(0, 8)}`, title: "" };
    getConversations(user.id).push(conv);
    return HttpResponse.json(conv, { status: 201 });
  }),

  http.delete(apiUrl(API_ENDPOINTS.chatConversation(":id")), ({ request, params }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const list = getConversations(user.id);
    if (!list.some((c) => c.id === params.id)) return notFound();
    conversations.set(
      user.id,
      list.filter((c) => c.id !== params.id),
    );
    messages.delete(String(params.id));
    return new HttpResponse(null, { status: 204 });
  }),

  http.get(apiUrl(API_ENDPOINTS.chatMessages(":id")), ({ request, params }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    if (!getConversations(user.id).some((c) => c.id === params.id)) return notFound();
    return HttpResponse.json(getMessages(String(params.id)));
  }),

  // 202: stores the user message only. The assistant reply comes via SSE (next step).
  http.post(apiUrl(API_ENDPOINTS.chatMessages(":id")), async ({ request, params }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const conv = getConversations(user.id).find((c) => c.id === params.id);
    if (!conv) return notFound();
    const { content } = (await request.json()) as { content: string };
    const msg: MockMessage = {
      id: `msg-${crypto.randomUUID().slice(0, 8)}`,
      sender: "user",
      content,
      stage: null,
      widget: { type: null, payload: null },
      references: null,
      suggestions: null,
      thinking_json: null,
      created_at: new Date().toISOString(),
    };
    getMessages(conv.id).push(msg);
    if (!conv.title) conv.title = content.slice(0, 40);
    scheduleReply(user.id, conv.id, content);
    return HttpResponse.json(msg, { status: 202 });
  }),

  http.patch(
    apiUrl(API_ENDPOINTS.chatMessageWidget(":id", ":messageId")),
    async ({ request, params }) => {
      const user = getCurrentUser(request);
      if (!user) return unauthorized();
      if (!getConversations(user.id).some((c) => c.id === params.id)) return notFound();
      const msg = getMessages(String(params.id)).find((m) => m.id === params.messageId);
      if (!msg) return notFound();
      const payload = ((await request.json()) as { payload: unknown }).payload;
      msg.widget.payload = payload;
      const p = payload as { saved?: boolean; allocations?: InvestmentAllocation[] };
      if (msg.widget.type === "investment_plan" && p.saved && p.allocations) {
        const d = getData(user.id);
        if (!d.scenarios.some((s) => s.source_message_id === msg.id)) {
          d.scenarios.unshift(
            scenarioFromPayload(
              msg.id,
              String(params.id),
              payload as InvestmentPlanPayload,
            ),
          );
        }
      }
      return HttpResponse.json(msg);
      // msg.widget.payload = ((await request.json()) as { payload: unknown }).payload;
      // return HttpResponse.json(msg);
    },
  ),
];
