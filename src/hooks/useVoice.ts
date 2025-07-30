import { createParser } from "eventsource-parser"
import { useEffect, useRef, useState } from "react"
import { convertWebMToWAV, decodeBase64Audio } from "~/utils/audioProcessing"
import { recordAudio, stopMediaStream } from "~/utils/recording"
import type { StreamingEvent, UserTranscribedEvent } from "~/utils/types"

interface ChatParameters {
  temperature: number
  top_p: number
  presence_penalty: number
  frequency_penalty: number
}

interface UseVoiceCallbacks {
  onUserMessageTranscribed?: (message: string, isAudio: boolean) => void
  onAssistantChunkReceived?: (chunk: string) => void
  onConversationComplete?: () => void
}

interface UseVoiceReturn {
  toggleRecording: () => void
  sendMessageToModel: (message: string) => Promise<void>
  isRecording: boolean
  isPlaying: boolean
  conversationId: string
}

export default function useVoice(
  chatParameters?: ChatParameters,
  model?: "qwen-omni-turbo" | "qwen2.5-omni-7b",
  voice?: "Cherry" | "Ethan" | "Serena" | "Chelsie",
  callbacks?: UseVoiceCallbacks,
  systemPrompt?: string,
): UseVoiceReturn {
  const audioContextRef = useRef<AudioContext | undefined>(undefined)
  const recorderRef = useRef<MediaRecorder | undefined>(undefined)
  const queueRef = useRef<AudioBuffer[]>([])
  const isPlayingRef = useRef(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [conversationId] = useState(
    () => `conv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
  )

  useEffect(() => {
    if (typeof window !== "undefined") {
      const AudioContextClass =
        window.AudioContext ||
        (window as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext
      audioContextRef.current = new AudioContextClass()
    }
    return () => {
      if (audioContextRef.current) {
        void audioContextRef.current.close()
      }
    }
  }, [])

  const playQueue = async () => {
    if (!audioContextRef.current || queueRef.current.length === 0) return

    isPlayingRef.current = true
    setIsPlaying(true)
    const buffer = queueRef.current.shift()
    if (!buffer) {
      isPlayingRef.current = false
      setIsPlaying(false)
      return
    }

    const source = audioContextRef.current.createBufferSource()
    source.buffer = buffer
    source.connect(audioContextRef.current.destination)
    source.onended = () => {
      if (queueRef.current.length > 0) {
        void playQueue()
      } else {
        isPlayingRef.current = false
        setIsPlaying(false)
      }
    }
    source.start()
  }

  const handleResponse = async (response: Response) => {
    if (!response.body) return

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    const parser = createParser({
      onEvent: (event) => {
        if (!event.data) return
        try {
          const data = JSON.parse(event.data) as StreamingEvent

          // Check for user message transcription (custom event type)
          if ("type" in data && data.type === "user_transcribed") {
            const userEvent = data as UserTranscribedEvent
            if (userEvent.message && callbacks?.onUserMessageTranscribed) {
              callbacks.onUserMessageTranscribed(
                userEvent.message,
                userEvent.isAudio,
              )
            }
            return
          }

          // Handle chat completion chunks
          if ("choices" in data) {
            const audio = data.choices?.[0]?.delta?.audio
            if (!audio) return

            if (audio.transcript) {
              // Call chunk callback for real-time conversation display
              if (callbacks?.onAssistantChunkReceived) {
                callbacks.onAssistantChunkReceived(audio.transcript)
              }
            }
            if (audio.data && audioContextRef.current) {
              decodeBase64Audio(audio.data, audioContextRef.current)
                .then((buffer) => {
                  queueRef.current.push(buffer)
                  if (!isPlayingRef.current) {
                    void playQueue()
                  }
                })
                .catch(() => {})
            }
          }
        } catch (_error) {}
      },
    })

    queueRef.current = []

    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      parser.feed(decoder.decode(value))
    }

    // Call the callback after receiving the full response
    if (callbacks?.onConversationComplete) {
      callbacks.onConversationComplete()
    }
  }

  const startRecording = async () => {
    try {
      setIsRecording(true)
      const { recorder, stream } = await recordAudio()
      recorderRef.current = recorder
      const chunks: BlobPart[] = []

      recorder.ondataavailable = (e) => chunks.push(e.data)
      recorder.onstop = async () => {
        setIsRecording(false)
        stopMediaStream(stream)
        const wavBlob = await convertWebMToWAV(
          new Blob(chunks, { type: recorder.mimeType }),
        )
        const formData = new FormData()
        formData.append("audio", wavBlob, "recording.wav")
        formData.append("conversationId", conversationId)
        if (systemPrompt) {
          formData.append("systemPrompt", systemPrompt)
        }
        if (chatParameters) {
          formData.append(
            "chatParameters",
            JSON.stringify({
              ...chatParameters,
              model,
              voice,
            }),
          )
        }
        const response = await fetch("/api/voice", {
          method: "POST",
          body: formData,
        })
        await handleResponse(response)
      }
      recorder.start()
    } catch (_error) {
      setIsRecording(false)
    }
  }

  const toggleRecording = () => {
    if (isPlayingRef.current) return
    if (isRecording) {
      recorderRef.current?.stop()
    } else {
      void startRecording()
    }
  }

  const sendMessageToModel = async (message: string) => {
    const formData = new FormData()
    formData.append("message", message)
    formData.append("conversationId", conversationId)
    if (systemPrompt) {
      formData.append("systemPrompt", systemPrompt)
    }
    if (chatParameters) {
      formData.append(
        "chatParameters",
        JSON.stringify({
          ...chatParameters,
          model,
          voice,
        }),
      )
    }
    const response = await fetch("/api/voice", {
      method: "POST",
      body: formData,
    })
    await handleResponse(response)
  }

  return {
    toggleRecording,
    sendMessageToModel,
    isRecording,
    isPlaying,
    conversationId,
  }
}
