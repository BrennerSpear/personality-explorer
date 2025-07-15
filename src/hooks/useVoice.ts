import { useEffect, useRef, useState } from "react"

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
  const audioQueueRef = useRef<AudioBuffer[]>([])
  const isPlayingAudioRef = useRef<boolean>(false)
  const [isRecording, setIsRecording] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [transcript, setTranscript] = useState("")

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
        setTranscript("")
        audioQueueRef.current = []
        isPlayingAudioRef.current = false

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
                  setTranscript(prev => prev + choice.delta.audio.transcript)
                }
                // Handle audio data
                if (choice.delta.audio.data) {
                  console.log("Received audio chunk, length:", choice.delta.audio.data.length)
                  try {
                    await playAudioChunk(choice.delta.audio.data)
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
        await waitForAudioQueueToFinish()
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
        setTranscript("")
        audioQueueRef.current = []
        isPlayingAudioRef.current = false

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
                  setTranscript(prev => prev + choice.delta.audio.transcript)
                }
                // Handle audio data
                if (choice.delta.audio.data) {
                  console.log("Received audio chunk, length:", choice.delta.audio.data.length)
                  try {
                    await playAudioChunk(choice.delta.audio.data)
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
        await waitForAudioQueueToFinish()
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

  const processAccumulatedAudio = async () => {
    if (audioChunksRef.current.length === 0) return
    
    try {
      // Combine all accumulated chunks
      const combinedBase64 = audioChunksRef.current.join('')
      console.log("Processing combined audio, total length:", combinedBase64.length)
      
      // Clear the chunks
      audioChunksRef.current = []
      
      // Try to play the combined audio
      await playAudio(combinedBase64)
    } catch (error) {
      console.error("Error processing accumulated audio:", error)
    }
  }

  const waitForAudioQueueToFinish = async () => {
    return new Promise<void>((resolve) => {
      const checkQueue = () => {
        if (audioQueueRef.current.length === 0 && !isPlayingAudioRef.current) {
          resolve()
        } else {
          setTimeout(checkQueue, 100)
        }
      }
      checkQueue()
    })
  }

  const playAudioChunk = async (base64Audio: string) => {
    if (!audioContextRef.current) return

    try {
      // Decode base64 to binary data (browser-compatible)
      const binaryString = atob(base64Audio)
      const bytes = new Uint8Array(binaryString.length)
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i)
      }
      
      // Convert to Web Audio API format
      // Based on the example: 24kHz sample rate, 1 channel, 16-bit signed PCM
      const sampleRate = 24000
      const numChannels = 1
      const bytesPerSample = 2
      const numSamples = bytes.length / bytesPerSample

      // Create an AudioBuffer for the PCM data
      const audioBuffer = audioContextRef.current.createBuffer(
        numChannels,
        numSamples,
        sampleRate
      )

      // Convert 16-bit signed PCM to float32 samples
      const channelData = audioBuffer.getChannelData(0)
      const dataView = new DataView(bytes.buffer)
      
      for (let i = 0; i < numSamples; i++) {
        const byteIndex = i * 2
        if (byteIndex + 1 < bytes.length) {
          // Read 16-bit signed integer (little-endian)
          const sample = dataView.getInt16(byteIndex, true)
          // Convert from signed 16-bit (-32768 to 32767) to float (-1 to 1)
          channelData[i] = sample / 32768
        }
      }

      // Add to queue and try to play
      audioQueueRef.current.push(audioBuffer)
      playNextInQueue()
    } catch (error) {
      console.error("Error playing PCM audio chunk:", error)
    }
  }

  const playNextInQueue = () => {
    if (!audioContextRef.current || isPlayingAudioRef.current || audioQueueRef.current.length === 0) {
      return
    }

    const audioBuffer = audioQueueRef.current.shift()
    if (!audioBuffer) return

    isPlayingAudioRef.current = true
    console.log(`Playing audio chunk, ${audioQueueRef.current.length} remaining in queue`)

    const source = audioContextRef.current.createBufferSource()
    source.buffer = audioBuffer
    source.connect(audioContextRef.current.destination)
    
    source.onended = () => {
      isPlayingAudioRef.current = false
      // Play next chunk in queue
      playNextInQueue()
    }
    
    source.start(0)
  }

  return {
    chat,
    toggleRecording,
    isRecording,
    isPlaying,
    transcript,
  }
}
