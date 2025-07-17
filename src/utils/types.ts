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
