import { createOpenRouter } from "@openrouter/ai-sdk-provider"
import { streamText } from "ai"
import { z } from "zod"
import { env } from "~/env"
import { createTRPCRouter, publicProcedure } from "~/server/api/trpc"

const openrouter = createOpenRouter({
  apiKey: env.OPENROUTER_API_KEY,
})

export const chatRouter = createTRPCRouter({
  sendMessage: publicProcedure
    .input(
      z.object({
        messages: z.array(
          z.object({
            role: z.enum(["user", "assistant", "system"]),
            content: z.string(),
          }),
        ),
        model: z.string().default("anthropic/claude-3-haiku"),
        systemMessages: z
          .array(
            z.object({
              role: z.literal("system"),
              content: z.string(),
            }),
          )
          .optional(),
        inputVariables: z.record(z.string()).optional(),
      }),
    )
    .mutation(async ({ input }) => {
      try {
        const model = openrouter(input.model)

        let processedMessages = [...input.messages]

        // If we have system messages, add them at the beginning
        if (input.systemMessages && input.systemMessages.length > 0) {
          let systemMessages = [...input.systemMessages]

          // Replace template variables with actual values in system messages
          if (input.inputVariables) {
            systemMessages = systemMessages.map((msg) => {
              let content = msg.content
              for (const [key, value] of Object.entries(
                input.inputVariables || {},
              )) {
                content = content.replace(
                  new RegExp(`\\{\\{${key}\\}\\}`, "g"),
                  value,
                )
              }
              return { ...msg, content }
            })
          }

          // Add system messages at the beginning
          processedMessages = [...systemMessages, ...processedMessages]
        }

        const result = await streamText({
          model,
          messages: processedMessages,
          maxTokens: 1000,
        })

        // Convert stream to string for simple response
        const chunks: string[] = []
        for await (const chunk of result.textStream) {
          chunks.push(chunk)
        }

        return {
          content: chunks.join(""),
          usage: await result.usage,
          finishReason: await result.finishReason,
        }
      } catch (error) {
        console.error("Error in chat:", error)
        throw new Error("Failed to process chat message")
      }
    }),

  getAvailableModels: publicProcedure.query(async () => {
    // Return a curated list of popular models
    return [
      {
        id: "anthropic/claude-3-haiku",
        name: "Claude 3 Haiku",
        provider: "Anthropic",
        contextLength: 200000,
      },
      {
        id: "anthropic/claude-3-sonnet",
        name: "Claude 3 Sonnet",
        provider: "Anthropic",
        contextLength: 200000,
      },
      {
        id: "anthropic/claude-3-opus",
        name: "Claude 3 Opus",
        provider: "Anthropic",
        contextLength: 200000,
      },
      {
        id: "openai/gpt-4o",
        name: "GPT-4o",
        provider: "OpenAI",
        contextLength: 128000,
      },
      {
        id: "openai/gpt-4o-mini",
        name: "GPT-4o Mini",
        provider: "OpenAI",
        contextLength: 128000,
      },
      {
        id: "openai/gpt-3.5-turbo",
        name: "GPT-3.5 Turbo",
        provider: "OpenAI",
        contextLength: 16385,
      },
      {
        id: "meta-llama/llama-3.1-8b-instruct",
        name: "Llama 3.1 8B Instruct",
        provider: "Meta",
        contextLength: 131072,
      },
      {
        id: "meta-llama/llama-3.1-70b-instruct",
        name: "Llama 3.1 70B Instruct",
        provider: "Meta",
        contextLength: 131072,
      },
      {
        id: "google/gemini-pro",
        name: "Gemini Pro",
        provider: "Google",
        contextLength: 1048576,
      },
      {
        id: "mistralai/mistral-7b-instruct",
        name: "Mistral 7B Instruct",
        provider: "Mistral AI",
        contextLength: 32768,
      },
    ]
  }),

  streamMessage: publicProcedure
    .input(
      z.object({
        messages: z.array(
          z.object({
            role: z.enum(["user", "assistant", "system"]),
            content: z.string(),
          }),
        ),
        model: z.string().default("anthropic/claude-3-haiku"),
        systemMessages: z
          .array(
            z.object({
              role: z.literal("system"),
              content: z.string(),
            }),
          )
          .optional(),
        inputVariables: z.record(z.string()).optional(),
      }),
    )
    .mutation(async ({ input }) => {
      try {
        const model = openrouter(input.model)

        let processedMessages = [...input.messages]

        // If we have system messages, add them at the beginning
        if (input.systemMessages && input.systemMessages.length > 0) {
          let systemMessages = [...input.systemMessages]

          // Replace template variables with actual values in system messages
          if (input.inputVariables) {
            systemMessages = systemMessages.map((msg) => {
              let content = msg.content
              for (const [key, value] of Object.entries(
                input.inputVariables || {},
              )) {
                content = content.replace(
                  new RegExp(`\\{\\{${key}\\}\\}`, "g"),
                  value,
                )
              }
              return { ...msg, content }
            })
          }

          // Add system messages at the beginning
          processedMessages = [...systemMessages, ...processedMessages]
        }

        const result = await streamText({
          model,
          messages: processedMessages,
          maxTokens: 1000,
        })

        // Return the stream result for client-side streaming
        return {
          streamId: crypto.randomUUID(),
          result: result.textStream,
        }
      } catch (error) {
        console.error("Error in stream chat:", error)
        throw new Error("Failed to process streaming chat message")
      }
    }),
})
