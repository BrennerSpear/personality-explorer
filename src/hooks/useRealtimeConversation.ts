import { useCallback, useEffect, useMemo, useState } from "react"
import type { Conversation, ConversationMessage } from "~/utils/kv"

interface UseRealtimeConversationProps {
  serverConversation: Conversation | undefined
  refetchServerConversation: () => void
}

interface UseRealtimeConversationReturn {
  displayConversation: Conversation | null
  onUserMessageTranscribed: (message: string, isAudio: boolean) => void
  onAssistantChunkReceived: (chunk: string) => void
  onConversationComplete: () => void
}

export function useRealtimeConversation({
  serverConversation,
  refetchServerConversation,
}: UseRealtimeConversationProps): UseRealtimeConversationReturn {
  const [pendingUserMessage, setPendingUserMessage] =
    useState<ConversationMessage | null>(null)
  const [streamingAssistantMessage, setStreamingAssistantMessage] =
    useState<ConversationMessage | null>(null)

  const displayConversation = useMemo((): Conversation | null => {
    if (!serverConversation) return null

    const messages = [...serverConversation.messages]

    // Only add local messages if they're not already in server messages
    if (pendingUserMessage) {
      const userMessageExists = serverConversation.messages.some(
        (msg) =>
          msg.content === pendingUserMessage.content && msg.type === "user",
      )
      if (!userMessageExists) {
        messages.push(pendingUserMessage)
      }
    }

    if (streamingAssistantMessage) {
      const assistantMessageExists = serverConversation.messages.some(
        (msg) =>
          msg.content === streamingAssistantMessage.content &&
          msg.type === "assistant",
      )
      if (!assistantMessageExists) {
        messages.push(streamingAssistantMessage)
      }
    }

    return {
      ...serverConversation,
      messages,
    }
  }, [serverConversation, pendingUserMessage, streamingAssistantMessage])

  const onUserMessageTranscribed = useCallback(
    (message: string, isAudio: boolean) => {
      const userMessage: ConversationMessage = {
        id: `temp_user_${Date.now()}`,
        timestamp: Date.now(),
        type: "user",
        content: message,
        audioTranscript: isAudio,
      }
      setPendingUserMessage(userMessage)
    },
    [],
  )

  const onAssistantChunkReceived = useCallback((chunk: string) => {
    setStreamingAssistantMessage((prev) => {
      if (!prev) {
        // First chunk - create new message
        return {
          id: `temp_assistant_${Date.now()}`,
          timestamp: Date.now(),
          type: "assistant",
          content: chunk,
        }
      }
      // Subsequent chunks - append to existing message
      return {
        ...prev,
        content: prev.content + chunk,
      }
    })
  }, [])

  const onConversationComplete = useCallback(async () => {
    // Sync with server - local state will be cleared automatically when messages appear in server state
    await refetchServerConversation()
  }, [refetchServerConversation])

  // Auto-clear local messages when they appear in server conversation
  useEffect(() => {
    if (!serverConversation) return

    if (pendingUserMessage) {
      const userMessageExists = serverConversation.messages.some(
        (msg) =>
          msg.content === pendingUserMessage.content && msg.type === "user",
      )
      if (userMessageExists) {
        setPendingUserMessage(null)
      }
    }

    if (streamingAssistantMessage) {
      const assistantMessageExists = serverConversation.messages.some(
        (msg) =>
          msg.content === streamingAssistantMessage.content &&
          msg.type === "assistant",
      )
      if (assistantMessageExists) {
        setStreamingAssistantMessage(null)
      }
    }
  }, [serverConversation, pendingUserMessage, streamingAssistantMessage])

  return {
    displayConversation,
    onUserMessageTranscribed,
    onAssistantChunkReceived,
    onConversationComplete,
  }
}
