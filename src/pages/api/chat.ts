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
    const { messages, model, systemMessages } = await req.json()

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

        // Modified speak function to return a promise and track completion
        const speak = async (chunk: string, sid: number): Promise<void> => {
          if (!chunk) {
            console.log(`⚠️ [speak] Empty chunk for sid ${sid}`)
            return
          }
          console.log(
            `🎤 [speak] START - sid ${sid}: "${chunk}" (${chunk.length} chars)`,
          )

          try {
            const iter = await hume.tts.synthesizeJsonStreaming({
              utterances: [{ text: chunk }],
              stripHeaders: true,
            })
            console.log(`🔄 [speak] Got TTS iterator for sid ${sid}`)
            for await (const { audio, chunkIndex, isLastChunk } of iter) {
              const payload = {
                sid,
                idx: chunkIndex,
                isLastChunk,
                data: audio,
                mimeType: "audio/mpeg",
              }
              console.log(
                `📤 [speak] Sending audio chunk - sid: ${sid}, idx: ${chunkIndex}, isLast: ${isLastChunk}, size: ${audio?.length || 0}`,
              )
              ds.write(`k:${JSON.stringify(payload)}\n`)
              console.log(
                `✅ [speak] COMPLETE - sid ${sid}, ${audio?.length || 0} bytes`,
              )
            }
          } catch (error) {
            console.error(`❌ [speak] ERROR for sid ${sid}:`, error)
          }
        }

        // Kick off the LLM stream
        const result = streamText({
          model: aiModel,
          messages: processedMessages,
          maxTokens: 1000,
          async onChunk({ chunk }) {
            // Buffer tokens for sentence‑level TTS
            const textDelta = chunk.type === "text-delta" ? chunk.textDelta : ""
            buf += textDelta
            if (buf.length > 100) {
              console.log(`📝 [onChunk] ${buf.length} chars)`)
            }
            // Trigger TTS on sentence end or long buffer
            if (/[.!?](\s|$)/.test(buf) || buf.length > 120) {
              const speakNow = buf.trim()
              console.log(`🎯 [onChunk] Triggering TTS for: "${speakNow}"`)
              buf = ""

              const ttsPromise = speak(speakNow, sentenceId++)
              pendingTTS.add(ttsPromise)
            }
          },
          async onFinish() {
            // Flush leftovers
            console.log(
              `🏁 [onFinish] Final buffer: "${buf.trim()}" (${buf.trim().length} chars)`,
            )
            if (buf.trim()) {
              const ttsPromise = speak(buf.trim(), sentenceId++)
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
