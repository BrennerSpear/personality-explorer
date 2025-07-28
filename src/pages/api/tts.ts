import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js"
import type { NextApiRequest, NextApiResponse } from "next"
import { env } from "~/env"

const elevenlabs = new ElevenLabsClient({
  apiKey: env.ELEVEN_LABS_API_KEY,
})

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" })
  }

  try {
    const { text, voiceId } = req.body

    if (!text || !voiceId) {
      return res.status(400).json({ error: "Text and voiceId are required" })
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

    return res.status(200).json({ audio: audioBase64 })
  } catch (error) {
    console.error("TTS error:", error)
    return res.status(500).json({ error: "Failed to generate TTS audio" })
  }
}
