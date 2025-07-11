import { assign, createMachine } from "xstate"
import { createBrowserInspector } from "@statelyai/inspect"

interface SpeechCaptureContext {
  error?: string
  interimTranscript: string
  finalTranscript: string
}

export const speechCaptureMachine = createMachine({
  id: "speechCapture",
  initial: "idle",
  context: {
    error: undefined,
    interimTranscript: "",
    finalTranscript: "",
  } as SpeechCaptureContext,
  states: {
    idle: {
      on: {
        MIC_READY: "micReady",
      },
    },
    micReady: {
      on: {
        DEEPGRAM_READY: "ready",
      },
    },
    ready: {
      on: {
        START_RECORDING: "recording",
        ERROR: {
          target: "error",
          actions: assign({
            error: ({ event }) => event.error,
          }),
        },
      },
    },
    recording: {
      on: {
        STOP_RECORDING: "ready",
        TRANSCRIPT: {
          actions: assign({
            interimTranscript: ({ event }) => {
              const transcript =
                event.data.channel?.alternatives?.[0]?.transcript
              return event.data.is_final ? "" : transcript || ""
            },
            finalTranscript: ({ context, event }) => {
              const transcript =
                event.data.channel?.alternatives?.[0]?.transcript
              if (event.data.is_final && transcript) {
                return (
                  context.finalTranscript +
                  (context.finalTranscript ? " " : "") +
                  transcript
                )
              }
              return context.finalTranscript
            },
          }),
        },
        ERROR: {
          target: "error",
          actions: assign({
            error: ({ event }) => event.error,
          }),
        },
      },
    },
    error: {
      on: {
        START_RECORDING: "recording",
        RESET_TRANSCRIPT: {
          target: "ready",
          actions: assign({
            error: undefined,
            interimTranscript: "",
            finalTranscript: "",
          }),
        },
      },
    },
  },
  on: {
    RESET_TRANSCRIPT: {
      actions: assign({
        interimTranscript: "",
        finalTranscript: "",
      }),
    },
  },
})

export type SpeechCaptureMachine = typeof speechCaptureMachine
