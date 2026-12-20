import { useCallback, useEffect, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  useExternalStoreRuntime,
  type AppendMessage,
  type ThreadMessageLike,
  type ExternalStoreThreadListAdapter,
} from "@assistant-ui/react";
import { useChatStore } from "@/store/use-chat-store";
import { useChatStopStore } from "@/store/use-chat-stop-store";
import { useConversationTitleStore } from "@/store/use-conversation-title-store";
import { CHAT_MESSAGE_MAX_LENGTH } from "@/lib/constants/limits";
import { updateMessageWidget } from "@/api/chat";
import {
  chatKeys,
  useConversations,
  useMessages,
  useCreateConversation,
  useDeleteConversation,
  useSendMessage,
  stopChatGeneration,
  isAwaitingReply,
} from "@/queries/chat";
import type { ChatConversation, ChatMessage } from "@/types/chat";
import { QUERY_ROOTS } from "@/lib/constants/query-keys";
import { toastApiError, toastError, toastSuccess } from "@/lib/toast";

const NO_ARCHIVED_THREADS: ExternalStoreThreadListAdapter["archivedThreads"] = [];

function useEnsureConversation() {
  const { mutateAsync: createConversation } = useCreateConversation();

  return useCallback(async () => {
    const existing = useChatStore.getState().currentConversationId;
    if (existing) return existing;

    const conversation = await createConversation();
    useChatStore.getState().setCurrentConversationId(conversation.id);
    return conversation.id;
  }, [createConversation]);
}

export function useSendChatMessage() {
  const ensureConversation = useEnsureConversation();
  const { mutateAsync: sendMessage } = useSendMessage();

  return useCallback(
    async (text: string) => {
      const conversationId = await ensureConversation();
      await sendMessage({ conversationId, content: text });
    },
    [ensureConversation, sendMessage],
  );
}

function extractText(message: AppendMessage): string {
  const part = message.content.find((c) => c.type === "text");
  return part && "text" in part ? part.text : "";
}

function resolveConversationTitle(
  conversation: ChatConversation,
  derivedTitles: Record<string, string>,
  newChatLabel: string,
): string {
  return conversation.title || derivedTitles[conversation.id] || newChatLabel;
}

export function useAppChatRuntime(active = true) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const currentConversationId = useChatStore((s) => s.currentConversationId);
  const setCurrentConversationId = useChatStore((s) => s.setCurrentConversationId);

  const isStoppedForCurrent = useChatStopStore((s) =>
    currentConversationId !== null
      ? s.stoppedConversationIds.has(currentConversationId)
      : false,
  );

  const derivedTitles = useConversationTitleStore((s) => s.byConversationId);
  const setConversationTitle = useConversationTitleStore((s) => s.setTitle);

  const { data: conversations = [] } = useConversations(active);
  const { data: rawMessages } = useMessages(currentConversationId, active);

  const messages = useMemo(() => rawMessages ?? [], [rawMessages]);

  const { mutateAsync: createConversation } = useCreateConversation();
  const { mutate: deleteConversation } = useDeleteConversation();
  const { mutateAsync: sendMessage, isPending: isSending } = useSendMessage();
  const ensureConversation = useEnsureConversation();

  useEffect(() => {
    if (currentConversationId === null && conversations.length > 0) {
      setCurrentConversationId(conversations[0].id);
    }
  }, [currentConversationId, conversations, setCurrentConversationId]);

  useEffect(() => {
    if (!currentConversationId || derivedTitles[currentConversationId]) return;

    const firstUserMessage = messages.find((m) => m.role === "user");

    if (firstUserMessage?.text.trim()) {
      setConversationTitle(currentConversationId, firstUserMessage.text.slice(0, 40));
    }
  }, [currentConversationId, messages, derivedTitles, setConversationTitle]);

  const isRunning = !isStoppedForCurrent && (isSending || isAwaitingReply(messages));

  const onNew = useCallback(
    async (message: AppendMessage) => {
      const text = extractText(message);

      if (!text.trim()) {
        throw new Error("Only text messages are supported for now");
      }

      if (text.length > CHAT_MESSAGE_MAX_LENGTH) {
        throw new Error(`Message exceeds the ${CHAT_MESSAGE_MAX_LENGTH}-character limit`);
      }

      const conversationId = await ensureConversation();
      await sendMessage({ conversationId, content: text });
    },
    [ensureConversation, sendMessage],
  );

  const onCancel = useCallback(async () => {
    if (currentConversationId) {
      stopChatGeneration(currentConversationId);
    }
  }, [currentConversationId]);

  const threadListAdapter: ExternalStoreThreadListAdapter = useMemo(
    () => ({
      threadId: currentConversationId ?? "",
      threads: conversations.map((c) => ({
        id: c.id,
        title: resolveConversationTitle(c, derivedTitles, t("chat.newChat")),
        status: "regular" as const,
      })),
      archivedThreads: NO_ARCHIVED_THREADS,
      onSwitchToNewThread: async () => {
        const conversation = await createConversation();
        setCurrentConversationId(conversation.id);
      },
      onSwitchToThread: (id) => setCurrentConversationId(id),
      onRename: () => {},
      onArchive: () => {},
      onDelete: (id) => {
        deleteConversation(id);

        if (id === currentConversationId) {
          setCurrentConversationId(null);
        }
      },
    }),
    [
      currentConversationId,
      conversations,
      derivedTitles,
      t,
      setCurrentConversationId,
      createConversation,
      deleteConversation,
    ],
  );

  const onAddToolResult = useCallback(
    ({ messageId, result }: { messageId: string; result: unknown }) => {
      if (!currentConversationId) return;

      const messageKey = chatKeys.messages(currentConversationId);
      const previousMessages = queryClient.getQueryData<ChatMessage[]>(messageKey);

      queryClient.setQueryData<ChatMessage[]>(messageKey, (old) =>
        old?.map((m) =>
          m.id === messageId && m.toolCall
            ? { ...m, toolCall: { ...m.toolCall, result } }
            : m,
        ),
      );

      void updateMessageWidget(currentConversationId, messageId, result)
        .then(() => {
          queryClient.invalidateQueries({
            queryKey: [QUERY_ROOTS.investmentScenarios],
          });

          if (
            result &&
            typeof result === "object" &&
            (result as { saved?: unknown }).saved === true
          ) {
            toastSuccess("toast.investmentScenarioSaved");
          }
        })
        .catch((error) => {
          queryClient.setQueryData(messageKey, previousMessages);

          if (
            result &&
            typeof result === "object" &&
            (result as { saved?: unknown }).saved === true
          ) {
            toastError("toast.investmentScenarioSaveFailed");
          } else {
            toastApiError(error);
          }
        });
    },
    [currentConversationId, queryClient],
  );

  return useExternalStoreRuntime({
    messages,
    isRunning,
    onNew,
    onCancel,
    onAddToolResult,
    convertMessage: (m): ThreadMessageLike => ({
      role: m.role,
      id: m.id,
      createdAt: new Date(m.createdAt),
      content: [
        ...(m.text ? [{ type: "text" as const, text: m.text }] : []),
        ...(m.toolCall && m.role === "assistant"
          ? [
              {
                type: "tool-call" as const,
                toolCallId: m.id,
                toolName: m.toolCall.toolName,
                args: m.toolCall.args,
                result: m.toolCall.result,
              },
            ]
          : []),
      ],
    }),
    adapters: {
      threadList: threadListAdapter,
    },
  });
}
