import { useEffect, useRef, useState } from "react"

interface UseVoiceReturn {
  chat: (templateName?: string) => Promise<void>
  isRecording: boolean
  isPlaying: boolean
}

export default function useVoice(): UseVoiceReturn {
  const audioContextRef = useRef<AudioContext | undefined>(undefined)
  const [isRecording, setIsRecording] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)

  useEffect(() => {
    if (typeof window !== "undefined") {
      const AudioContextClass =
        window.AudioContext || (window as any).webkitAudioContext
      audioContextRef.current = new AudioContextClass()
    }

    return () => {
      void audioContextRef.current?.close()
    }
  }, [])

  const chat = async (templateName?: string) => {
    if (isRecording) return

    try {
      setIsRecording(true)

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream, {
        mimeType: "audio/webm;codecs=opus",
      })

      const chunks: BlobPart[] = []

      recorder.ondataavailable = (event) => {
        chunks.push(event.data)
      }

      recorder.start()

      // Auto-stop after 1.5 seconds of silence (simplified implementation)
      const timer = setTimeout(() => {
        recorder.stop()
      }, 1500)

      recorder.onstop = async () => {
        clearTimeout(timer)
        setIsRecording(false)

        // Stop all audio tracks to release microphone
        for (const track of stream.getTracks()) {
          track.stop()
        }

        const blob = new Blob(chunks, { type: recorder.mimeType })

        // Create FormData to send both audio and template name
        const formData = new FormData()
        formData.append("audio", blob)
        if (templateName) {
          formData.append("templateName", templateName)
        }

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
              if (data.audio) {
                await playAudio(data.audio)
              }
            } catch (error) {
              console.error("Error parsing chunk:", error)
            }
          }
        }

        setIsPlaying(false)
      }
    } catch (error) {
      console.error("Error in voice chat:", error)
      setIsRecording(false)
      setIsPlaying(false)
    }
  }

  const playAudio = async (base64Audio: string) => {
    if (!audioContextRef.current) return

    try {
      const audioData = atob(base64Audio)
      const audioArray = new Uint8Array(audioData.length)

      for (let i = 0; i < audioData.length; i++) {
        audioArray[i] = audioData.charCodeAt(i)
      }

      const audioBuffer = await audioContextRef.current.decodeAudioData(
        audioArray.buffer,
      )

      const source = audioContextRef.current.createBufferSource()
      source.buffer = audioBuffer
      source.connect(audioContextRef.current.destination)
      source.start()
    } catch (error) {
      console.error("Error playing audio:", error)
    }
  }

  return {
    chat,
    isRecording,
    isPlaying,
  }
}
