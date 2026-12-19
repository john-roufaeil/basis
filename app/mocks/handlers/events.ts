import { http, HttpResponse } from "msw";
import { sse } from "msw/sse";
import { API_ENDPOINTS } from "@/lib/constants/api";
import { apiUrl } from "@/mocks/url";
import { getCurrentUser, unauthorized } from "@/mocks/auth-context";
import {
  makeTicket,
  registerClient,
  userIdFromTicket,
  type StreamEvents,
} from "@/mocks/stream";

export const eventsHandlers = [
  http.post(apiUrl(API_ENDPOINTS.eventsTicket), ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    return HttpResponse.json({ ticket: makeTicket(user.id), expires_in: 60 });
  }),

  sse<StreamEvents>(apiUrl("/events/stream"), ({ request, client }) => {
    const userId = userIdFromTicket(new URL(request.url).searchParams.get("ticket"));
    if (!userId) return client.error();
    registerClient(userId, client);
  }),
];
