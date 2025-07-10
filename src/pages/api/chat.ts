import { createOpenRouter } from "@openrouter/ai-sdk-provider"
import { createDataStreamResponse, streamText, StreamData } from "ai"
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

        // Fire‑and‑forget TTS for each chunk we decide to speak
        const speak = async (chunk: string) => {
          if (!chunk) return
          const iter = await hume.tts.synthesizeJsonStreaming({
            utterances: [{ text: chunk }],
            stripHeaders: true,
          })
          for await (const { audio } of iter) {
            const payload = {
              data: audio,
              mimeType: "audio/mpeg",
            }
            ds.write(`k:${JSON.stringify(payload)}\n`)
          }
        }

        // Kick off the LLM stream
        const result = streamText({
          model: aiModel,
          messages: processedMessages,
          maxTokens: 1000,
          onChunk({ chunk }) {
            // Buffer tokens for sentence‑level TTS
            buf += chunk.type === "text-delta" ? chunk.textDelta : ""
            if (/[.!?]\s$/.test(buf) || buf.length > 120) {
              const speakNow = buf.trim()
              buf = ""
              // don't block streaming
              speak(speakNow)
            }
          },
          onFinish() {
            // Flush leftovers
            return speak(buf.trim())
          },
        })

        // Let AI‑SDK handle the normal text parts
        result.mergeIntoDataStream(ds)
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
