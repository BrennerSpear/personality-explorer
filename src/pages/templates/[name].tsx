import { useChat } from "@ai-sdk/react"
import { processDataStream } from "@ai-sdk/ui-utils"
import * as HoverCard from "@radix-ui/react-hover-card"
import Head from "next/head"
import Link from "next/link"
import { useRouter } from "next/router"
import type React from "react"
import { useEffect, useRef, useState } from "react"
import { ThemeToggle } from "~/components/ThemeToggle"
import { DeepgramContextProvider } from "~/context/DeepgramContextProvider"
import { MicrophoneContextProvider } from "~/context/MicrophoneContextProvider"
import { useSpeechCapture } from "~/hooks/useSpeechCapture"
import { useTTSPlayback } from "~/hooks/useTTSPlayback"
import { api } from "~/utils/api"

function TemplatePageInner() {
  const router = useRouter()
  const { name } = router.query
  const [selectedVersion, _setSelectedVersion] = useState<number | undefined>()
  const [selectedLabel, _setSelectedLabel] = useState<string | undefined>()
  const [selectedModel, setSelectedModel] = useState<string | undefined>()
  const [inputVariables, _setInputVariables] = useState<Record<string, string>>(
    {},
  )
  const [showPromptLayerInfo, setShowPromptLayerInfo] = useState(false)
  const [ttsEnabled, setTtsEnabled] = useState(true)

  const audioRef = useRef<HTMLAudioElement>(null)

  // Use XState machines for complex state management
  const speechCapture = useSpeechCapture()
  const ttsPlayback = useTTSPlayback()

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

  // Get system messages from template for useChat
  const systemMessages = Array.isArray(templateQuery.data?.llm_kwargs?.messages)
    ? templateQuery.data.llm_kwargs.messages.filter(
        (msg: { role: string }) => msg.role === "system",
      )
    : []

  type FilePartWithMetadata = {
    sid: number
    chunkIndex: number
    isLastChunk: boolean
    data: string
    mimeType: string
  }

  const teeFetch: typeof fetch = async (input, init) => {
    const res = await fetch(input, init)
    const clone = res.clone()
    if (!res.body) {
      throw new Error("No response body")
    }
    processDataStream({
      stream: res.body,
      onFilePart: (f) => {
        const { sid, chunkIndex, isLastChunk, data } = f as FilePartWithMetadata
        console.log(
          `📦 [onFilePart] sid: ${sid}, chunkIndex: ${chunkIndex}, isLast: ${isLastChunk}`,
        )

        if (sid == null || chunkIndex == null || !data) return

        // Use TTS playback machine to handle audio chunks
        ttsPlayback.addChunk({ sid, chunkIndex, isLastChunk, data })
      },
    })
    return clone
  }

  // Use AI SDK's useChat hook for streaming - only when we have a model
  const {
    messages,
    input,
    handleInputChange,
    handleSubmit,
    isLoading,
    setInput,
  } = useChat({
    api: "/api/chat",
    fetch: teeFetch,
    body: {
      model: selectedModel,
      systemMessages,
      inputVariables,
    },
    // Only enable chat when we have a selected model
    initialMessages: [],
    onError: (error) => {
      console.error("Chat error:", error)
    },
    onFinish: () => {
      console.log("🏁 [useChat] Chat finished")
    },
  })

  // Handle audio playback from TTS machine
  useEffect(() => {
    if (!audioRef.current || !ttsPlayback.currentUrl) return

    audioRef.current.src = ttsPlayback.currentUrl
    audioRef.current.onloadedmetadata = () => {
      console.log(
        `📊 [audio] Duration: ${audioRef.current?.duration?.toFixed(2)}s`,
      )
    }

    audioRef.current.onerror = (e) => {
      console.error(`❌ [audio] Error:`, e)
      ttsPlayback.audioEnded()
    }

    audioRef.current.play().catch(console.error)
    console.log(`▶️ [audio] Started playing`)
  }, [ttsPlayback.currentUrl])

  // Set default model from template data
  useEffect(() => {
    if (templateQuery.data?.llm_kwargs?.model && !selectedModel) {
      setSelectedModel(templateQuery.data.llm_kwargs.model as string)
    }
  }, [templateQuery.data, selectedModel])

  // Update chat input when speech capture produces final transcript
  useEffect(() => {
    if (speechCapture.finalTranscript) {
      setInput((prev) => {
        const newMessage =
          prev + (prev ? " " : "") + speechCapture.finalTranscript
        // speechCapture.resetTranscript()
        return newMessage
      })
    }
  }, [speechCapture.finalTranscript, setInput])

  useEffect(() => {
    if (speechCapture.finalTranscript) {
      speechCapture.resetTranscript()
    }
  }, [speechCapture.finalTranscript, speechCapture])

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim()) return

    // Reset audio state for new chat
    console.log("🔄 [handleCustomSubmit] Resetting audio state")
    ttsPlayback.reset()
    speechCapture.resetTranscript()

    handleSubmit(e)
  }

  if (!name || typeof name !== "string") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-bg-secondary to-bg-primary text-text-primary">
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
      <main className="min-h-screen bg-gradient-to-b from-bg-secondary to-bg-primary text-text-primary">
        <div className="container mx-auto px-4 py-8">
          <div className="mb-6 flex items-center justify-between">
            <Link
              href="/"
              className="text-text-accent transition-colors hover:text-primary-300"
            >
              ← Back to Dashboard
            </Link>
            <ThemeToggle />
          </div>

          <div className="mb-8">
            <h1 className="mb-2 font-bold text-4xl">{name}</h1>
            <div className="mb-4 space-y-1">
              <p className="text-text-accent text-xl">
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
                    <span className="cursor-help text-text-secondary underline decoration-dotted">
                      Character
                    </span>
                  </HoverCard.Trigger>
                  <HoverCard.Portal>
                    <HoverCard.Content
                      className="max-h-[500px] w-[450px] overflow-y-auto rounded-lg bg-bg-accent p-5 shadow-lg"
                      sideOffset={5}
                    >
                      <div className="space-y-4">
                        <h3 className="font-semibold text-lg text-text-primary">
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
                              className="rounded-md bg-bg-surface p-3"
                            >
                              <p className="whitespace-pre-wrap text-sm text-text-secondary">
                                {msg.content}
                              </p>
                            </div>
                          )) || (
                          <p className="text-text-muted">
                            No system prompts defined
                          </p>
                        )}
                      </div>
                      <HoverCard.Arrow className="fill-bg-accent" />
                    </HoverCard.Content>
                  </HoverCard.Portal>
                </HoverCard.Root>
                <span className="text-text-muted">•</span>
                <span className="text-text-secondary">
                  Version {templateQuery.data?.version || "1"}
                </span>
              </div>
            </div>
          </div>

          {templateQuery.isLoading ? (
            <div className="rounded-lg bg-bg-surface p-6 backdrop-blur">
              <p>Loading template details...</p>
            </div>
          ) : templateQuery.error ? (
            <div className="rounded-lg bg-error/20 p-6 backdrop-blur">
              <p className="text-error">
                Error loading template: {templateQuery.error.message}
              </p>
            </div>
          ) : templateQuery.data ? (
            <div className="grid gap-6">
              <div className="rounded-lg bg-bg-surface p-6 backdrop-blur">
                <h2 className="mb-4 font-semibold text-2xl">Conversation</h2>

                <div className="space-y-4">
                  <div
                    className="flex flex-col rounded bg-bg-accent p-4"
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
                                    ? "bg-primary-600 text-white"
                                    : "bg-bg-surface text-text-secondary"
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
                      {speechCapture.error && (
                        <div className="rounded bg-error/20 px-3 py-1 text-error text-sm">
                          {speechCapture.error}
                        </div>
                      )}
                      {speechCapture.interimTranscript && (
                        <div className="rounded bg-bg-surface/50 px-3 py-1 text-sm text-text-muted italic">
                          {speechCapture.interimTranscript}...
                        </div>
                      )}
                      <form
                        onSubmit={handleCustomSubmit}
                        className="flex gap-2"
                      >
                        <button
                          onClick={(e) => {
                            e.preventDefault()
                            console.log(
                              "Microphone button clicked, isRecording:",
                              speechCapture.isRecording,
                            )
                            if (speechCapture.isRecording) {
                              speechCapture.stopRecording()
                            } else {
                              speechCapture.startRecording()
                            }
                          }}
                          type="button"
                          className={`rounded px-4 py-2 font-medium transition-colors ${
                            speechCapture.isRecording
                              ? "bg-red-600 hover:bg-red-700"
                              : "bg-bg-surface hover:bg-bg-overlay"
                          }`}
                          aria-label={
                            speechCapture.isRecording
                              ? "Stop recording"
                              : "Start recording"
                          }
                        >
                          {speechCapture.isRecording ? (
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
                          value={input}
                          onChange={handleInputChange}
                          placeholder={
                            selectedModel
                              ? "Type your message..."
                              : "Loading model..."
                          }
                          disabled={isLoading || !selectedModel}
                          className="flex-1 rounded bg-bg-surface px-3 py-2 text-text-primary placeholder-text-muted disabled:opacity-50"
                        />
                        <button
                          type="submit"
                          disabled={
                            !input.trim() || isLoading || !selectedModel
                          }
                          className="rounded bg-primary-600 px-4 py-2 font-medium transition-colors hover:bg-primary-700 disabled:opacity-50"
                        >
                          {isLoading
                            ? "..."
                            : selectedModel
                              ? "Send"
                              : "Loading..."}
                        </button>
                      </form>
                      <div className="mt-2 flex items-center gap-2">
                        <label className="flex cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            checked={ttsEnabled}
                            onChange={(e) => setTtsEnabled(e.target.checked)}
                            className="h-4 w-4 rounded border-border-primary bg-bg-surface text-primary-600 focus:ring-2 focus:ring-primary-500"
                          />
                          <span className="text-sm text-text-secondary">
                            Enable Text-to-Speech (Ivanna voice)
                          </span>
                        </label>
                        {ttsPlayback.isPlaying && (
                          <span className="text-sm text-text-accent">
                            🔊 Playing audio...
                          </span>
                        )}
                        {/* biome-ignore lint/a11y/useMediaCaption: TTS audio - text already displayed above */}
                        <audio
                          ref={audioRef}
                          onEnded={() => {
                            console.log("🏁 [audioRef] Audio playback ended")
                            ttsPlayback.audioEnded()
                          }}
                          className="hidden"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-bg-surface p-6 backdrop-blur">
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
                  <div className="rounded bg-bg-accent p-4">
                    <pre className="overflow-x-auto whitespace-pre-wrap break-words text-xs">
                      {JSON.stringify(templateQuery.data, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-lg bg-bg-surface p-6 backdrop-blur">
              <p className="text-text-muted">No template data available</p>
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
