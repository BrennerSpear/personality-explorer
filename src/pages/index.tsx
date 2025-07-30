import type { NextPage } from "next"
import Head from "next/head"
import { useEffect, useState } from "react"
import { Toaster } from "sonner"
import VoiceInterface from "~/components/voice/VoiceInterface"
import { useRealtimeConversation } from "~/hooks/useRealtimeConversation"
import useVoice from "~/hooks/useVoice"
import { api } from "~/utils/api"

// Hume EVI voice configurations - replace with your actual config IDs
const HUME_CONFIGS = {
  Stanley: "768d0950-66a1-401d-8b44-4fe3648e0d74",
  Vince: "f2e54a6e-680a-4931-8553-68099581846b",
  // "voice-3": "HUME_CONFIG_3",
} as const

const QwenVoicePage: NextPage = () => {
  const [isDarkMode, setIsDarkMode] = useState(true)
  const [model, setModel] = useState<
    "qwen-omni-turbo" | "qwen2.5-omni-7b" | "hume-evi"
  >("qwen-omni-turbo")
  const [voice, setVoice] = useState<"Cherry" | "Ethan" | "Serena" | "Chelsie">(
    "Chelsie",
  )
  const [humeVoice, setHumeVoice] = useState<"Stanley" | "Vince">("Stanley")

  // Chat parameters for Qwen models
  const chatParameters = {
    temperature: 0.7,
    top_p: 1.0,
    presence_penalty: 0.0,
    frequency_penalty: 0.0,
  }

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

  useEffect(() => {
    // Check for saved theme preference or default to dark mode
    const savedTheme = localStorage.getItem("theme")
    const prefersDark = window.matchMedia(
      "(prefers-color-scheme: dark)",
    ).matches
    const shouldBeDark = savedTheme === "dark" || (!savedTheme && prefersDark)

    setIsDarkMode(shouldBeDark)
    document.documentElement.classList.toggle("dark", shouldBeDark)
    document.documentElement.classList.toggle("light", !shouldBeDark)
  }, [])

  const toggleDarkMode = () => {
    const newMode = !isDarkMode
    setIsDarkMode(newMode)
    localStorage.setItem("theme", newMode ? "dark" : "light")
    document.documentElement.classList.toggle("dark", newMode)
    document.documentElement.classList.toggle("light", !newMode)
  }

  return (
    <>
      <Head>
        <title>Voice Chat - Personality Explorer</title>
        <meta
          name="description"
          content="Multi-model voice chat with Qwen and Hume EVI"
        />
        <link rel="icon" href="/favicon.ico" />
      </Head>
      <main className="relative flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-bg-secondary to-bg-primary">
        {/* Dark Mode Toggle */}
        <button
          type="button"
          onClick={toggleDarkMode}
          className="absolute top-4 right-4 rounded-lg bg-bg-surface p-2 transition-colors hover:bg-bg-overlay"
          aria-label="Toggle dark mode"
        >
          {isDarkMode ? (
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
              Voice Chat
            </h1>
            <p className="text-text-secondary text-xl">
              Multi-model voice chat with Qwen and Hume EVI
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
                <option value="hume-evi">Hume EVI</option>
              </select>
            </div>

            <div className="flex-1">
              <label
                htmlFor="voice-select"
                className="mb-1 block font-medium text-sm text-text-secondary"
              >
                Voice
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
                  <option value="Stanley">Stanley</option>
                  <option value="Vince">Vince</option>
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

          {/* Unified Voice Interface */}
          <div className="relative h-[600px] w-full max-w-4xl overflow-hidden rounded-lg border border-border-primary bg-bg-secondary">
            {model === "hume-evi" ? (
              humeAuth?.accessToken ? (
                <VoiceInterface
                  provider="hume"
                  accessToken={humeAuth.accessToken}
                  configId={HUME_CONFIGS[humeVoice]}
                />
              ) : (
                <div className="flex h-full items-center justify-center">
                  <p className="text-text-secondary">
                    Loading Hume access token...
                  </p>
                </div>
              )
            ) : (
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
              />
            )}
          </div>
        </div>
      </main>
      <Toaster />
    </>
  )
}

export default QwenVoicePage
