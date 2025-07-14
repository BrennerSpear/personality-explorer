import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js"
import { env } from "~/env"

export const config = {
  runtime: "edge",
}

const elevenlabs = new ElevenLabsClient({
  apiKey: env.ELEVEN_LABS_API_KEY,
})

export default async function handler(req: Request) {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    })
  }

  try {
    const { text, voiceId } = await req.json()

    if (!text || !voiceId) {
      return new Response(
        JSON.stringify({ error: "Text and voiceId are required" }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    console.log("Generating TTS for text:", `${text.substring(0, 100)}...`)

    const audioStream = await elevenlabs.textToSpeech.stream(voiceId, {
      text: text,
      modelId: "eleven_flash_v2_5",
      optimizeStreamingLatency: 4,
      outputFormat: "mp3_22050_32",
      voiceSettings: {
        speed: 1.1,
        stability: 0.2,
        similarityBoost: 0.75,
      },
    })

    // Convert audio stream to base64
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

    // Combine chunks and convert to base64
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

    const audioBase64 = Buffer.from(audioBuffer).toString("base64")

    return new Response(JSON.stringify({ audio: audioBase64 }), {
      headers: {
        "Content-Type": "application/json",
      },
    })
  } catch (error) {
    console.error("TTS error:", error)
    return new Response(
      JSON.stringify({ error: "Failed to generate TTS audio" }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}
