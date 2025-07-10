import { createOpenRouter } from "@openrouter/ai-sdk-provider"
import { streamText } from "ai"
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
    const { messages, model, systemMessages, inputVariables } = await req.json()

    if (!model) {
      return new Response(JSON.stringify({ error: "Model is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      })
    }

    const aiModel = openrouter(model)

    let processedMessages = [...messages]

    // Process system messages
    if (systemMessages && systemMessages.length > 0) {
      let systemMsgs = [...systemMessages]

      // Replace template variables
      if (inputVariables) {
        systemMsgs = systemMsgs.map((msg) => {
          let content = msg.content
          for (const [key, value] of Object.entries(inputVariables || {})) {
            content = content.replace(
              new RegExp(`\\{\\{${key}\\}\\}`, "g"),
              value,
            )
          }
          return { ...msg, content }
        })
      }

      processedMessages = [...systemMsgs, ...processedMessages]
    }

    const result = await streamText({
      model: aiModel,
      messages: processedMessages,
      maxTokens: 1000,
    })

    // Use the built-in streaming response
    return result.toDataStreamResponse()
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
