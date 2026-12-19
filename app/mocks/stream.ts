export type StreamEvents = {
  chat_token: string;
  chat_tool_status: string;
  chat_agent_selected: string;
  chat_message: string;
  chat_error: string;
  statement_status: string;
  transaction_synced: string;
  anomaly_detected: string;
};

export type StreamEventName = keyof StreamEvents;

interface StreamClient {
  send(payload: { event: StreamEventName; data: string }): void;
}

const clients = new Map<string, Set<StreamClient>>();

export function registerClient(userId: string, client: StreamClient) {
  const set = clients.get(userId) ?? new Set<StreamClient>();
  set.add(client);
  clients.set(userId, set);
}

export function emit(userId: string, event: StreamEventName, payload: unknown) {
  clients.get(userId)?.forEach((c) => c.send({ event, data: JSON.stringify(payload) }));
}

export function makeTicket(userId: string): string {
  return `ticket.${userId}.${crypto.randomUUID()}`;
}

export function userIdFromTicket(ticket: string | null): string | null {
  const [prefix, userId] = (ticket ?? "").split(".");
  return prefix === "ticket" && userId ? userId : null;
}
