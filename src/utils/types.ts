import type { ChatCompletionChunk } from "openai/resources/index.mjs"

export type ChatCompletionChunkWithAudio = ChatCompletionChunk & {
  choices: Array<{
    delta: ChatCompletionChunk["choices"][number]["delta"] & {
      audio?: {
        transcript?: string
        data?: string
      }
    }
  }>
}

// Custom event type for user transcribed messages
export interface UserTranscribedEvent {
  type: "user_transcribed"
  message: string
  isAudio: boolean
}

// Union type for all possible streaming events
export type StreamingEvent = ChatCompletionChunkWithAudio | UserTranscribedEvent
