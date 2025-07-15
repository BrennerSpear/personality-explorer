import { useEffect, useRef, useState } from "react"
import {
  convertWebMToWAV,
  decodeAudioChunk,
  waitForAudioQueueToFinish,
} from "~/utils/audioUtils"
import { processStreamingResponse } from "~/utils/streamingUtils"

interface UseVoiceReturn {
  toggleRecording: () => void
  isRecording: boolean
  isPlaying: boolean
  transcript: string
}

export default function useVoice(): UseVoiceReturn {
  const audioContextRef = useRef<AudioContext | undefined>(undefined)
  const recorderRef = useRef<MediaRecorder | undefined>(undefined)
  const audioQueueRef = useRef<AudioBuffer[]>([])
  const isPlayingAudioRef = useRef<boolean>(false)
  const [isRecording, setIsRecording] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [transcript, setTranscript] = useState("")

  useEffect(() => {
    if (typeof window !== "undefined") {
      const AudioContextClass =
        window.AudioContext ||
        (
          window as Window &
            typeof globalThis & { webkitAudioContext?: typeof AudioContext }
        ).webkitAudioContext
      if (AudioContextClass) {
        audioContextRef.current = new AudioContextClass()
      }
    }

    return () => {
      void audioContextRef.current?.close()
    }
  }, [])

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

        setIsPlaying(true)
        setTranscript("")
        audioQueueRef.current = []
        isPlayingAudioRef.current = false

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
        await waitForAudioQueueToFinish(
          audioQueueRef.current,
          () => isPlayingAudioRef.current,
        )
        console.log("Audio queue finished, setting isPlaying to false")

        // Ensure we received the stream complete signal
        if (!streamComplete) {
          console.warn("Stream ended without completion signal")
        }

        setIsPlaying(false)
      }

      recorder.start()
    } catch (error) {
      console.error("Error starting recording:", error)
      setIsRecording(false)
    }
  }

  const playAudioChunk = async (base64Audio: string) => {
    if (!audioContextRef.current) return

    try {
      const audioBuffer = decodeAudioChunk(base64Audio, audioContextRef.current)
      audioQueueRef.current.push(audioBuffer)
      playNextInQueue()
    } catch (error) {
      console.error("Error playing PCM audio chunk:", error)
    }
  }

  const playNextInQueue = () => {
    if (
      !audioContextRef.current ||
      isPlayingAudioRef.current ||
      audioQueueRef.current.length === 0
    ) {
      return
    }

    const audioBuffer = audioQueueRef.current.shift()
    if (!audioBuffer) return

    isPlayingAudioRef.current = true
    console.log(
      `Playing audio chunk, ${audioQueueRef.current.length} remaining in queue`,
    )

    const source = audioContextRef.current.createBufferSource()
    source.buffer = audioBuffer
    source.connect(audioContextRef.current.destination)

    source.onended = () => {
      isPlayingAudioRef.current = false
      console.log(
        `Audio chunk ended, queue length: ${audioQueueRef.current.length}`,
      )
      // Play next chunk in queue
      playNextInQueue()
    }

    source.start(0)
  }

  return {
    toggleRecording,
    isRecording,
    isPlaying,
    transcript,
  }
}
