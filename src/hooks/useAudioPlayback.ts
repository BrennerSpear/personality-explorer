import { createBrowserInspector } from "@statelyai/inspect"
import { useMachine } from "@xstate/react"
import { useCallback } from "react"
import { audioPlaybackMachine } from "~/machines/audioPlayback"

const inspector = createBrowserInspector()

export function useAudioPlayback() {
  const [state, send] = useMachine(audioPlaybackMachine, {
    inspect: inspector.inspect,
  })

  const addChunk = useCallback(
    (data: string) => {
      send({ type: "ADD_CHUNK", data })
    },
    [send],
  )

  const audioEnded = useCallback(() => {
    send({ type: "AUDIO_ENDED" })
  }, [send])

  const reset = useCallback(() => {
    send({ type: "RESET" })
  }, [send])

  return {
    state: state.value,
    context: state.context,
    currentUrl: state.context.currentUrl,
    queueLength: state.context.queue.length,
    isPlaying: state.matches("playing"),
    addChunk,
    audioEnded,
    reset,
  }
}
