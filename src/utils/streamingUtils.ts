import { createParser } from "eventsource-parser"

/**
 * Streaming response processing utilities
 */

interface StreamingCallbacks {
  onTranscriptChunk: (transcript: string) => void
  onAudioChunk: (audioData: string) => void
  onStreamComplete?: () => void
}

type StreamingResponse = {
  choices: {
    delta: {
      audio: {
        transcript: string
        data: string
      }
    }
    finish_reason?: string | null
  }[]
  object: string
  usage?: {
    prompt_tokens: number
    completion_tokens: number
    total_tokens: number
    completion_tokens_details: {
      audio_tokens: number
      text_tokens: number
    }
    prompt_tokens_details: {
      text_tokens: number
    }
  }
  created: number
  system_fingerprint: string | null
  model: string
  id: string
}

/**
 * Process streaming response from voice API
 */
export async function processStreamingResponse(
  response: Response,
  callbacks: StreamingCallbacks,
): Promise<void> {
  if (!response.body) {
    throw new Error("No response body")
  }

  const handleChunk = (data: StreamingResponse) => {
    console.log("data:", data.choices?.[0]?.delta?.audio?.data?.length)
    try {
      const choice = data.choices?.[0]

      // Check if stream is complete (finish_reason or usage present)
      if (data.usage || choice?.finish_reason) {
        console.log("Stream complete, usage:", data.usage)
        callbacks.onStreamComplete?.()
      }

      if (choice?.delta?.audio) {
        // Handle transcript
        if (choice.delta.audio.transcript) {
          callbacks.onTranscriptChunk(choice.delta.audio.transcript)
        }
        // Handle audio data
        if (choice.delta.audio.data) {
          console.log(
            "Received audio chunk, length:",
            choice.delta.audio.data.length,
          )
          try {
            callbacks.onAudioChunk(choice.delta.audio.data)
          } catch (error) {
            console.warn("Could not play audio chunk:", error)
          }
        }
      }
    } catch (error) {
      console.error("Error parsing chunk:", error)
    }
  }

  const parser = createParser({
    onEvent: (event) => {
      const data = JSON.parse(event.data) as StreamingResponse
      handleChunk(data)
    },
    onError: (error) => {
      console.error("Error parsing chunk:", error)
    },
    onRetry: () => {
      console.log("Stream retry")
    },
  })

  const reader = response.body.getReader()
  const decoder = new TextDecoder()

  while (true) {
    const { value, done } = await reader.read()
    if (done) break

    parser.feed(decoder.decode(value))
  }
}
