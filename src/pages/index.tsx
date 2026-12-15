import { useVoice as useHumeVoice, VoiceProvider } from "@humeai/voice-react"
import { Loader2, Mic, MicOff, Phone } from "lucide-react"
import type { NextPage } from "next"
import Head from "next/head"
import { useTheme } from "next-themes"
import { useEffect, useRef, useState } from "react"
import { Toaster } from "sonner"
import MicFFT from "~/components/hume/MicFFT"
import { Button } from "~/components/ui/button"
import VoiceInterface from "~/components/voice/VoiceInterface"
import { useRealtimeConversation } from "~/hooks/useRealtimeConversation"
import useVoice from "~/hooks/useVoice"
import { api } from "~/utils/api"

// Hume EVI voice configurations - replace with your actual config IDs
const HUME_CONFIGS = {
  Stanley: "768d0950-66a1-401d-8b44-4fe3648e0d74",
  Quark: "f3358608-6b8f-4faf-9c14-4c0fb8ddce93",
  Iris: "7893ce24-35af-4fc1-86e7-c0205e25b622",
  "DJ-Byte": "1ad90b99-768e-449e-8fb4-6c27d658d84f",
} as const

// Derive the available Hume voices from the config keys
type HumeVoice = keyof typeof HUME_CONFIGS
const humeVoices = Object.keys(HUME_CONFIGS) as HumeVoice[]

// Basic interface for Hume config structure
interface HumeConfig {
  name?: string
  version?: number
  voice?: {
    name?: string
    provider?: string
  }
  language_model?: {
    model_resource?: string
    model_provider?: string
  }
  prompt?: {
    text?: string
  }
}

// Voice Control Button Component
interface VoiceControlButtonProps {
  model: "qwen-omni-turbo" | "qwen2.5-omni-7b" | "hume-evi"
  humeAuth?: { accessToken: string }
  configId?: string
  qwenControls: {
    toggleRecording: () => void
    isRecording: boolean
    isPlaying: boolean
    sendMessageToModel: (message: string) => void
    conversationId?: string
  }
  conversation?: { messages: unknown[] }
  isWaitingForResponse?: boolean
}

// Unified Hume Interface with external controls
function HumeUnifiedInterface({
  accessToken,
  configId,
}: {
  accessToken: string
  configId: string
}) {
  return (
    <div className="w-full max-w-4xl space-y-6">
      <VoiceProvider
        onError={(error) => {
          // Handle errors
          console.error("Hume Voice Error:", error)
        }}
      >
        {/* External Controls */}
        <div className="flex justify-center">
          <HumeControlsButton accessToken={accessToken} configId={configId} />
        </div>

        {/* Messages Interface */}
        <div className="relative h-[600px] w-full overflow-hidden rounded-lg border border-border-primary bg-bg-secondary">
          <VoiceInterface
            provider="hume"
            accessToken={accessToken}
            configId={configId}
            showControls={false}
            useExternalProvider={true}
          />
        </div>
      </VoiceProvider>
    </div>
  )
}

function HumeControlsButton({
  accessToken,
  configId,
}: {
  accessToken: string
  configId: string
}) {
  const { disconnect, status, connect, isMuted, unmute, mute, micFft } =
    useHumeVoice()
  const [isDisconnecting, setIsDisconnecting] = useState(false)

  const isConnected = status.value === "connected" && !isDisconnecting
  const isConnecting = status.value === "connecting"
  const _isRecording = !isMuted && isConnected

  const handleConnect = () => {
    setIsDisconnecting(false)
    connect({
      auth: { type: "accessToken", value: accessToken },
      configId,
    })
  }

  const handleDisconnect = async () => {
    setIsDisconnecting(true)
    try {
      await disconnect()
    } catch (error) {
      console.error("Disconnect error:", error)
    }
  }

  // Reset disconnecting state when status changes to disconnected
  useEffect(() => {
    if (status.value === "disconnected") {
      setIsDisconnecting(false)
    }
  }, [status.value])

  const toggleMute = () => {
    if (isMuted) {
      unmute()
    } else {
      mute()
    }
  }

  if (isConnected) {
    return (
      <div className="flex items-center gap-4 rounded-full border border-border-primary/50 bg-bg-surface p-4">
        <Button
          className="rounded-full"
          onClick={toggleMute}
          variant={isMuted ? "outline" : "default"}
          size="sm"
        >
          {isMuted ? <MicOff className="size-4" /> : <Mic className="size-4" />}
        </Button>

        <div className="relative grid h-8 w-48 shrink grow-0">
          <MicFFT fft={micFft || []} className="fill-current" />
        </div>

        <Button
          className="flex items-center gap-1 rounded-full"
          onClick={handleDisconnect}
          variant="destructive"
          size="sm"
          disabled={isDisconnecting}
        >
          <Phone className="size-4 fill-current opacity-50" strokeWidth={0} />
          <span>{isDisconnecting ? "Disconnecting..." : "End Call"}</span>
        </Button>
      </div>
    )
  }

  return (
    <Button
      className="flex items-center gap-1.5 rounded-full border border-border-primary"
      onClick={handleConnect}
      disabled={isConnecting}
      variant="outline"
    >
      <Phone className="size-4 fill-current opacity-50" strokeWidth={0} />
      <span>{isConnecting ? "Connecting..." : "Start Call"}</span>
    </Button>
  )
}

function VoiceControlButton({
  model,
  humeAuth,
  configId,
  qwenControls,
  isWaitingForResponse = false,
}: VoiceControlButtonProps) {
  // For Hume EVI, we'll create a wrapper that provides the VoiceProvider context
  if (model === "hume-evi") {
    return (
      <HumeControlsButton
        accessToken={humeAuth?.accessToken || ""}
        configId={configId || ""}
      />
    )
  }

  // For Qwen models
  return (
    <Button
      className="flex items-center gap-1.5 rounded-full border border-border-primary"
      onClick={qwenControls.toggleRecording}
      disabled={qwenControls.isPlaying || isWaitingForResponse}
      variant={qwenControls.isRecording ? "destructive" : "outline"}
    >
      {qwenControls.isRecording ? (
        <Mic className="size-4 fill-current" strokeWidth={0} />
      ) : (
        <Phone className="size-4 fill-current opacity-50" strokeWidth={0} />
      )}
      <span>
        {qwenControls.isRecording
          ? "Finish Recording"
          : isWaitingForResponse
            ? "Processing..."
            : qwenControls.isPlaying
              ? "Playing"
              : "Record a Message"}
      </span>
    </Button>
  )
}

const QwenVoicePage: NextPage = () => {
  const { theme, setTheme } = useTheme()
  const [model, setModel] = useState<
    "qwen-omni-turbo" | "qwen2.5-omni-7b" | "hume-evi"
  >("qwen2.5-omni-7b")
  const [voice, setVoice] = useState<"Cherry" | "Ethan" | "Serena" | "Chelsie">(
    "Chelsie",
  )
  const [humeVoice, setHumeVoice] = useState<HumeVoice>(
    humeVoices[0] ?? "Stanley",
  )
  const [systemPrompt, setSystemPrompt] = useState(
    "You are a pastry chef. you love cookies. you hate pizza",
  )

  // Chat parameters for Qwen models
  const chatParameters = {
    temperature: 0.7,
    top_p: 1.0,
    presence_penalty: 0.0,
    frequency_penalty: 0.0,
  }

  // State to track if we're waiting for response after recording
  const [isWaitingForResponse, setIsWaitingForResponse] = useState(false)
  const [lastMessageCount, setLastMessageCount] = useState(0)
  const prevRecordingRef = useRef(false)

  // First get the conversationId from useVoice
  const [realtimeCallbacks, setRealtimeCallbacks] = useState<{
    onUserMessageTranscribed?: (message: string, isAudio: boolean) => void
    onAssistantChunkReceived?: (chunk: string) => void
    onConversationComplete?: () => void
  }>({})

  const {
    toggleRecording,
    isRecording,
    isPlaying,
    sendMessageToModel,
    conversationId,
  } = useVoice(
    chatParameters,
    model === "hume-evi" ? "qwen-omni-turbo" : model,
    voice,
    realtimeCallbacks,
    systemPrompt,
  )

  // Use tRPC query for server conversation
  const { data: serverConversation, refetch: refetchConversation } =
    api.conversation.getOrCreate.useQuery(
      { conversationId },
      {
        enabled: !!conversationId,
      },
    )

  // Hume access token query
  const { data: humeAuth } = api.hume.getAccessToken.useQuery(undefined, {
    enabled: model === "hume-evi",
  })

  // Pre-fetch all Hume configs (don't block anything)
  const stanleyConfig = api.hume.getConfigById.useQuery(
    { configId: HUME_CONFIGS.Stanley },
    { enabled: !!HUME_CONFIGS.Stanley },
  )
  const quarkConfig = api.hume.getConfigById.useQuery(
    { configId: HUME_CONFIGS.Quark },
    { enabled: !!HUME_CONFIGS.Quark },
  )
  const irisConfig = api.hume.getConfigById.useQuery(
    { configId: HUME_CONFIGS.Iris },
    { enabled: !!HUME_CONFIGS.Iris },
  )
  const djByteConfig = api.hume.getConfigById.useQuery(
    { configId: HUME_CONFIGS["DJ-Byte"] },
    { enabled: !!HUME_CONFIGS["DJ-Byte"] },
  )

  // Get the currently selected config
  const humeConfigMap = {
    Stanley: stanleyConfig.data,
    Quark: quarkConfig.data,
    Iris: irisConfig.data,
    "DJ-Byte": djByteConfig.data,
  } as const

  const currentHumeConfig = humeConfigMap[humeVoice] || null

  // Real-time conversation management
  const {
    displayConversation: conversation,
    onUserMessageTranscribed,
    onAssistantChunkReceived,
    onConversationComplete,
  } = useRealtimeConversation({
    serverConversation,
    refetchServerConversation: refetchConversation,
  })

  // Track waiting state based on recording and message changes
  useEffect(() => {
    const wasRecording = prevRecordingRef.current
    const isCurrentlyRecording = isRecording
    const currentMessageCount = conversation?.messages?.length || 0

    // If we just stopped recording and we're not playing, we're waiting for response
    if (!isCurrentlyRecording && !isPlaying && wasRecording) {
      setIsWaitingForResponse(true)
    }

    // If we start playing or the message count increases, we're no longer waiting
    if (isPlaying || currentMessageCount > lastMessageCount) {
      setIsWaitingForResponse(false)
      setLastMessageCount(currentMessageCount)
    }

    // Update the previous recording state
    prevRecordingRef.current = isCurrentlyRecording
  }, [isRecording, isPlaying, conversation?.messages?.length, lastMessageCount])

  // Update callbacks when they're available
  useEffect(() => {
    setRealtimeCallbacks({
      onUserMessageTranscribed,
      onAssistantChunkReceived,
      onConversationComplete,
    })
  }, [
    onUserMessageTranscribed,
    onAssistantChunkReceived,
    onConversationComplete,
  ])

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark")
  }

  return (
    <>
      <Head>
        <title>Personality Explorer</title>
        <meta
          name="description"
          content="Speech-to-speech chat with Qwen and Hume"
        />
        <meta property="og:title" content="Personality Explorer" />
        <meta property="og:description" content="Speech-to-speech chat with Qwen and Hume" />
        <meta property="og:type" content="website" />
        <meta property="og:image" content="https://speech-to-speech.brennerspear.com/og.png" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Personality Explorer" />
        <meta name="twitter:description" content="Speech-to-speech chat with Qwen and Hume" />
        <meta name="twitter:image" content="https://speech-to-speech.brennerspear.com/og.png" />
        <link rel="icon" href="/favicon.ico" />
      </Head>
      <main className="relative flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-bg-secondary to-bg-primary">
        {/* Theme Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          className="absolute top-4 right-4 rounded-lg bg-bg-surface p-2 transition-colors hover:bg-bg-overlay"
          aria-label="Toggle theme"
        >
          {theme === "dark" ? (
            <svg
              className="h-6 w-6 text-text-primary"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
              />
            </svg>
          ) : (
            <svg
              className="h-6 w-6 text-text-primary"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
              />
            </svg>
          )}
        </button>

        <div className="container flex flex-col items-center justify-center gap-12 px-4 py-16">
          <div className="flex flex-col items-center gap-4">
            <h1 className="font-extrabold text-5xl text-text-primary tracking-tight sm:text-[5rem]">
              Speech to Speech
            </h1>
            <p className="text-text-secondary text-xl">
              Chat with Qwen and Hume
            </p>
          </div>

          {/* Model and Voice Selection */}
          <div className="flex w-full max-w-md gap-4">
            <div className="flex-1">
              <label
                htmlFor="model-select"
                className="mb-1 block font-medium text-sm text-text-secondary"
              >
                Model
              </label>
              <select
                id="model-select"
                value={model}
                onChange={(e) => {
                  const newModel = e.target.value as typeof model
                  setModel(newModel)
                  // Reset voice if switching to 7b model and current voice is not supported
                  if (
                    newModel === "qwen2.5-omni-7b" &&
                    (voice === "Cherry" || voice === "Serena")
                  ) {
                    setVoice("Chelsie")
                  }
                }}
                className="w-full rounded-md border border-border-primary bg-bg-surface px-3 py-2 text-sm text-text-primary"
              >
                <option value="qwen-omni-turbo">Qwen Omni Turbo</option>
                <option value="qwen2.5-omni-7b">Qwen 2.5 Omni 7B</option>
                <option value="hume-evi">Hume EVI 3</option>
              </select>
            </div>

            <div className="flex-1">
              <label
                htmlFor="voice-select"
                className="mb-1 block font-medium text-sm text-text-secondary"
              >
                {model === "hume-evi" ? "Personality" : "Voice"}
              </label>
              {model === "hume-evi" ? (
                <select
                  id="hume-voice-select"
                  value={humeVoice}
                  onChange={(e) =>
                    setHumeVoice(e.target.value as typeof humeVoice)
                  }
                  className="w-full rounded-md border border-border-primary bg-bg-surface px-3 py-2 text-sm text-text-primary"
                >
                  {humeVoices.map((voice) => (
                    <option key={voice} value={voice}>
                      {voice}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  id="voice-select"
                  value={voice}
                  onChange={(e) => setVoice(e.target.value as typeof voice)}
                  className="w-full rounded-md border border-border-primary bg-bg-surface px-3 py-2 text-sm text-text-primary"
                >
                  {model === "qwen2.5-omni-7b" ? (
                    <>
                      <option value="Chelsie">Chelsie</option>
                      <option value="Ethan">Ethan</option>
                    </>
                  ) : (
                    <>
                      <option value="Cherry">Cherry</option>
                      <option value="Ethan">Ethan</option>
                      <option value="Serena">Serena</option>
                      <option value="Chelsie">Chelsie</option>
                    </>
                  )}
                </select>
              )}
            </div>
          </div>

          {/* System Prompt for Qwen Models */}
          {model !== "hume-evi" && (
            <div className="w-full max-w-2xl">
              <label
                htmlFor="system-prompt"
                className="mb-1 block font-medium text-sm text-text-secondary"
              >
                System Prompt (editable)
              </label>
              <textarea
                id="system-prompt"
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                className="min-h-[80px] w-full resize-y rounded-md border border-border-primary bg-bg-surface px-3 py-2 text-sm text-text-primary"
                placeholder="Enter system prompt for the AI assistant..."
                rows={3}
              />
            </div>
          )}

          {/* Hume Config Information */}
          {model === "hume-evi" && currentHumeConfig && (
            <div className="w-full max-w-2xl space-y-4 rounded-lg border border-border-primary bg-bg-surface p-4">
              <div className="space-y-3">
                {/* Voice and Language Model in two columns */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="mb-1 block font-medium text-sm text-text-secondary">
                      Voice
                    </div>
                    <p className="text-text-primary">
                      {(currentHumeConfig as HumeConfig)?.voice?.name ||
                        humeVoice}
                    </p>
                  </div>

                  <div>
                    <div className="mb-1 block font-medium text-sm text-text-secondary">
                      Language Model
                    </div>
                    <p className="text-text-primary">
                      {(currentHumeConfig as HumeConfig)?.language_model
                        ?.model_resource &&
                        `${(currentHumeConfig as HumeConfig)?.language_model?.model_resource}`}{" "}
                      (
                      {(
                        (currentHumeConfig as HumeConfig)?.language_model
                          ?.model_provider || "Default"
                      ).toLowerCase()}
                      )
                    </p>
                  </div>
                </div>

                {/* System Prompt full width */}
                <div>
                  <div className="mb-1 block font-medium text-sm text-text-secondary">
                    System Prompt
                  </div>
                  <div className="max-h-32 overflow-y-auto rounded-md bg-bg-primary p-3">
                    <p className="whitespace-pre-wrap text-sm text-text-primary leading-relaxed">
                      {(currentHumeConfig as HumeConfig)?.prompt?.text ||
                        "No system prompt configured"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* For Hume EVI, we need a unified component with shared VoiceProvider */}
          {model === "hume-evi" ? (
            humeAuth?.accessToken ? (
              <HumeUnifiedInterface
                accessToken={humeAuth.accessToken}
                configId={HUME_CONFIGS[humeVoice]}
              />
            ) : (
              <div className="w-full max-w-4xl space-y-6">
                {/* Loading placeholder that matches the actual interface size */}
                <div className="flex justify-center">
                  <Button
                    className="flex items-center gap-1.5 rounded-full border border-border-primary"
                    disabled
                    variant="outline"
                  >
                    <Loader2 className="size-4 animate-spin" />
                    <span>Loading...</span>
                  </Button>
                </div>

                <div className="relative h-[600px] w-full overflow-hidden rounded-lg border border-border-primary bg-bg-secondary">
                  <div className="flex h-full items-center justify-center">
                    <p className="text-text-secondary">
                      Loading Hume access token...
                    </p>
                  </div>
                </div>
              </div>
            )
          ) : (
            <>
              {/* Voice Controls for Qwen */}
              <div className="flex w-full max-w-4xl justify-center">
                <VoiceControlButton
                  model={model}
                  humeAuth={humeAuth}
                  configId={HUME_CONFIGS[humeVoice]}
                  qwenControls={{
                    toggleRecording,
                    isRecording,
                    isPlaying,
                    sendMessageToModel,
                    conversationId,
                  }}
                  conversation={conversation || undefined}
                  isWaitingForResponse={isWaitingForResponse}
                />
              </div>

              {/* Qwen Voice Interface */}
              <div className="relative h-[600px] w-full max-w-4xl overflow-hidden rounded-lg border border-border-primary bg-bg-secondary">
                <VoiceInterface
                  provider="qwen"
                  qwenControls={{
                    toggleRecording,
                    isRecording,
                    isPlaying,
                    sendMessageToModel,
                    conversationId,
                  }}
                  qwenMessages={conversation?.messages || []}
                  showControls={false}
                />
              </div>
            </>
          )}
        </div>
      </main>
      <Toaster />
    </>
  )
}

export default QwenVoicePage
