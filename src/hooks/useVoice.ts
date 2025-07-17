import { useEffect, useRef, useState } from "react"
import { convertWebMToWAV } from "~/utils/audioUtils"
import { processStreamingResponse } from "~/utils/streamingUtils"
import { useAudioPlayback } from "./useAudioPlayback"

interface UseVoiceReturn {
  toggleRecording: () => void
  isRecording: boolean
  isPlaying: boolean
  transcript: string
  audioRef: React.RefObject<HTMLAudioElement | null>
  audioEnded: () => void
  makeQwenRequest: () => Promise<void>
}

export default function useVoice(): UseVoiceReturn {
  const recorderRef = useRef<MediaRecorder | undefined>(undefined)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [isRecording, setIsRecording] = useState(false)
  const [transcript, setTranscript] = useState("")

  const {
    addChunk,
    audioEnded,
    reset: resetAudioQueue,
    isPlaying,
    queueLength,
    currentUrl,
  } = useAudioPlayback()

  // Handle audio playback from audio machine
  useEffect(() => {
    if (!audioRef.current || !currentUrl) return

    console.log("currentUrl:", currentUrl)
    
    // Reset the audio element first
    audioRef.current.pause()
    audioRef.current.currentTime = 0
    
    audioRef.current.onloadedmetadata = () => {
      console.log(
        `📊 [audio] Duration: ${audioRef.current?.duration?.toFixed(2)}s`,
      )
    }

    audioRef.current.onerror = (e) => {
      console.error(`❌ [audio] Error:`, e)
      // Log more detailed error information
      const audio = e.target as HTMLAudioElement
      console.error(`Audio error code: ${audio.error?.code}`)
      console.error(`Audio error message: ${audio.error?.message}`)
      console.error(`Audio src: ${audio.src}`)
      audioEnded()
    }

    audioRef.current.oncanplaythrough = () => {
      console.log(`✅ [audio] Can play through`)
      audioRef.current?.play().catch((error) => {
        console.error(`❌ [audio] Play error:`, error)
        audioEnded()
      })
    }

    audioRef.current.src = currentUrl
    audioRef.current.load() // Explicitly load the new source
    console.log(`📥 [audio] Loading new audio`)
  }, [currentUrl, audioEnded])

  const toggleRecording = () => {
    if (isPlaying) return

    if (isRecording) {
      // Stop recording
      recorderRef.current?.stop()
    } else {
      // Start recording
      void startRecording()
    }
  }

  const startRecording = async () => {
    try {
      setIsRecording(true)

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      // Try to use WAV format if supported, otherwise fall back to webm
      let mimeType = "audio/webm"
      if (MediaRecorder.isTypeSupported("audio/wav")) {
        mimeType = "audio/wav"
      }

      const recorder = new MediaRecorder(stream, {
        mimeType: mimeType,
      })

      recorderRef.current = recorder
      const chunks: BlobPart[] = []

      recorder.ondataavailable = (event) => {
        chunks.push(event.data)
      }

      recorder.onstop = async () => {
        setIsRecording(false)
        recorderRef.current = undefined

        // Stop all audio tracks to release microphone
        for (const track of stream.getTracks()) {
          track.stop()
        }

        const webmBlob = new Blob(chunks, { type: recorder.mimeType })

        // Convert to WAV format for backend compatibility
        const wavBlob = await convertWebMToWAV(webmBlob)

        // Create FormData to send audio
        const formData = new FormData()
        formData.append("audio", wavBlob, "recording.wav")

        // Send to API
        const response = await fetch("/api/voice", {
          method: "POST",
          body: formData,
        })

        setTranscript("")
        resetAudioQueue()

        let streamComplete = false

        // Process streaming response
        await processStreamingResponse(response, {
          onTranscriptChunk: (transcript) => {
            setTranscript((prev) => prev + transcript)
          },
          onAudioChunk: playAudioChunk,
          onStreamComplete: () => {
            streamComplete = true
            console.log("Stream complete, waiting for audio to finish")
          },
        })

        // Wait for all audio to finish playing
        console.log("Waiting for audio queue to finish...")
        await new Promise<void>((resolve) => {
          const checkInterval = setInterval(() => {
            if (!isPlaying && queueLength === 0) {
              clearInterval(checkInterval)
              resolve()
            }
          }, 100)
        })
        console.log("Audio queue finished")

        // Ensure we received the stream complete signal
        if (!streamComplete) {
          console.warn("Stream ended without completion signal")
        }
      }

      recorder.start()
    } catch (error) {
      console.error("Error starting recording:", error)
      setIsRecording(false)
    }
  }

  const playAudioChunk = async (base64Audio: string) => {
    addChunk(base64Audio)
    console.log("Added audio chunk to queue")
  }

  const makeQwenRequest = async () => {
    const formData = new FormData()
    // Send to API
    const response = await fetch("/api/voice", {
      method: "POST",
      body: formData,
    })

    // let streamComplete = false

    setTranscript("")
    resetAudioQueue()

    await processStreamingResponse(response, {
      onTranscriptChunk: (transcript) => {
        setTranscript((prev) => prev + transcript)
      },
      onAudioChunk: addChunk,
      onStreamComplete: () => {
        // streamComplete = true
        console.log("Data stream complete")
      },
    })
  }

  return {
    toggleRecording,
    isRecording,
    isPlaying,
    transcript,
    audioRef,
    audioEnded,
    makeQwenRequest,
  }
}