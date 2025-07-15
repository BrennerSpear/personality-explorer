import { useEffect, useRef, useState } from "react"

interface UseVoiceReturn {
  chat: () => Promise<void>
  toggleRecording: () => void
  isRecording: boolean
  isPlaying: boolean
}

export default function useVoice(): UseVoiceReturn {
  const audioContextRef = useRef<AudioContext | undefined>(undefined)
  const recorderRef = useRef<MediaRecorder | undefined>(undefined)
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

        // Download the WAV file for testing
        // const url = URL.createObjectURL(wavBlob)
        // const a = document.createElement("a")
        // a.href = url
        // a.download = `recording-${Date.now()}.wav`
        // document.body.appendChild(a)
        // a.click()
        // document.body.removeChild(a)
        // URL.revokeObjectURL(url)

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

      recorder.start()
    } catch (error) {
      console.error("Error starting recording:", error)
      setIsRecording(false)
    }
  }

  const chat = async () => {
    if (isRecording) return

    try {
      setIsRecording(true)

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      // Try to use WAV format if supported, otherwise fall back to webm
      let mimeType = "audio/webm"
      if (MediaRecorder.isTypeSupported("audio/wav")) {
        console.log("Using WAV format")
        mimeType = "audio/wav"
      }

      const recorder = new MediaRecorder(stream, {
        mimeType: mimeType,
      })

      const chunks: BlobPart[] = []

      recorder.ondataavailable = (event) => {
        chunks.push(event.data)
      }

      recorder.start()

      recorder.onstop = async () => {
        // clearTimeout(timer)
        setIsRecording(false)

        // Stop all audio tracks to release microphone
        for (const track of stream.getTracks()) {
          track.stop()
        }

        const webmBlob = new Blob(chunks, { type: recorder.mimeType })

        // Convert to WAV format for backend compatibility
        const wavBlob = await convertWebMToWAV(webmBlob)

        // Download the WAV file for testing
        // const url = URL.createObjectURL(wavBlob)
        // const a = document.createElement('a')
        // a.href = url
        // a.download = `recording-${Date.now()}.wav`
        // document.body.appendChild(a)
        // a.click()
        // document.body.removeChild(a)
        // URL.revokeObjectURL(url)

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

  const convertWebMToWAV = async (webmBlob: Blob): Promise<Blob> => {
    // Create an audio context to decode the WebM audio
    const audioContext = new (
      window.AudioContext || (window as any).webkitAudioContext
    )()

    // Read the blob as array buffer
    const arrayBuffer = await webmBlob.arrayBuffer()

    // Decode the audio data
    const audioBuffer = await audioContext.decodeAudioData(arrayBuffer)

    // Convert to WAV
    const wavBuffer = audioBufferToWav(audioBuffer)

    // Create blob from WAV buffer
    return new Blob([wavBuffer], { type: "audio/wav" })
  }

  const audioBufferToWav = (audioBuffer: AudioBuffer): ArrayBuffer => {
    const numChannels = audioBuffer.numberOfChannels
    const sampleRate = audioBuffer.sampleRate
    const length = audioBuffer.length * numChannels * 2 + 44
    const buffer = new ArrayBuffer(length)
    const view = new DataView(buffer)

    // WAV header
    const writeString = (offset: number, string: string) => {
      for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i))
      }
    }

    writeString(0, "RIFF")
    view.setUint32(4, length - 8, true)
    writeString(8, "WAVE")
    writeString(12, "fmt ")
    view.setUint32(16, 16, true)
    view.setUint16(20, 1, true)
    view.setUint16(22, numChannels, true)
    view.setUint32(24, sampleRate, true)
    view.setUint32(28, sampleRate * numChannels * 2, true)
    view.setUint16(32, numChannels * 2, true)
    view.setUint16(34, 16, true)
    writeString(36, "data")
    view.setUint32(40, length - 44, true)

    // Convert audio data
    let offset = 44
    for (let i = 0; i < audioBuffer.length; i++) {
      for (let channel = 0; channel < numChannels; channel++) {
        const sample = Math.max(
          -1,
          Math.min(1, audioBuffer.getChannelData(channel)[i]),
        )
        view.setInt16(offset, sample * 0x7fff, true)
        offset += 2
      }
    }

    return buffer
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
    toggleRecording,
    isRecording,
    isPlaying,
  }
}
