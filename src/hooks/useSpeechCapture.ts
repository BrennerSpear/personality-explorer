import {
  type LiveTranscriptionEvent,
  LiveTranscriptionEvents,
  SOCKET_STATES,
} from "@deepgram/sdk"
import { useMachine } from "@xstate/react"
import { useCallback, useEffect, useRef } from "react"
import { useDeepgram } from "~/context/DeepgramContextProvider"
import {
  MicrophoneState,
  useMicrophone,
} from "~/context/MicrophoneContextProvider"
import { speechCaptureMachine } from "~/machines/speechCapture"
import { createBrowserInspector } from "@statelyai/inspect"

const inspector = createBrowserInspector()

export function useSpeechCapture() {
  const [state, send] = useMachine(speechCaptureMachine, {
    inspect: inspector.inspect,
  })
  const prevState = useRef(state.value)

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

  // Set up microphone on mount
  useEffect(() => {
    if (microphoneState === MicrophoneState.NotSetup) {
      setupMicrophone()
    }
  }, [microphoneState, setupMicrophone])

  // Update machine state based on microphone readiness
  useEffect(() => {
    if (microphoneState === MicrophoneState.Ready) {
      send({ type: "MIC_READY" })
    }
  }, [microphoneState, send])

  // Connect to Deepgram when microphone is ready
  useEffect(() => {
    console.log("🔍 [useSpeechCapture] microphoneState:", microphoneState)
    console.log("🔍 [useSpeechCapture] connectionState:", connectionState)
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

  // Update machine state when Deepgram is ready
  useEffect(() => {
    if (connectionState === SOCKET_STATES.open) {
      send({ type: "DEEPGRAM_READY" })
    }
  }, [connectionState, send])

  // Handle transcript events
  useEffect(() => {
    if (connection) {
      const handleTranscript = (data: LiveTranscriptionEvent) => {
        send({ type: "TRANSCRIPT", data })
      }

      const handleError = (error: LiveTranscriptionEvent) => {
        console.error("Deepgram error:", error)
        send({ type: "ERROR", error: "Connection error occurred" })
      }

      connection.on(LiveTranscriptionEvents.Transcript, handleTranscript)
      connection.on(LiveTranscriptionEvents.Error, handleError)

      return () => {
        connection.off(LiveTranscriptionEvents.Transcript, handleTranscript)
        connection.off(LiveTranscriptionEvents.Error, handleError)
      }
    }
  }, [connection, send])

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
      if (
        microphoneState === MicrophoneState.Ready &&
        connectionState === SOCKET_STATES.open
      ) {
        startMicrophone()
        send({ type: "START_RECORDING" })
      } else {
        send({ type: "ERROR", error: "Microphone or connection not ready" })
      }
    } catch (err) {
      console.error("Error starting recording:", err)
      send({ type: "ERROR", error: "Failed to start recording" })
    }
  }

  const stopRecording = useCallback(() => {
    stopMicrophone()
    send({ type: "STOP_RECORDING" })
  }, [stopMicrophone])

  const resetTranscript = useCallback(() => {
    send({ type: "RESET_TRANSCRIPT" })
  }, [send])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopRecording()
      disconnectFromDeepgram()
    }
  }, [])

  // Log state changes
  useEffect(() => {
    if (prevState.current !== state.value) {
      console.group("🔄 [XState] State Transition")
      console.log("From:", prevState.current)
      console.log("To:", state.value)
      console.log("Context:", state.context)
      console.log("Timestamp:", new Date().toISOString())
      console.groupEnd()
      prevState.current = state.value
    }
  }, [state.value, state.context])

  return {
    state: state.value,
    context: state.context,
    isRecording: state.matches("recording"),
    isReady: state.matches("ready"),
    hasError: state.matches("error"),
    startRecording,
    stopRecording,
    resetTranscript,
    interimTranscript: state.context.interimTranscript,
    finalTranscript: state.context.finalTranscript,
    error: state.context.error,
  }
}
