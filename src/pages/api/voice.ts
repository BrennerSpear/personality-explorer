import { type NextRequest, NextResponse } from "next/server"
import OpenAI from "openai"
import { env } from "~/env"

export const runtime = "edge"
export const dynamic = "force-dynamic"

const COMET_BASE = "https://api.cometapi.com/v1"

// TODO: Replace this empty string with your desired system prompt
const SYSTEM_PROMPT = ""

// CometAPI extensions for Qwen2.5-Omni audio support
interface CometAudioMessage {
  role: "user"
  content: "audio"
  audio: number[]
}

interface CometChatCompletionCreateParams {
  model: string
  mode: "audio"
  stream: boolean
  messages: Array<
    | { role: "system"; content: string }
    | CometAudioMessage
  >
}

// Type for the streaming response from CometAPI
interface CometStreamResponse extends ReadableStream<Uint8Array> {
  // CometAPI returns a ReadableStream for audio streaming
}

const client = new OpenAI({
  apiKey: env.COMET_API_KEY,
  baseURL: COMET_BASE,
})

export default async function handler(req: NextRequest) {
  if (req.method !== "POST") {
    return new NextResponse("Method not allowed", { status: 405 })
  }

  try {
    const formData = await req.formData()
    const audio = formData.get("audio") as File

    const systemPrompt = SYSTEM_PROMPT || "You are a cheerful companion."

    const audioBuffer = await audio.arrayBuffer()

    const cometParams: CometChatCompletionCreateParams = {
      model: "Qwen2.5-Omni-7B",
      mode: "audio",
      stream: true,
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: "audio",
          audio: Array.from(new Uint8Array(audioBuffer)),
        },
      ],
    }

    // CometAPI extends OpenAI API with audio streaming, so we need to cast to unknown first
    const stream = await (client.chat.completions.create as unknown as (params: CometChatCompletionCreateParams) => Promise<CometStreamResponse>)(cometParams)

    return new NextResponse(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    })
  } catch (error) {
    console.error("Voice API error:", error)
    return new NextResponse("Internal server error", { status: 500 })
  }
}
