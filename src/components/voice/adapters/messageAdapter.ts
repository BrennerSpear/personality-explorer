// Adapter to convert different message formats to unified format

export interface UnifiedMessage {
  id: string
  type: "user_message" | "assistant_message" | "thinking"
  message: {
    role: "user" | "assistant"
    content: string
  }
  receivedAt: Date
  models?: {
    prosody?: {
      scores: Record<string, number>
    }
  }
  audioTranscript?: boolean
  isThinking?: boolean
}

export interface QwenMessage {
  id: string
  type: "user" | "assistant"
  content: string
  timestamp: number
  audioTranscript?: boolean
}

export interface HumeMessage {
  type: "user_message" | "assistant_message"
  message: {
    role: "user" | "assistant"
    content: string
  }
  receivedAt: Date
  models?: {
    prosody?: {
      scores: Record<string, number>
    }
  }
}

export function adaptQwenMessage(qwenMsg: QwenMessage): UnifiedMessage {
  return {
    id: qwenMsg.id,
    type: qwenMsg.type === "user" ? "user_message" : "assistant_message",
    message: {
      role: qwenMsg.type,
      content: qwenMsg.content,
    },
    receivedAt: new Date(qwenMsg.timestamp),
    models: {
      prosody: {
        scores: {}, // No emotion data for Qwen
      },
    },
    audioTranscript: qwenMsg.audioTranscript,
  }
}

export function adaptHumeMessage(
  humeMsg: HumeMessage,
  index: number,
): UnifiedMessage {
  return {
    id: `hume-${index}`, // Hume doesn't provide IDs
    type: humeMsg.type,
    message: humeMsg.message,
    receivedAt: humeMsg.receivedAt,
    models: humeMsg.models,
  }
}

export function adaptQwenMessages(
  qwenMessages: QwenMessage[],
): UnifiedMessage[] {
  return qwenMessages.map(adaptQwenMessage)
}

export function adaptHumeMessages(
  humeMessages: HumeMessage[],
): UnifiedMessage[] {
  return humeMessages.map((msg, index) => adaptHumeMessage(msg, index))
}

export function createThinkingMessage(): UnifiedMessage {
  return {
    id: `thinking-${Date.now()}`,
    type: "thinking",
    message: {
      role: "assistant",
      content: "",
    },
    receivedAt: new Date(),
    isThinking: true,
  }
}
