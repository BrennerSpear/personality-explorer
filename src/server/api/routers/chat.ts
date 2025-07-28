import type { ElevenLabsClient } from "@elevenlabs/elevenlabs-js"
import { createOpenRouter } from "@openrouter/ai-sdk-provider"
import { streamText } from "ai"
import { z } from "zod"
import { env } from "~/env"
import { createTRPCRouter, publicProcedure } from "~/server/api/trpc"

const openrouter = createOpenRouter({
  apiKey: env.OPENROUTER_API_KEY,
})

// Lazy load ElevenLabs to avoid client-side bundling issues
let elevenlabsClient: ElevenLabsClient | null = null

async function getElevenLabsClient(): Promise<ElevenLabsClient> {
  if (!elevenlabsClient) {
    const { ElevenLabsClient } = await import("@elevenlabs/elevenlabs-js")
    elevenlabsClient = new ElevenLabsClient({
      apiKey: env.ELEVEN_LABS_API_KEY,
    })
  }
  return elevenlabsClient
}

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
        chatParameters: z
          .object({
            temperature: z.number().min(0).max(2).optional(),
            top_p: z.number().min(0).max(1).optional(),
            presence_penalty: z.number().min(-2).max(2).optional(),
            frequency_penalty: z.number().min(-2).max(2).optional(),
          })
          .optional(),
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
          temperature: input.chatParameters?.temperature ?? 0.7,
          topP: input.chatParameters?.top_p ?? 1.0,
          presencePenalty: input.chatParameters?.presence_penalty ?? 0.0,
          frequencyPenalty: input.chatParameters?.frequency_penalty ?? 0.0,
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
        chatParameters: z
          .object({
            temperature: z.number().min(0).max(2).optional(),
            top_p: z.number().min(0).max(1).optional(),
            presence_penalty: z.number().min(-2).max(2).optional(),
            frequency_penalty: z.number().min(-2).max(2).optional(),
          })
          .optional(),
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
          temperature: input.chatParameters?.temperature ?? 0.7,
          topP: input.chatParameters?.top_p ?? 1.0,
          presencePenalty: input.chatParameters?.presence_penalty ?? 0.0,
          frequencyPenalty: input.chatParameters?.frequency_penalty ?? 0.0,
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
        chatParameters: z
          .object({
            temperature: z.number().min(0).max(2).optional(),
            top_p: z.number().min(0).max(1).optional(),
            presence_penalty: z.number().min(-2).max(2).optional(),
            frequency_penalty: z.number().min(-2).max(2).optional(),
          })
          .optional(),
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
          temperature: input.chatParameters?.temperature ?? 0.7,
          topP: input.chatParameters?.top_p ?? 1.0,
          presencePenalty: input.chatParameters?.presence_penalty ?? 0.0,
          frequencyPenalty: input.chatParameters?.frequency_penalty ?? 0.0,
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

              // Generate audio from the complete text with speed optimizations
              const elevenlabs = await getElevenLabsClient()
              audioStream = await elevenlabs.textToSpeech.stream(
                input.voiceId,
                {
                  text: fullText,
                  modelId: "eleven_flash_v2_5", // Fastest model for low latency
                  optimizeStreamingLatency: 4, // Max latency optimizations (best latency, may mispronounce numbers/dates)
                  outputFormat: "mp3_22050_32", // Lower quality for faster processing
                  voiceSettings: {
                    speed: 1.1,
                    stability: 0.2,
                    similarityBoost: 0.75,
                  },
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
                const errorObj = error as {
                  statusCode?: unknown
                  body?: unknown
                  rawResponse?: unknown
                }
                console.error("Error statusCode:", errorObj.statusCode)
                console.error("Error body:", errorObj.body)
                console.error("Error rawResponse:", errorObj.rawResponse)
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
      const elevenlabs = await getElevenLabsClient()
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

        const elevenlabs = await getElevenLabsClient()
        const audioStream = await elevenlabs.textToSpeech.stream(testVoiceId, {
          text: "Hello world",
          modelId: "eleven_turbo_v2", // Fastest model for low latency
          optimizeStreamingLatency: 4, // Max latency optimizations
          outputFormat: "mp3_22050_32", // Lower quality for faster processing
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
