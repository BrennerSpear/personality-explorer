import type { NextPage } from "next"
import Head from "next/head"
import Link from "next/link"
import { useState } from "react"
import useVoice from "~/hooks/useVoice"
import { api } from "~/utils/api"

const QwenVoicePage: NextPage = () => {
  const { chat, isRecording, isPlaying } = useVoice()
  const [selectedTemplate, setSelectedTemplate] = useState<string>("")

  // Fetch templates from PromptLayer
  const { data: templates, isLoading } =
    api.promptLayer.getAllTemplates.useQuery()

  const handleVoiceChat = () => {
    if (isRecording || isPlaying) return
    void chat(selectedTemplate || undefined)
  }

  const getButtonText = () => {
    if (isRecording) return "Recording..."
    if (isPlaying) return "Playing Response..."
    return "Hold to Talk"
  }

  const getButtonClass = () => {
    const baseClass =
      "rounded-xl px-6 py-3 text-white font-medium transition-colors duration-200"

    if (isRecording) {
      return `${baseClass} bg-red-600 cursor-not-allowed`
    }
    if (isPlaying) {
      return `${baseClass} bg-yellow-600 cursor-not-allowed`
    }
    return `${baseClass} bg-blue-600 hover:bg-blue-500 active:bg-blue-700`
  }

  return (
    <>
      <Head>
        <title>Qwen Voice Chat - Personality Explorer</title>
        <meta
          name="description"
          content="Test PromptLayer system prompts with Qwen2.5-Omni voice chat"
        />
        <link rel="icon" href="/favicon.ico" />
      </Head>
      <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-bg-secondary to-bg-primary">
        <div className="container flex flex-col items-center justify-center gap-12 px-4 py-16">
          <div className="flex flex-col items-center gap-4">
            <Link
              href="/"
              className="text-text-muted transition-colors hover:text-text-primary"
            >
              ← Back to Dashboard
            </Link>
            <h1 className="font-extrabold text-5xl text-text-primary tracking-tight sm:text-[5rem]">
              <span className="text-primary-500">Qwen</span> Voice Chat
            </h1>
            <p className="text-text-secondary text-xl">
              Test PromptLayer system prompts with Qwen2.5-Omni speech-to-speech
            </p>
          </div>

          {/* Template Selection */}
          <div className="w-full max-w-2xl">
            <label
              htmlFor="template-select"
              className="mb-2 block font-medium text-text-primary"
            >
              Select System Prompt Template (Optional):
            </label>
            {isLoading ? (
              <div className="text-text-muted">Loading templates...</div>
            ) : (
              <select
                id="template-select"
                value={selectedTemplate}
                onChange={(e) => setSelectedTemplate(e.target.value)}
                className="w-full rounded-lg border border-border-default bg-bg-surface px-4 py-2 text-text-primary focus:border-transparent focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="">Default: Cheerful companion</option>
                {templates?.map((template) => (
                  <option
                    key={template.prompt_name}
                    value={template.prompt_name}
                  >
                    {template.prompt_name} - v{template.version}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Voice Chat Interface */}
          <div className="flex flex-col items-center gap-6">
            <button
              type="button"
              onMouseDown={handleVoiceChat}
              disabled={isRecording || isPlaying}
              className={getButtonClass()}
            >
              {getButtonText()}
            </button>

            <div className="max-w-md text-center text-text-muted">
              <p className="mb-2">
                Click and hold the button to record your voice message.
              </p>
              <p className="text-sm">
                Qwen2.5-Omni will respond with synthesized speech based on the
                selected system prompt.
              </p>
            </div>
          </div>

          {/* Status Indicators */}
          <div className="flex gap-4 text-sm">
            <div
              className={`flex items-center gap-2 ${isRecording ? "text-red-500" : "text-text-muted"}`}
            >
              <div
                className={`h-2 w-2 rounded-full ${isRecording ? "animate-pulse bg-red-500" : "bg-border-default"}`}
              />
              Recording
            </div>
            <div
              className={`flex items-center gap-2 ${isPlaying ? "text-yellow-500" : "text-text-muted"}`}
            >
              <div
                className={`h-2 w-2 rounded-full ${isPlaying ? "animate-pulse bg-yellow-500" : "bg-border-default"}`}
              />
              Playing
            </div>
          </div>

          {/* Selected Template Info */}
          {selectedTemplate && (
            <div className="w-full max-w-2xl rounded-lg border border-border-default bg-bg-surface p-4">
              <h3 className="mb-2 font-medium text-text-primary">
                Selected Template:
              </h3>
              <p className="text-text-secondary">{selectedTemplate}</p>
              <p className="mt-1 text-sm text-text-muted">
                This system prompt will be used for the voice conversation.
              </p>
            </div>
          )}
        </div>
      </main>
    </>
  )
}

export default QwenVoicePage
