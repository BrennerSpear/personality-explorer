import { useEffect, useRef, useState } from "react"
import { convertWebMToWAV, decodeBase64Audio } from "~/utils/audioProcessing"
import { AudioPlaybackQueue } from "~/utils/audioPlayback"
import { recordAudio, stopMediaStream } from "~/utils/recording"

interface UseVoiceReturn {
  chat: () => Promise<void>
  toggleRecording: () => void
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

        if (!response.body) {
          console.error("No response body")
          return
        }

        // Process streaming response
        const reader = response.body.getReader()
        let buffer = ""
        const decoder = new TextDecoder()

        setIsPlaying(true)
        setTranscript("")
        playbackQueueRef.current?.clearQueue()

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
              if (choice?.delta?.audio) {
                // Handle transcript
                if (choice.delta.audio.transcript) {
                  setTranscript((prev) => prev + choice.delta.audio.transcript)
                }
                // Handle audio data
                if (choice.delta.audio.data && audioContextRef.current) {
                  console.log(
                    "Received audio chunk, length:",
                    choice.delta.audio.data.length,
                  )
                  try {
                    const audioBuffer = await decodeBase64Audio(
                      choice.delta.audio.data,
                      audioContextRef.current,
                    )
                    await playbackQueueRef.current?.addToQueue(audioBuffer)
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

        // Wait for all audio to finish playing
        await playbackQueueRef.current?.waitForQueueToFinish()
        setIsPlaying(false)
      }

      recorder.start()
    } catch (error) {
      console.error("Error starting recording:", error)
      setIsRecording(false)
    }
  }

  // Remove duplicate chat function - use startRecording instead
  const chat = startRecording

  return {
    chat,
    toggleRecording,
    isRecording,
    isPlaying,
    transcript,
  }
}
