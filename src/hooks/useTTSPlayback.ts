import { createBrowserInspector } from "@statelyai/inspect"
import { useMachine } from "@xstate/react"
import { useCallback } from "react"
import { ttsPlaybackMachine } from "~/machines/ttsPlayback"

const inspector = createBrowserInspector()

export function useTTSPlayback() {
  const [state, send] = useMachine(ttsPlaybackMachine, {
    inspect: inspector.inspect,
  })

  const addChunk = useCallback(
    (chunk: {
      sid: number
      chunkIndex: number
      isLastChunk: boolean
      data: string
    }) => {
      send({
        type: "ADD_CHUNK",
        sid: chunk.sid,
        chunkIndex: chunk.chunkIndex,
        isLastChunk: chunk.isLastChunk,
        data: chunk.data,
      })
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
    isPlaying: state.matches("speaking"),
    addChunk,
    audioEnded,
    reset,
  }
}
