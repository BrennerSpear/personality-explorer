import { createParser } from "eventsource-parser"
import { useEffect, useRef, useState } from "react"
import { AudioPlaybackQueue } from "~/utils/audioPlayback"
import { convertWebMToWAV, decodeBase64Audio } from "~/utils/audioProcessing"
import { recordAudio, stopMediaStream } from "~/utils/recording"
import type { ChatCompletionChunkWithAudio } from "~/utils/types"

interface UseVoiceReturn {
  toggleRecording: () => void
  sendMessageToModel: (message: string) => Promise<void>
  isRecording: boolean
  isPlaying: boolean
  transcript: string
}

export default function useVoice(): UseVoiceReturn {
  const audioContextRef = useRef<AudioContext | undefined>(undefined)
  const recorderRef = useRef<MediaRecorder | undefined>(undefined)
  const playbackQueueRef = useRef<AudioPlaybackQueue | null>(null)
  const [isRecording, setIsRecording] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [transcript, setTranscript] = useState("")

  useEffect(() => {
    if (typeof window !== "undefined") {
      const AudioContextClass =
        window.AudioContext ||
        (window as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext
      audioContextRef.current = new AudioContextClass()
      if (audioContextRef.current) {
        playbackQueueRef.current = new AudioPlaybackQueue(
          audioContextRef.current,
        )
      }
    }

    return () => {
      void audioContextRef.current?.close()
    }
  }, [])

  const toggleRecording = () => {
    if (isPlaying) return

    if (isRecording) {
      recorderRef.current?.stop()
    } else {
      void startRecording()
    }
  }

  const handleStreamingResponse = async (response: Response) => {
    if (!response.body) {
      console.error("No response body")
      return
    }

    // Process streaming response with eventsource-parser
    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    const parser = createParser({
      onEvent: (event) => {
        if (event.data) {
          try {
            const data = JSON.parse(event.data) as ChatCompletionChunkWithAudio
            const choice = data.choices?.[0]
            const audioPayload = choice?.delta?.audio
            if (audioPayload) {
              // Handle transcript
              if (audioPayload.transcript) {
                setTranscript((prev) => prev + audioPayload.transcript)
              }
              // Handle audio data
              if (audioPayload.data && audioContextRef.current) {
                console.log(
                  "Received audio chunk, length:",
                  audioPayload.data.length,
                )
                decodeBase64Audio(audioPayload.data, audioContextRef.current)
                  .then((audioBuffer) =>
                    playbackQueueRef.current?.addToQueue(audioBuffer),
                  )
                  .catch((error) =>
                    console.warn("Could not play audio chunk:", error),
                  )
              }
            }
          } catch (error) {
            console.error("Error parsing SSE event:", error)
          }
        }
      },
    })

    setIsPlaying(true)
    setTranscript("")
    playbackQueueRef.current?.clearQueue()

    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      parser.feed(decoder.decode(value))
    }

    // Wait for all audio to finish playing
    await playbackQueueRef.current?.waitForQueueToFinish()
    setIsPlaying(false)
  }

  const startRecording = async () => {
    try {
      setIsRecording(true)

      const { recorder, stream } = await recordAudio()
      recorderRef.current = recorder
      const chunks: BlobPart[] = []

      recorder.ondataavailable = (event) => {
        chunks.push(event.data)
      }

      recorder.onstop = async () => {
        setIsRecording(false)
        recorderRef.current = undefined
        stopMediaStream(stream)

        const webmBlob = new Blob(chunks, { type: recorder.mimeType })
        const wavBlob = await convertWebMToWAV(webmBlob)

        // Create FormData to send audio
        const formData = new FormData()
        formData.append("audio", wavBlob, "recording.wav")

        // Send to API
        const response = await fetch("/api/voice", {
          method: "POST",
          body: formData,
        })

        await handleStreamingResponse(response)
      }

      recorder.start()
    } catch (error) {
      console.error("Error starting recording:", error)
      setIsRecording(false)
    }
  }

  const sendMessageToModel = async (message: string) => {
    const formData = new FormData()
    formData.append("message", message)
    const response = await fetch("/api/voice", {
      method: "POST",
      body: formData,
    })
    await handleStreamingResponse(response)
  }

  return {
    toggleRecording,
    sendMessageToModel,
    isRecording,
    isPlaying,
    transcript,
  }
}
