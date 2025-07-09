import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js"
import { createOpenRouter } from "@openrouter/ai-sdk-provider"
import { streamText } from "ai"
import { z } from "zod"
import { env } from "~/env"
import { createTRPCRouter, publicProcedure } from "~/server/api/trpc"

const openrouter = createOpenRouter({
  apiKey: env.OPENROUTER_API_KEY,
})

const elevenlabs = new ElevenLabsClient({
  apiKey: env.ELEVEN_LABS_API_KEY,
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

  streamMessageWithAudio: publicProcedure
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
        ttsEnabled: z.boolean().default(false),
        voiceId: z.string().default("yM93hbw8Qtvdma2wCnJG"), // Ivanna voice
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

        // Collect the full text for TTS
        const chunks: string[] = []
        let audioStream: ReadableStream<Uint8Array> | null = null

        if (input.ttsEnabled) {
          // Collect text chunks and generate audio
          for await (const chunk of result.textStream) {
            chunks.push(chunk)
          }

          const fullText = chunks.join("")

          // Validate text before sending to 11Labs
          if (!fullText.trim()) {
            console.error("Empty text for TTS, skipping audio generation")
          } else {
            try {
              console.log(
                "Generating TTS for text:",
                `${fullText.substring(0, 100)}...`,
              )
              console.log("Using voice ID:", input.voiceId)

              // Generate audio from the complete text
              audioStream = await elevenlabs.textToSpeech.stream(
                input.voiceId,
                {
                  text: fullText,
                  modelId: "eleven_multilingual_v2",
                },
              )

              console.log("TTS stream created successfully")
            } catch (error) {
              console.error("11Labs TTS error:", error)
              // Log the full error details
              if (error instanceof Error) {
                console.error("Error message:", error.message)
                console.error("Error stack:", error.stack)
              }
              // Log additional error properties
              if (error && typeof error === "object") {
                console.error("Error statusCode:", (error as any).statusCode)
                console.error("Error body:", (error as any).body)
                console.error("Error rawResponse:", (error as any).rawResponse)
              }
              // Continue without audio
              audioStream = null
            }
          }
        } else {
          // Just collect text if TTS is disabled
          for await (const chunk of result.textStream) {
            chunks.push(chunk)
          }
        }

        const fullText = chunks.join("")

        // Convert audio stream to base64 if TTS is enabled
        let audioBase64: string | null = null
        if (audioStream) {
          const reader = audioStream.getReader()
          const audioChunks: Uint8Array[] = []

          try {
            while (true) {
              const { done, value } = await reader.read()
              if (done) break
              audioChunks.push(value)
            }
          } finally {
            reader.releaseLock()
          }

          // Combine all chunks into a single Uint8Array
          const totalLength = audioChunks.reduce(
            (acc, chunk) => acc + chunk.length,
            0,
          )
          const audioBuffer = new Uint8Array(totalLength)
          let offset = 0
          for (const chunk of audioChunks) {
            audioBuffer.set(chunk, offset)
            offset += chunk.length
          }

          // Convert to base64
          audioBase64 = Buffer.from(audioBuffer).toString("base64")
        }

        return {
          content: fullText,
          audio: audioBase64,
          usage: await result.usage,
          finishReason: await result.finishReason,
        }
      } catch (error) {
        console.error("Error in stream chat with audio:", error)
        throw new Error("Failed to process streaming chat message with audio")
      }
    }),

  getElevenLabsVoices: publicProcedure.query(async () => {
    try {
      console.log("Fetching 11Labs voices...")

      // Get available voices
      const voices = await elevenlabs.voices.getAll()

      console.log("Voices fetched successfully:", voices.voices?.length || 0)

      return {
        success: true,
        voices: voices.voices || [],
      }
    } catch (error) {
      console.error("Error fetching voices:", error)
      return {
        success: false,
        message: error instanceof Error ? error.message : "Unknown error",
        voices: [],
      }
    }
  }),

  testElevenLabs: publicProcedure
    .input(z.object({ voiceId: z.string().optional() }))
    .mutation(async ({ input }) => {
      try {
        console.log("Testing 11Labs API...")

        // Test with a simple short text
        const testVoiceId = input.voiceId || "yM93hbw8Qtvdma2wCnJG"
        console.log("Testing voice ID:", testVoiceId)

        const audioStream = await elevenlabs.textToSpeech.stream(testVoiceId, {
          text: "Hello world",
          modelId: "eleven_multilingual_v2",
        })

        console.log("Test successful, stream created")

        // Just read a small amount to verify it works
        const reader = audioStream.getReader()
        const { value, done } = await reader.read()
        reader.releaseLock()

        return {
          success: true,
          message: "11Labs API test successful",
          audioSize: value ? value.length : 0,
          done,
        }
      } catch (error) {
        console.error("11Labs test error:", error)
        return {
          success: false,
          message: error instanceof Error ? error.message : "Unknown error",
          error: error,
        }
      }
    }),
})
