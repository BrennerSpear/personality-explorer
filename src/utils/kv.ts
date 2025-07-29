import { Redis } from "@upstash/redis"
import { env } from "~/env"

export const redis = new Redis({
  url: env.KV_REST_API_URL,
  token: env.KV_REST_API_TOKEN,
})

export interface ConversationMessage {
  id: string
  timestamp: number
  type: "user" | "assistant"
  content: string
  audioTranscript?: boolean
}

export interface Conversation {
  id: string
  createdAt: number
  updatedAt: number
  messages: ConversationMessage[]
}

export async function getConversation(
  conversationId: string,
): Promise<Conversation | null> {
  const conversation = await redis.get<Conversation>(
    `conversation:${conversationId}`,
  )
  return conversation
}

export async function createConversation(
  conversationId: string,
): Promise<Conversation> {
  const conversation: Conversation = {
    id: conversationId,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    messages: [],
  }

  await redis.set(`conversation:${conversationId}`, conversation)
  return conversation
}

export async function addMessageToConversation(
  conversationId: string,
  message: Omit<ConversationMessage, "id" | "timestamp">,
): Promise<ConversationMessage> {
  const conversation = await getConversation(conversationId)
  if (!conversation) {
    throw new Error(`Conversation ${conversationId} not found`)
  }

  const newMessage: ConversationMessage = {
    id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    timestamp: Date.now(),
    ...message,
  }

  conversation.messages.push(newMessage)
  conversation.updatedAt = Date.now()

  await redis.set(`conversation:${conversationId}`, conversation)
  return newMessage
}

export async function getOrCreateConversation(
  conversationId: string,
): Promise<Conversation> {
  const existing = await getConversation(conversationId)
  if (existing) {
    return existing
  }
  return createConversation(conversationId)
}
