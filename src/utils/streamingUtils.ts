/**
 * Streaming response processing utilities
 */

interface StreamingCallbacks {
  onTranscriptChunk: (transcript: string) => void
  onAudioChunk: (audioData: string) => Promise<void>
  onStreamComplete?: () => void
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

  const reader = response.body.getReader()
  let buffer = ""
  const decoder = new TextDecoder()

  while (true) {
    const { value, done } = await reader.read()
    if (done) break

    buffer += decoder.decode(value)

    // Process complete chunks
    const lines = buffer.split("\n\n")
    buffer = lines.pop() || "" // Keep incomplete line in buffer

    for (const line of lines) {
      if (!line.startsWith("data:")) continue

      try {
        const data = JSON.parse(line.slice(5))
        const choice = data.choices?.[0]

        // Check if stream is complete (finish_reason or usage present)
        if (data.usage || choice?.finish_reason) {
          console.log("Stream complete, usage:", data.usage)
          callbacks.onStreamComplete?.()
          continue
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
              await callbacks.onAudioChunk(choice.delta.audio.data)
            } catch (error) {
              console.warn("Could not play audio chunk:", error)
            }
          }
        }
      } catch (error) {
        console.error("Error parsing chunk:", error)
      }
    }
  }
}
