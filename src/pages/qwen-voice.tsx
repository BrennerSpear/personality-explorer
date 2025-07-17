import type { NextPage } from "next"
import Head from "next/head"
import Link from "next/link"
import { useAudioPlayback } from "~/hooks/useAudioPlayback"
import useVoice from "~/hooks/useVoice"

const QwenVoicePage: NextPage = () => {
  const {
    toggleRecording,
    isRecording,
    isPlaying,
    transcript,
    audioRef,
    audioEnded,
    makeQwenRequest,
  } = useVoice()

  const audioPlayback = useAudioPlayback()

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
            <button
              type="button"
              onClick={makeQwenRequest}
              disabled={isPlaying}
              className={getButtonClass()}
            >
              Make Qwen Request (no recording)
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

          {/* Hidden audio element for playback */}
          {/* biome-ignore lint/a11y/useMediaCaption: TTS audio - text already displayed above */}
          <audio
            ref={audioRef}
            onEnded={() => {
              console.log("🏁 [audioRef] Audio playback ended")
              audioEnded()
            }}
            className="hidden"
          />
        </div>
      </main>
    </>
  )
}

export default QwenVoicePage
