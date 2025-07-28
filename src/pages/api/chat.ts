import { createOpenRouter } from "@openrouter/ai-sdk-provider"
import { createDataStreamResponse, streamText } from "ai"
import { HumeClient } from "hume"
import { env } from "~/env"

export const config = {
  runtime: "edge",
}

const openrouter = createOpenRouter({
  apiKey: env.OPENROUTER_API_KEY,
})

export default async function handler(req: Request) {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    })
  }

  try {
    const { messages, model, systemMessages, chatParameters } = await req.json()

    if (!model) {
      return new Response(JSON.stringify({ error: "Model is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      })
    }

    const aiModel = openrouter(model)

    const processedMessages = [...systemMessages, ...messages]

    // Stream text + incremental Hume audio
    return createDataStreamResponse({
      async execute(ds) {
        const hume = new HumeClient({ apiKey: env.HUME_API_KEY })

        let buf = ""
        let sentenceId = 0
        const pendingTTS = new Set<Promise<void>>() // Track pending TTS operations

        // Track previous utterances for context
        const previousUtterances: string[] = []
        const _maxContextUtterances = 3

        const speak = async (chunk: string, sid: number): Promise<void> => {
          if (!chunk) {
            console.log(`⚠️ [speak] Empty chunk for sid ${sid}`)
            return
          }
          const startTime = Date.now()
          console.log(`🎤 [speak] START - sid ${sid}: (${chunk.length} chars)`)

          try {
            const iter = await hume.tts.synthesizeJsonStreaming({
              utterances: [
                {
                  text: chunk,
                  voice: {
                    id: "5bb7de05-c8fe-426a-8fcc-ba4fc4ce9f9c", //Ava Song
                    provider: "HUME_AI",
                  },
                },
              ],
              stripHeaders: true,
              instantMode: true, // this breaks it somehow
              // context:
              //   previousUtterances.length > 0
              //     ? {
              //         utterances: previousUtterances
              //           .slice(-maxContextUtterances)
              //           .map((text) => ({ text })),
              //       }
              //     : undefined,
            })

            // Add to context after successful start
            previousUtterances.push(chunk)

            for await (const { audio, chunkIndex, isLastChunk } of iter) {
              const payload = {
                sid,
                chunkIndex,
                isLastChunk,
                data: audio,
                mimeType: "audio/mpeg",
              }
              ds.write(`k:${JSON.stringify(payload)}\n`)
            }
            const elapsed = Date.now() - startTime
            console.log(`⏱️  [speak] FINISH - sid ${sid}, elapsed: ${elapsed}ms`)
          } catch (error) {
            console.error(`❌ [speak] ERROR for sid ${sid}:`, error)
          }
        }

        // Better sentence boundary detection patterns
        const sentenceEndPattern = /[.!?]+[\s"']*$/
        const clauseEndPattern = /[,;:]\s*$/

        // Helper function to check if we should speak now
        const shouldSpeak = (buffer: string): boolean => {
          // Always speak on sentence endings
          if (sentenceEndPattern.test(buffer)) return true

          // For long buffers, try to find a good breaking point
          if (buffer.length > 100) {
            // Check for clause endings
            if (clauseEndPattern.test(buffer)) return true

            // If buffer is getting too long, find last complete word
            if (buffer.length > 150) {
              // Make sure we're at a word boundary (ends with space or punctuation)
              return /\s$/.test(buffer) || /[,;:—–-]\s*$/.test(buffer)
            }
          }

          return false
        }

        // Helper to extract speakable chunk without splitting words
        const extractSpeakableChunk = (
          buffer: string,
        ): { chunk: string; remainder: string } => {
          const trimmedBuffer = buffer.trim()

          // If we have a natural boundary, use it
          if (
            sentenceEndPattern.test(trimmedBuffer) ||
            clauseEndPattern.test(trimmedBuffer)
          ) {
            return { chunk: trimmedBuffer, remainder: "" }
          }

          // Otherwise, find the last complete word
          const lastSpaceIndex = trimmedBuffer.lastIndexOf(" ")
          if (lastSpaceIndex > 0) {
            return {
              chunk: trimmedBuffer.substring(0, lastSpaceIndex).trim(),
              remainder: trimmedBuffer.substring(lastSpaceIndex).trim(),
            }
          }

          // If no spaces (single long word), return as is
          return { chunk: trimmedBuffer, remainder: "" }
        }

        // Kick off the LLM stream
        const result = streamText({
          model: aiModel,
          messages: processedMessages,
          maxTokens: 1000,
          temperature: chatParameters?.temperature ?? 0.7,
          topP: chatParameters?.top_p ?? 1.0,
          presencePenalty: chatParameters?.presence_penalty ?? 0.0,
          frequencyPenalty: chatParameters?.frequency_penalty ?? 0.0,
          async onChunk({ chunk }) {
            // Buffer tokens for sentence‑level TTS
            const textDelta = chunk.type === "text-delta" ? chunk.textDelta : ""
            buf += textDelta

            // Check if we should trigger TTS
            if (shouldSpeak(buf)) {
              const { chunk: speakNow, remainder } = extractSpeakableChunk(buf)

              if (speakNow) {
                buf = remainder // Keep any remainder for next iteration
                const ttsPromise = speak(speakNow, sentenceId++)
                pendingTTS.add(ttsPromise)
              }
            }
          },
          async onFinish() {
            // Flush any remaining buffer
            const finalText = buf.trim()
            if (finalText) {
              const ttsPromise = speak(finalText, sentenceId++)
              pendingTTS.add(ttsPromise)
            }
            console.log(
              `⏳ [onFinish] Waiting for ${pendingTTS.size} pending TTS operations to complete...`,
            )
            await Promise.all(pendingTTS)
            console.log(`✅ [onFinish] All TTS operations completed`)
          },
        })

        // Let AI‑SDK handle the normal text parts
        result.mergeIntoDataStream(ds)

        // Wait for all pending TTS operations to complete before finishing
        console.log(
          `⏳ [execute] Waiting for ${pendingTTS.size} pending TTS operations to complete...`,
        )
        await Promise.all(pendingTTS)
        console.log(`✅ [execute] All TTS operations completed`)
      },
    })
  } catch (error) {
    console.error("Streaming error:", error)
    return new Response(
      JSON.stringify({ error: "Failed to process chat message" }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}
