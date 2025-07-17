import fs from "node:fs"
import formidable from "formidable"
import type { NextApiRequest, NextApiResponse } from "next"
import OpenAI from "openai"
import type { Stream } from "openai/core/streaming.mjs"
import type { ChatCompletionChunk } from "openai/resources/index.mjs"
import { env } from "~/env"

export const config = {
  api: {
    bodyParser: false, // Disables Next.js's default body parser
  },
}

const _COMET_BASE = "https://api.cometapi.com/v1"
const DASHSCOPE_BASE = "https://dashscope-intl.aliyuncs.com/compatible-mode/v1"
// const COMET_BASE = "https://api.cometapi.com/v1/chat/completions"
const SYSTEM_PROMPT = ""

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
    // if (audioFiles.length === 0) {
    //   res.status(400).send("No audio file provided")
    //   return
    // }

    if (audioFiles.length > 0) {
      const audioBuffers = await Promise.all(
        audioFiles.map((file) => fs.promises.readFile(file.filepath)),
      )
      const combinedAudioBuffer = Buffer.concat(audioBuffers)

      const audioBase64 = combinedAudioBuffer.toString("base64")

      console.log("audioBase64", audioBase64.length)
    }
    // Concatenate all audio buffers

    const _systemPrompt = SYSTEM_PROMPT || "You are a cheerful companion."

    const message = fields.message?.[0] || ""

    // const stream = await client.chat.completions.create({
    //   model: "qwen2.5-omni-7b",
    //   stream: true,
    //   stream_options: {
    //     include_usage: true,
    //   },
    //   modalities: ["audio", "text"],
    //   audio: {
    //     format: "wav",
    //     voice: "Cherry",
    //   },
    //   messages: [
    //     { role: "system", content: systemPrompt },
    //     {
    //       role: "user",
    //       content: [
    //         {
    //           type: "input_audio",
    //           input_audio: {
    //             data: audioBase64,
    //             format: "wav",
    //           },
    //         },
    //       ],
    //     },
    //   ],
    // })

    type ChatCompletionChunkWithAudio = ChatCompletionChunk & {
      choices: Array<{
        delta: ChatCompletionChunk["choices"][number]["delta"] & {
          audio?: {
            transcript?: string
            data?: string
          }
        }
      }>
    }

    const stream = (await client.chat.completions.create({
      model: "qwen2.5-omni-7b",
      messages: [{ role: "user", content: message }],
      stream: true,
      stream_options: {
        include_usage: true,
      },
      modalities: ["text", "audio"],
      audio: { voice: "Chelsie", format: "wav" },
    })) as Stream<ChatCompletionChunkWithAudio>

    res.setHeader("Content-Type", "text/event-stream")
    res.setHeader("Cache-Control", "no-cache")
    res.setHeader("Connection", "keep-alive")
    for await (const chunk of stream) {
      const transcript = chunk.choices[0]?.delta?.audio?.transcript || ""
      const audioData = chunk.choices[0]?.delta?.audio?.data?.length || ""
      console.log("chunk:", transcript, audioData)
      res.write(`data: ${JSON.stringify(chunk)}\n\n`)
    }
    res.end()
  } catch (error) {
    console.error("Voice API error:", error)
    res.status(500).send("Internal server error")
  }
}
