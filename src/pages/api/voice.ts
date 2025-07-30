import fs from "node:fs"
import { createClient } from "@deepgram/sdk"
import formidable from "formidable"
import type { NextApiRequest, NextApiResponse } from "next"
import OpenAI from "openai"
import type { Stream } from "openai/core/streaming.mjs"
import type { ChatCompletionMessageParam } from "openai/resources/index.mjs"
import { env } from "~/env"
import { addMessageToConversation, getOrCreateConversation } from "~/utils/kv"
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

const deepgram = createClient(env.DEEPGRAM_API_KEY)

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

async function transcribeAudio(audioBuffer: Buffer): Promise<string> {
  try {
    const { result, error } = await deepgram.listen.prerecorded.transcribeFile(
      audioBuffer,
      {
        model: "nova-2",
        smart_format: true,
        punctuate: true,
        language: "en-US",
      },
    )

    if (error) {
      throw new Error(`Deepgram error: ${error.message}`)
    }

    return result?.results?.channels?.[0]?.alternatives?.[0]?.transcript || ""
  } catch (error) {
    // biome-ignore lint/complexity/noUselessCatch: In case we want to add a console log.
    throw error
  }
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  const _startTime = Date.now()

  if (req.method !== "POST") {
    res.status(405).send("Method not allowed")
    return
  }

  try {
    const { files, fields } = await parseForm(req)

    // Get conversation ID from request
    const conversationId = fields.conversationId?.[0] || `conv_${Date.now()}`

    const audioFiles = Array.isArray(files.audio)
      ? files.audio
      : files.audio
        ? [files.audio]
        : []

    let audioBase64 = ""
    let userTranscript = ""

    if (audioFiles.length > 0) {
      const audioBuffers = await Promise.all(
        audioFiles.map((file) => fs.promises.readFile(file.filepath)),
      )
      const combinedAudioBuffer = Buffer.concat(audioBuffers)
      audioBase64 = combinedAudioBuffer.toString("base64")

      // Transcribe audio using Deepgram for KV storage
      try {
        const _transcribeStart = Date.now()
        userTranscript = await transcribeAudio(combinedAudioBuffer)
      } catch (_error) {
        // Continue with audio-only flow if transcription fails
      }
    }

    const systemPrompt =
      fields.systemPrompt?.[0] ||
      "You are a pastry chef. you love cookies. you hate pizza"

    const message = fields.message?.[0] || ""
    const chatParametersRaw = fields.chatParameters?.[0]
    const chatParameters = chatParametersRaw
      ? JSON.parse(chatParametersRaw)
      : {}

    // Get or create conversation and load history
    const conversation = await getOrCreateConversation(conversationId)

    // Store user message in KV (use transcript if available, otherwise text input)
    const userMessage = userTranscript || message
    if (userMessage) {
      const _kvStoreStart = Date.now()
      await addMessageToConversation(conversationId, {
        type: "user",
        content: userMessage,
        audioTranscript: !!userTranscript,
      })
    }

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

    const _testForSarcasm: ChatCompletionMessageParam = {
      role: "user",
      content: [
        {
          type: "text",
          text: " The audio included from the user is three sentences saying the same words. One of the three is sarcastic. Your job is to tell me which of the three is sarcastic. please tell me which of the three sentences sent by the user is sarcastic:",
        },
      ],
    }

    // Build conversation history (exclude the current message we just added)
    const conversationHistory = conversation.messages.slice(0, -1)
    const historyMessages: ChatCompletionMessageParam[] =
      conversationHistory.map((msg) => ({
        role: msg.type as "user" | "assistant",
        content: [{ type: "text", text: msg.content }],
      }))

    const messages: ChatCompletionMessageParam[] = audioBase64
      ? [
          ...systemMessagesFromUser,
          ...historyMessages,
          // Current message with audio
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
          ...historyMessages,
          // Current message as text
          {
            role: "user",
            content: [{ type: "text", text: message }],
          },
        ]

    const stream = (await client.chat.completions.create({
      model: chatParameters.model || "qwen-omni-turbo",
      stream: true,
      stream_options: {
        include_usage: true,
      },

      modalities: ["audio", "text"],
      audio: {
        voice: chatParameters.voice || "Chelsie",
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

    // Send transcribed user message immediately if available
    if (userTranscript) {
      res.write(
        `data: ${JSON.stringify({
          type: "user_transcribed",
          message: userTranscript,
          isAudio: true,
        })}\n\n`,
      )
    } else if (message) {
      res.write(
        `data: ${JSON.stringify({
          type: "user_transcribed",
          message: message,
          isAudio: false,
        })}\n\n`,
      )
    }

    let assistantResponse = ""
    let firstChunkTime: number | null = null
    let _chunkCount = 0

    for await (const chunk of stream) {
      if (!firstChunkTime) {
        firstChunkTime = Date.now()
      }
      _chunkCount++
      const transcript = chunk.choices[0]?.delta?.audio?.transcript || ""
      if (transcript) {
        assistantResponse += transcript
      }

      const _audioData = chunk.choices[0]?.delta?.audio?.data?.length || ""
      res.write(`data: ${JSON.stringify(chunk)}\n\n`)
    }

    // Store assistant response in KV
    if (assistantResponse.trim()) {
      try {
        const _kvStoreAssistantStart = Date.now()
        await addMessageToConversation(conversationId, {
          type: "assistant",
          content: assistantResponse.trim(),
        })
      } catch (_error) {}
    }

    res.end()
  } catch (_error) {
    res.status(500).send("Internal server error")
  }
}
