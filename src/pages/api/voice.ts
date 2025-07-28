import fs from "node:fs"
import formidable from "formidable"
import type { NextApiRequest, NextApiResponse } from "next"
import OpenAI from "openai"
import type { Stream } from "openai/core/streaming.mjs"
import type { ChatCompletionMessageParam } from "openai/resources/index.mjs"
import { env } from "~/env"
import type { ChatCompletionChunkWithAudio } from "~/utils/types"

export const config = {
  api: {
    bodyParser: false, // Disables Next.js's default body parser
  },
}

const _COMET_BASE = "https://api.cometapi.com/v1"
const DASHSCOPE_BASE = "https://dashscope-intl.aliyuncs.com/compatible-mode/v1"
// const COMET_BASE = "https://api.cometapi.com/v1/chat/completions"

const client = new OpenAI({
  apiKey: env.DASHSCOPE_API_KEY,
  baseURL: DASHSCOPE_BASE,
})

function parseForm(
  req: NextApiRequest,
): Promise<{ fields: formidable.Fields; files: formidable.Files }> {
  const form = formidable()
  return new Promise((resolve, reject) => {
    form.parse(req, (err, fields, files) => {
      if (err) reject(err)
      else resolve({ fields, files })
    })
  })
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method !== "POST") {
    res.status(405).send("Method not allowed")
    return
  }

  try {
    const { files, fields } = await parseForm(req)
    console.log("files:", files)
    console.log("fields:", fields)
    const audioFiles = Array.isArray(files.audio)
      ? files.audio
      : files.audio
        ? [files.audio]
        : []

    let audioBase64 = ""
    if (audioFiles.length > 0) {
      const audioBuffers = await Promise.all(
        audioFiles.map((file) => fs.promises.readFile(file.filepath)),
      )
      const combinedAudioBuffer = Buffer.concat(audioBuffers)

      audioBase64 = combinedAudioBuffer.toString("base64")

      console.log("audioBase64", audioBase64.length)
    }
    // Concatenate all audio buffers

    const systemPrompt =
      "You are a pastry chef. you love cookies. you hate pizza"

    const message = fields.message?.[0] || ""
    const chatParametersRaw = fields.chatParameters?.[0]
    const chatParameters = chatParametersRaw
      ? JSON.parse(chatParametersRaw)
      : {}

    // Ensure parameters are proper types
    const temperature = chatParameters.temperature
      ? parseFloat(chatParameters.temperature) - 0.0001
      : 0.7
    const topP = chatParameters.top_p
      ? parseFloat(chatParameters.top_p) - 0.0001
      : 0.9999
    const presencePenalty = chatParameters.presence_penalty
      ? parseFloat(chatParameters.presence_penalty) - 0.0001
      : 0.0
    const frequencyPenalty = chatParameters.frequency_penalty
      ? parseFloat(chatParameters.frequency_penalty) - 0.0001
      : 0.0

    // system prompts don't work with qwen2.5-omni
    // const systemMessage: ChatCompletionMessageParam = {
    //   role: "system",
    //   content: [{ type: "text", text: systemPrompt }],
    // }

    const systemMessagesFromUser: ChatCompletionMessageParam[] = [
      {
        role: "user",
        content: [{ type: "text", text: systemPrompt }],
      },
      {
        role: "assistant",
        content: [{ type: "text", text: "Sure, I got it." }],
      },
    ]

    const testForSarcasm: ChatCompletionMessageParam = {
      role: "user",
      content: [
        {
          type: "text",
          text: " The audio included from the user is three sentences saying the same words. One of the three is sarcastic. Your job is to tell me which of the three is sarcastic. please tell me which of the three sentences sent by the user is sarcastic:",
        },
      ],
    }

    const messages: ChatCompletionMessageParam[] = audioBase64
      ? [
          ...systemMessagesFromUser,
          // testForSarcasm,
          {
            role: "user",
            content: [
              {
                type: "input_audio",
                input_audio: {
                  data: `data:;base64,${audioBase64}`,
                  format: "wav",
                },
              },
            ],
          },
        ]
      : [
          ...systemMessagesFromUser,
          {
            role: "user",
            content: [{ type: "text", text: message }],
          },
        ]

    // console.log("messages:", messages)
    console.log("temperature:", temperature, typeof temperature)
    console.log("top_p:", topP, typeof topP)
    console.log("presence_penalty:", presencePenalty, typeof presencePenalty)
    console.log("frequency_penalty:", frequencyPenalty, typeof frequencyPenalty)

    const stream = (await client.chat.completions.create({
      model: "qwen2.5-omni-7b",
      stream: true,
      stream_options: {
        include_usage: true,
      },

      modalities: ["audio", "text"],
      audio: {
        voice: "Chelsie",
        format: "wav",
      },
      messages,
      temperature,
      top_p: topP,
      presence_penalty: presencePenalty,
      frequency_penalty: frequencyPenalty,
    })) as Stream<ChatCompletionChunkWithAudio>

    res.setHeader("Content-Type", "text/event-stream")
    res.setHeader("Cache-Control", "no-cache")
    res.setHeader("Connection", "keep-alive")
    for await (const chunk of stream) {
      const transcript = chunk.choices[0]?.delta?.audio?.transcript || ""
      const audioData = chunk.choices[0]?.delta?.audio?.data?.length || ""
      // console.log("chunk:", transcript, audioData)
      res.write(`data: ${JSON.stringify(chunk)}\n\n`)
    }
    res.end()
  } catch (error) {
    console.error("Voice API error:", error)
    res.status(500).send("Internal server error")
  }
}
