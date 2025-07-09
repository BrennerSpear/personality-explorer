import {
  type LiveTranscriptionEvent,
  LiveTranscriptionEvents,
  SOCKET_STATES,
} from "@deepgram/sdk"
import * as HoverCard from "@radix-ui/react-hover-card"
import Head from "next/head"
import Link from "next/link"
import { useRouter } from "next/router"
import React, { useEffect, useState } from "react"
import {
  DeepgramContextProvider,
  useDeepgram,
} from "~/context/DeepgramContextProvider"
import {
  MicrophoneContextProvider,
  MicrophoneState,
  useMicrophone,
} from "~/context/MicrophoneContextProvider"
import { api } from "~/utils/api"

interface Message {
  role: "user" | "assistant" | "system"
  content: string
}

function TemplatePageInner() {
  const router = useRouter()
  const { name } = router.query
  const [selectedVersion, _setSelectedVersion] = useState<number | undefined>()
  const [selectedLabel, _setSelectedLabel] = useState<string | undefined>()
  const [messages, setMessages] = useState<Message[]>([])
  const [inputMessage, setInputMessage] = useState("")
  const [selectedModel, setSelectedModel] = useState<string | undefined>()
  const [inputVariables, _setInputVariables] = useState<Record<string, string>>(
    {},
  )
  const [showPromptLayerInfo, setShowPromptLayerInfo] = useState(false)
  const [interimTranscript, setInterimTranscript] = useState("")
  const [isRecording, setIsRecording] = useState(false)
  const [transcriptionError, setTranscriptionError] = useState<string | null>(
    null,
  )
  const [ttsEnabled, setTtsEnabled] = useState(false)
  const [isPlayingAudio, setIsPlayingAudio] = useState(false)
  const audioRef = React.useRef<HTMLAudioElement>(null)

  const {
    connection,
    connectToDeepgram,
    disconnectFromDeepgram,
    connectionState,
  } = useDeepgram()
  const {
    microphone,
    setupMicrophone,
    startMicrophone,
    stopMicrophone,
    microphoneState,
  } = useMicrophone()

  const templateQuery = api.promptLayer.getTemplate.useQuery(
    {
      name: name as string,
      version: selectedVersion,
      label: selectedLabel,
    },
    {
      enabled: !!name && typeof name === "string",
    },
  )

  const _modelsQuery = api.chat.getAvailableModels.useQuery()
  const sendMessageMutation = api.chat.sendMessage.useMutation()
  const sendMessageWithAudioMutation =
    api.chat.streamMessageWithAudio.useMutation()

  // Set default model from template data
  React.useEffect(() => {
    if (templateQuery.data?.llm_kwargs?.model && !selectedModel) {
      setSelectedModel(templateQuery.data.llm_kwargs.model as string)
    }
  }, [templateQuery.data, selectedModel])

  // Set up microphone on mount
  useEffect(() => {
    if (microphoneState === MicrophoneState.NotSetup) {
      setupMicrophone()
    }
  }, [microphoneState])

  // Connect to Deepgram when microphone is ready
  useEffect(() => {
    if (
      microphoneState === MicrophoneState.Ready &&
      connectionState === SOCKET_STATES.closed
    ) {
      connectToDeepgram({
        model: "nova-3",
        language: "en-US",
        punctuate: true,
        interim_results: true,
        smart_format: true,
        utterance_end_ms: 3000,
      })
    }
  }, [microphoneState, connectionState])

  // Define stopRecording callback
  const stopRecording = React.useCallback(() => {
    stopMicrophone()
    setIsRecording(false)
  }, [stopMicrophone])

  // Handle transcript events
  useEffect(() => {
    if (connection) {
      const handleTranscript = (data: LiveTranscriptionEvent) => {
        const transcript = data.channel?.alternatives?.[0]?.transcript

        if (transcript) {
          if (data.is_final) {
            setInputMessage((prev) => {
              const newMessage = prev + (prev ? " " : "") + transcript
              setInterimTranscript("")
              return newMessage
            })
          } else {
            setInterimTranscript(transcript)
          }
        }
      }

      const handleError = (error: LiveTranscriptionEvent) => {
        console.error("Deepgram error:", error)
        setTranscriptionError("Connection error occurred")
        stopRecording()
      }

      connection.on(LiveTranscriptionEvents.Transcript, handleTranscript)
      connection.on(LiveTranscriptionEvents.Error, handleError)

      return () => {
        connection.off(LiveTranscriptionEvents.Transcript, handleTranscript)
        connection.off(LiveTranscriptionEvents.Error, handleError)
      }
    }
  }, [connection])

  // Handle microphone data
  useEffect(() => {
    if (microphone && connection && connectionState === SOCKET_STATES.open) {
      const handleData = (event: BlobEvent) => {
        if (event.data.size > 0 && connection.getReadyState() === 1) {
          connection.send(event.data)
        }
      }

      microphone.ondataavailable = handleData
    }
  }, [microphone, connection, connectionState])

  const startRecording = () => {
    try {
      setTranscriptionError(null)

      if (
        microphoneState === "ready" &&
        connectionState === SOCKET_STATES.open
      ) {
        startMicrophone()
        setIsRecording(true)
      } else {
        setTranscriptionError("Microphone or connection not ready")
      }
    } catch (err) {
      console.error("Error starting recording:", err)
      setTranscriptionError("Failed to start recording")
    }
  }

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopRecording()
      disconnectFromDeepgram()
    }
  }, [])

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || !templateQuery.data) return

    const newMessage: Message = {
      role: "user",
      content: inputMessage,
    }

    setMessages((prev) => [...prev, newMessage])
    setInputMessage("")
    setInterimTranscript("")

    try {
      // Get system messages from template
      const systemMessages = Array.isArray(
        templateQuery.data?.llm_kwargs?.messages,
      )
        ? templateQuery.data.llm_kwargs.messages.filter(
            (msg: { role: string }) => msg.role === "system",
          )
        : []

      if (ttsEnabled) {
        // Use the audio-enabled endpoint
        const result = await sendMessageWithAudioMutation.mutateAsync({
          messages: [...messages, newMessage],
          model: selectedModel || "anthropic/claude-3-haiku",
          systemMessages,
          inputVariables,
          ttsEnabled: true,
          voiceId: "yM93hbw8Qtvdma2wCnJG", // Ivanna voice
        })

        const assistantMessage: Message = {
          role: "assistant",
          content: result.content,
        }

        setMessages((prev) => [...prev, assistantMessage])

        // Play audio if available
        if (result.audio && audioRef.current) {
          const audioBlob = new Blob(
            [Uint8Array.from(atob(result.audio), (c) => c.charCodeAt(0))],
            { type: "audio/mp3" },
          )
          const audioUrl = URL.createObjectURL(audioBlob)
          audioRef.current.src = audioUrl
          setIsPlayingAudio(true)
          audioRef.current.play().catch((err) => {
            console.error("Error playing audio:", err)
            setIsPlayingAudio(false)
          })
        }
      } else {
        // Use the regular endpoint
        const result = await sendMessageMutation.mutateAsync({
          messages: [...messages, newMessage],
          model: selectedModel || "anthropic/claude-3-haiku",
          systemMessages,
          inputVariables,
        })

        const assistantMessage: Message = {
          role: "assistant",
          content: result.content,
        }

        setMessages((prev) => [...prev, assistantMessage])
      }
    } catch (error) {
      console.error("Error sending message:", error)
      const errorMessage: Message = {
        role: "assistant",
        content: "Sorry, I encountered an error processing your message.",
      }
      setMessages((prev) => [...prev, errorMessage])
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  if (!name || typeof name !== "string") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-[#2e026d] to-[#15162c] text-white">
        <p>Loading...</p>
      </div>
    )
  }

  return (
    <>
      <Head>
        <title>{name} - PromptLayer Template</title>
        <meta name="description" content={`Details for ${name} template`} />
        <link rel="icon" href="/favicon.ico" />
      </Head>
      <main className="min-h-screen bg-gradient-to-b from-[#2e026d] to-[#15162c] text-white">
        <div className="container mx-auto px-4 py-8">
          <div className="mb-6">
            <Link
              href="/"
              className="text-purple-400 transition-colors hover:text-purple-300"
            >
              ← Back to Dashboard
            </Link>
          </div>

          <div className="mb-8">
            <h1 className="mb-2 font-bold text-4xl">{name}</h1>
            <div className="mb-4 space-y-1">
              <p className="text-purple-300 text-xl">
                {
                  // biome-ignore lint/suspicious/noExplicitAny: <promptlayer typing is wrong>
                  (templateQuery.data?.metadata?.model as any)
                    ?.model_config_display_name ||
                    templateQuery.data?.llm_kwargs?.model ||
                    "Loading..."
                }
              </p>
              <div className="flex items-center gap-2">
                <HoverCard.Root>
                  <HoverCard.Trigger asChild>
                    <span className="cursor-help text-gray-300 underline decoration-dotted">
                      Character
                    </span>
                  </HoverCard.Trigger>
                  <HoverCard.Portal>
                    <HoverCard.Content
                      className="max-h-[500px] w-[450px] overflow-y-auto rounded-lg bg-gray-900 p-5 shadow-lg"
                      sideOffset={5}
                    >
                      <div className="space-y-4">
                        <h3 className="font-semibold text-lg text-white">
                          System Prompts
                        </h3>
                        {/* biome-ignore lint/suspicious/noExplicitAny: idk */}
                        {(templateQuery.data?.llm_kwargs?.messages as any)
                          // biome-ignore lint/suspicious/noExplicitAny: idk
                          ?.filter((msg: any) => msg.role === "system")
                          // biome-ignore lint/suspicious/noExplicitAny: idk
                          ?.map((msg: any, index: number) => (
                            <div
                              key={index}
                              className="rounded-md bg-gray-800 p-3"
                            >
                              <p className="whitespace-pre-wrap text-gray-200 text-sm">
                                {msg.content}
                              </p>
                            </div>
                          )) || (
                          <p className="text-gray-400">
                            No system prompts defined
                          </p>
                        )}
                      </div>
                      <HoverCard.Arrow className="fill-gray-900" />
                    </HoverCard.Content>
                  </HoverCard.Portal>
                </HoverCard.Root>
                <span className="text-gray-400">•</span>
                <span className="text-gray-300">
                  Version {templateQuery.data?.version || "1"}
                </span>
              </div>
            </div>
          </div>

          {templateQuery.isLoading ? (
            <div className="rounded-lg bg-white/10 p-6 backdrop-blur">
              <p>Loading template details...</p>
            </div>
          ) : templateQuery.error ? (
            <div className="rounded-lg bg-red-900/20 p-6 backdrop-blur">
              <p className="text-red-400">
                Error loading template: {templateQuery.error.message}
              </p>
            </div>
          ) : templateQuery.data ? (
            <div className="grid gap-6">
              <div className="rounded-lg bg-white/10 p-6 backdrop-blur">
                <h2 className="mb-4 font-semibold text-2xl">Conversation</h2>

                <div className="space-y-4">
                  <div
                    className="flex flex-col rounded bg-black/50 p-4"
                    style={{ height: "600px" }}
                  >
                    <div className="mb-4 flex-1 overflow-y-auto">
                      {messages.length > 0 && (
                        <div className="space-y-3">
                          {messages.map((message, index) => (
                            <div
                              key={index}
                              className={`flex ${
                                message.role === "user"
                                  ? "justify-end"
                                  : "justify-start"
                              }`}
                            >
                              <div
                                className={`max-w-xs rounded-lg p-3 ${
                                  message.role === "user"
                                    ? "bg-purple-600 text-white"
                                    : "bg-gray-700 text-gray-100"
                                }`}
                              >
                                <p className="text-sm">{message.content}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="space-y-2">
                      {transcriptionError && (
                        <div className="rounded bg-red-500/20 px-3 py-1 text-red-300 text-sm">
                          {transcriptionError}
                        </div>
                      )}
                      {interimTranscript && (
                        <div className="rounded bg-gray-700/50 px-3 py-1 text-gray-400 text-sm italic">
                          {interimTranscript}...
                        </div>
                      )}
                      {/* biome-ignore lint/a11y/useMediaCaption: TTS audio - text already displayed above */}
                      <audio
                        ref={audioRef}
                        onEnded={() => setIsPlayingAudio(false)}
                        className="hidden"
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            console.log(
                              "Microphone button clicked, isRecording:",
                              isRecording,
                            )
                            if (isRecording) {
                              stopRecording()
                            } else {
                              startRecording()
                            }
                          }}
                          type="button"
                          className={`rounded px-4 py-2 font-medium transition-colors ${
                            isRecording
                              ? "bg-red-600 hover:bg-red-700"
                              : "bg-gray-600 hover:bg-gray-700"
                          }`}
                          aria-label={
                            isRecording ? "Stop recording" : "Start recording"
                          }
                        >
                          {isRecording ? (
                            <>
                              <svg
                                className="h-5 w-5 animate-pulse"
                                fill="currentColor"
                                viewBox="0 0 20 20"
                              >
                                <rect x="6" y="6" width="8" height="8" rx="1" />
                              </svg>
                              <span className="ml-2 text-sm">Recording...</span>
                            </>
                          ) : (
                            <svg
                              className="h-5 w-5"
                              fill="currentColor"
                              viewBox="0 0 20 20"
                            >
                              <path
                                fillRule="evenodd"
                                d="M7 4a3 3 0 016 0v4a3 3 0 11-6 0V4zm4 10.93A7.001 7.001 0 0017 8a1 1 0 10-2 0A5 5 0 015 8a1 1 0 00-2 0 7.001 7.001 0 006 6.93V17H6a1 1 0 100 2h8a1 1 0 100-2h-3v-2.07z"
                                clipRule="evenodd"
                              />
                            </svg>
                          )}
                        </button>
                        <input
                          type="text"
                          value={inputMessage}
                          onChange={(e) => setInputMessage(e.target.value)}
                          onKeyPress={handleKeyPress}
                          placeholder="Type your message..."
                          disabled={sendMessageMutation.isPending}
                          className="flex-1 rounded bg-white/20 px-3 py-2 text-white placeholder-gray-400 disabled:opacity-50"
                        />
                        <button
                          onClick={handleSendMessage}
                          disabled={
                            !inputMessage.trim() ||
                            sendMessageMutation.isPending ||
                            sendMessageWithAudioMutation.isPending
                          }
                          type="button"
                          className="rounded bg-purple-600 px-4 py-2 font-medium transition-colors hover:bg-purple-700 disabled:opacity-50"
                        >
                          {sendMessageMutation.isPending ||
                          sendMessageWithAudioMutation.isPending
                            ? "..."
                            : "Send"}
                        </button>
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <label className="flex cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            checked={ttsEnabled}
                            onChange={(e) => setTtsEnabled(e.target.checked)}
                            className="h-4 w-4 rounded border-gray-600 bg-gray-700 text-purple-600 focus:ring-2 focus:ring-purple-500"
                          />
                          <span className="text-gray-300 text-sm">
                            Enable Text-to-Speech (Ivanna voice)
                          </span>
                        </label>
                        {isPlayingAudio && (
                          <span className="text-purple-400 text-sm">
                            🔊 Playing audio...
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-white/10 p-6 backdrop-blur">
                <button
                  type="button"
                  onClick={() => setShowPromptLayerInfo(!showPromptLayerInfo)}
                  className="mb-4 flex w-full items-center justify-between text-left"
                >
                  <h2 className="font-semibold text-2xl">PromptLayer Info</h2>
                  <span
                    className={`text-2xl transition-transform duration-200 ${showPromptLayerInfo ? "rotate-90" : ""}`}
                  >
                    {showPromptLayerInfo ? "▼" : "▶"}
                  </span>
                </button>
                {showPromptLayerInfo && (
                  <div className="rounded bg-black/50 p-4">
                    <pre className="overflow-x-auto whitespace-pre-wrap break-words text-xs">
                      {JSON.stringify(templateQuery.data, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-lg bg-white/10 p-6 backdrop-blur">
              <p className="text-gray-400">No template data available</p>
            </div>
          )}
        </div>
      </main>
    </>
  )
}

export default function TemplatePage() {
  return (
    <DeepgramContextProvider>
      <MicrophoneContextProvider>
        <TemplatePageInner />
      </MicrophoneContextProvider>
    </DeepgramContextProvider>
  )
}
