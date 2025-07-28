import fs from "node:fs"
import formidable from "formidable"
import type { NextApiRequest, NextApiResponse } from "next"
import OpenAI from "openai"
import type { Stream } from "openai/core/streaming.mjs"
import type { ChatCompletionMessageParam } from "openai/resources/index.mjs"
import { createClient } from "@deepgram/sdk"
import { env } from "~/env"
import type { ChatCompletionChunkWithAudio } from "~/utils/types"
import { getOrCreateConversation, addMessageToConversation } from "~/utils/kv"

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
      }
    )

    if (error) {
      throw new Error(`Deepgram error: ${error.message}`)
    }

    return result?.results?.channels?.[0]?.alternatives?.[0]?.transcript || ""
  } catch (error) {
    console.error("Deepgram transcription error:", error)
    throw error
  }
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  const startTime = Date.now()
  
  if (req.method !== "POST") {
    res.status(405).send("Method not allowed")
    return
  }

  try {
    console.log(`[TIMING] Starting voice API request at ${new Date().toISOString()}`)
    
    const parseStart = Date.now()
    const { files, fields } = await parseForm(req)
    console.log(`[TIMING] Form parsing took: ${Date.now() - parseStart}ms`)
    console.log("files:", files)
    console.log("fields:", fields)
    
    // Get conversation ID from request
    const conversationId = fields.conversationId?.[0] || `conv_${Date.now()}`
    console.log("conversationId:", conversationId)
    
    const audioFiles = Array.isArray(files.audio)
      ? files.audio
      : files.audio
        ? [files.audio]
        : []

    let audioBase64 = ""
    let userTranscript = ""
    
    if (audioFiles.length > 0) {
      const fileReadStart = Date.now()
      const audioBuffers = await Promise.all(
        audioFiles.map((file) => fs.promises.readFile(file.filepath)),
      )
      const combinedAudioBuffer = Buffer.concat(audioBuffers)
      audioBase64 = combinedAudioBuffer.toString("base64")
      console.log(`[TIMING] Audio file reading and base64 encoding took: ${Date.now() - fileReadStart}ms`)
      
      // Transcribe audio using Deepgram for KV storage
      try {
        const transcribeStart = Date.now()
        userTranscript = await transcribeAudio(combinedAudioBuffer)
        console.log(`[TIMING] Deepgram transcription took: ${Date.now() - transcribeStart}ms`)
        console.log("Transcribed text:", userTranscript)
      } catch (error) {
        console.error("Transcription error:", error)
        // Continue with audio-only flow if transcription fails
      }
    }

    const systemPrompt =
      "You are a pastry chef. you love cookies. you hate pizza"

    const message = fields.message?.[0] || ""
    const chatParametersRaw = fields.chatParameters?.[0]
    const chatParameters = chatParametersRaw
      ? JSON.parse(chatParametersRaw)
      : {}

    // Get or create conversation and load history
    const kvStart = Date.now()
    const conversation = await getOrCreateConversation(conversationId)
    console.log(`[TIMING] KV getOrCreateConversation took: ${Date.now() - kvStart}ms`)
    
    // Store user message in KV (use transcript if available, otherwise text input)
    const userMessage = userTranscript || message
    if (userMessage) {
      const kvStoreStart = Date.now()
      await addMessageToConversation(conversationId, {
        type: 'user',
        content: userMessage,
        audioTranscript: !!userTranscript,
      })
      console.log(`[TIMING] KV addMessageToConversation (user) took: ${Date.now() - kvStoreStart}ms`)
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
    const historyMessages: ChatCompletionMessageParam[] = conversationHistory.map(msg => ({
      role: msg.type as "user" | "assistant",
      content: [{ type: "text", text: msg.content }]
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

    // console.log("messages:", messages)
    console.log("temperature:", temperature, typeof temperature)
    console.log("top_p:", topP, typeof topP)
    console.log("presence_penalty:", presencePenalty, typeof presencePenalty)
    console.log("frequency_penalty:", frequencyPenalty, typeof frequencyPenalty)

    const qwenStart = Date.now()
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
    console.log(`[TIMING] Qwen API call initiation took: ${Date.now() - qwenStart}ms`)

    res.setHeader("Content-Type", "text/event-stream")
    res.setHeader("Cache-Control", "no-cache")
    res.setHeader("Connection", "keep-alive")
    
    // Send transcribed user message immediately if available
    if (userTranscript) {
      res.write(`data: ${JSON.stringify({
        type: 'user_transcribed',
        message: userTranscript,
        isAudio: true,
      })}\n\n`)
    } else if (message) {
      res.write(`data: ${JSON.stringify({
        type: 'user_transcribed', 
        message: message,
        isAudio: false,
      })}\n\n`)
    }
    
    let assistantResponse = ""
    let firstChunkTime: number | null = null
    let chunkCount = 0
    
    for await (const chunk of stream) {
      if (!firstChunkTime) {
        firstChunkTime = Date.now()
        console.log(`[TIMING] Time to first chunk: ${firstChunkTime - qwenStart}ms`)
      }
      chunkCount++
      const transcript = chunk.choices[0]?.delta?.audio?.transcript || ""
      if (transcript) {
        assistantResponse += transcript
      }
      
      const _audioData = chunk.choices[0]?.delta?.audio?.data?.length || ""
      res.write(`data: ${JSON.stringify(chunk)}\n\n`)
    }
    
    console.log(`[TIMING] Streaming completed. Total chunks: ${chunkCount}, Total streaming time: ${Date.now() - qwenStart}ms`)
    
    // Store assistant response in KV
    if (assistantResponse.trim()) {
      try {
        const kvStoreAssistantStart = Date.now()
        await addMessageToConversation(conversationId, {
          type: 'assistant',
          content: assistantResponse.trim(),
        })
        console.log(`[TIMING] KV addMessageToConversation (assistant) took: ${Date.now() - kvStoreAssistantStart}ms`)
        console.log("Stored assistant response in KV:", assistantResponse.trim())
      } catch (error) {
        console.error("Error storing assistant response:", error)
      }
    }
    
    res.end()
    console.log(`[TIMING] Total request processing time: ${Date.now() - startTime}ms`)
  } catch (error) {
    console.error("Voice API error:", error)
    res.status(500).send("Internal server error")
  }
}
