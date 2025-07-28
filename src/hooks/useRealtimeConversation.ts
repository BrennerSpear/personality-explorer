import { useState, useCallback, useMemo } from "react"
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
  const [pendingUserMessage, setPendingUserMessage] = useState<ConversationMessage | null>(null)
  const [streamingAssistantMessage, setStreamingAssistantMessage] = useState<ConversationMessage | null>(null)

  const displayConversation = useMemo((): Conversation | null => {
    if (!serverConversation) return null

    const messages = [...serverConversation.messages]
    
    // Add pending user message if exists
    if (pendingUserMessage) {
      messages.push(pendingUserMessage)
    }
    
    // Add streaming assistant message if exists
    if (streamingAssistantMessage) {
      messages.push(streamingAssistantMessage)
    }

    return {
      ...serverConversation,
      messages,
    }
  }, [serverConversation, pendingUserMessage, streamingAssistantMessage])

  const onUserMessageTranscribed = useCallback((message: string, isAudio: boolean) => {
    const userMessage: ConversationMessage = {
      id: `temp_user_${Date.now()}`,
      timestamp: Date.now(),
      type: 'user',
      content: message,
      audioTranscript: isAudio,
    }
    setPendingUserMessage(userMessage)
  }, [])

  const onAssistantChunkReceived = useCallback((chunk: string) => {
    setStreamingAssistantMessage(prev => {
      if (!prev) {
        // First chunk - create new message
        return {
          id: `temp_assistant_${Date.now()}`,
          timestamp: Date.now(),
          type: 'assistant',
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

  const onConversationComplete = useCallback(() => {
    // Clear local state and sync with server
    setPendingUserMessage(null)
    setStreamingAssistantMessage(null)
    refetchServerConversation()
  }, [refetchServerConversation])

  return {
    displayConversation,
    onUserMessageTranscribed,
    onAssistantChunkReceived,
    onConversationComplete,
  }
}