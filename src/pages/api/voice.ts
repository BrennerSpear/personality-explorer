import { type NextRequest, NextResponse } from "next/server"
import OpenAI from "openai"
import { PromptLayer } from "promptlayer"
import { env } from "~/env"

export const runtime = "edge"
export const dynamic = "force-dynamic"

const COMET_BASE = "https://api.cometapi.com/v1"

const client = new OpenAI({
  apiKey: env.COMET_API_KEY,
  baseURL: COMET_BASE,
})

const promptLayerClient = new PromptLayer({
  apiKey: env.PROMPTLAYER_API_KEY,
})

export default async function handler(req: NextRequest) {
  if (req.method !== "POST") {
    return new NextResponse("Method not allowed", { status: 405 })
  }

  try {
    const formData = await req.formData()
    const audio = formData.get("audio") as File
    const templateName = formData.get("templateName") as string

    let systemPrompt = "You are a cheerful companion."

    // If a template is selected, fetch it from PromptLayer
    if (templateName) {
      try {
        const template = await promptLayerClient.templates.get(templateName)
        if (
          template?.prompt_template?.type === "chat" &&
          (template.prompt_template as any).messages
        ) {
          const systemMessage = (template.prompt_template as any).messages.find(
            (msg: any) => msg.role === "system",
          )
          if (systemMessage?.content) {
            const textContent = systemMessage.content.find(
              (content: any) => content.type === "text",
            )
            if (textContent && "text" in textContent) {
              systemPrompt = (textContent as any).text
            }
          }
        } else if (
          template?.prompt_template?.type === "completion" &&
          (template.prompt_template as any).content
        ) {
          const textContent = (template.prompt_template as any).content.find(
            (content: any) => content.type === "text",
          )
          if (textContent && "text" in textContent) {
            systemPrompt = (textContent as any).text
          }
        }
      } catch (error) {
        console.error("Error fetching template:", error)
        // Fall back to default system prompt
      }
    }

    const audioBuffer = await audio.arrayBuffer()

    const stream = await client.chat.completions.create({
      model: "Qwen2.5-Omni-7B",
      mode: "audio" as any,
      stream: true,
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: "audio",
          audio: Array.from(new Uint8Array(audioBuffer)),
        } as any,
      ],
    } as any)

    return new NextResponse(stream as any, {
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
