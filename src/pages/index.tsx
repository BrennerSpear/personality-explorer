import type { NextPage } from "next"
import Head from "next/head"
import { useState } from "react"
import {
  ChatParameterPanel,
  type ChatParameters,
} from "~/components/ChatParameterPanel"
import useVoice from "~/hooks/useVoice"

const QwenVoicePage: NextPage = () => {
  const [message, setMessage] = useState("")
  const [chatParameters, setChatParameters] = useState<ChatParameters>({
    temperature: 0.7,
    top_p: 1.0,
    presence_penalty: 0.0,
    frequency_penalty: 0.0,
  })
  const {
    toggleRecording,
    isRecording,
    isPlaying,
    transcript,
    sendMessageToModel,
  } = useVoice(chatParameters)

  const getButtonText = () => {
    if (isRecording) return "Stop Recording"
    if (isPlaying) return "Playing Response..."
    return "Start Recording"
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
        <meta name="description" content="Qwen2.5-Omni voice chat" />
        <link rel="icon" href="/favicon.ico" />
      </Head>
      <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-bg-secondary to-bg-primary">
        <div className="container flex flex-col items-center justify-center gap-12 px-4 py-16">
          <div className="flex flex-col items-center gap-4">
            <h1 className="font-extrabold text-5xl text-text-primary tracking-tight sm:text-[5rem]">
              Qwen Voice Chat
            </h1>
            <p className="text-text-secondary text-xl">
              Test Qwen2.5-Omni speech-to-speech functionality
            </p>
          </div>

          {/* Voice Chat Interface */}
          <div className="flex flex-col items-center gap-6">
            <button
              type="button"
              onClick={toggleRecording}
              disabled={isPlaying}
              className={getButtonClass()}
            >
              {getButtonText()}
            </button>

            <div className="max-w-md text-center text-text-muted">
              <p className="mb-2">
                Click the button to start recording, click again to stop.
              </p>
              <p className="text-sm">
                Qwen2.5-Omni will respond with synthesized speech.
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

          <div className="flex w-full flex-col items-center gap-6">
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full rounded-md border border-border-default p-2 text-text-primary"
            />
            <button
              type="button"
              onClick={() => sendMessageToModel(message)}
              disabled={isPlaying}
              className={getButtonClass()}
            >
              Send Message to Model
            </button>
          </div>

          {/* AI Parameters */}
          <div className="w-full max-w-2xl">
            <ChatParameterPanel
              parameters={chatParameters}
              onParametersChange={setChatParameters}
            />
          </div>

          {/* Transcript Display */}
          {transcript && (
            <div className="mt-8 max-w-2xl rounded-lg border border-border-default bg-bg-secondary p-6">
              <h3 className="mb-3 font-semibold text-text-primary">
                Transcript
              </h3>
              <p className="whitespace-pre-wrap text-text-secondary">
                {transcript}
              </p>
            </div>
          )}
        </div>
      </main>
    </>
  )
}

export default QwenVoicePage
