import { assign, createMachine } from "xstate"
import { audioBufferToWav, decodeAudioChunk } from "~/utils/audioUtils"

interface AudioPlaybackContext {
  queue: string[]
  currentUrl?: string
  audioContext?: AudioContext
}

export const audioPlaybackMachine = createMachine({
  id: "audioPlayback",
  initial: "idle",
  context: {
    queue: [],
    currentUrl: undefined,
    audioContext: undefined,
  } as AudioPlaybackContext,
  types: {},
  states: {
    idle: {
      on: {
        ADD_CHUNK: {
          actions: "addChunk",
        },
      },
      always: [
        {
          guard: "hasQueue",
          target: "playing",
          actions: "pullFromQueue",
        },
      ],
    },
    playing: {
      on: {
        AUDIO_ENDED: {
          target: "idle",
          actions: assign({ currentUrl: undefined }),
        },
        ADD_CHUNK: { actions: "addChunk" },
      },
    },
  },
  on: {
    RESET: {
      target: ".idle",
      actions: assign({
        queue: [],
        currentUrl: undefined,
      }),
    },
  },
}).provide({
  actions: {
    addChunk: assign({
      queue: ({ context, event }) => {
        const base64Audio = event.data
        if (!base64Audio) return context.queue

        try {
          // Get or create audio context
          let audioContext = context.audioContext
          if (!audioContext) {
            const AudioContextClass =
              window.AudioContext ||
              (window as Window & typeof globalThis & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
            if (!AudioContextClass) {
              console.error("AudioContext not supported")
              return context.queue
            }
            audioContext = new AudioContextClass()
          }

          // Decode the PCM audio chunk to AudioBuffer
          const audioBuffer = decodeAudioChunk(base64Audio, audioContext)
          
          // Convert AudioBuffer to WAV format with proper headers
          const wavBuffer = audioBufferToWav(audioBuffer)
          
          // Create blob URL from the WAV buffer
          const url = URL.createObjectURL(
            new Blob([wavBuffer], { type: "audio/wav" }),
          )

          return [...context.queue, url]
        } catch (error) {
          console.error("Error processing audio chunk:", error)
          return context.queue
        }
      },
      audioContext: ({ context }) => {
        if (context.audioContext) return context.audioContext
        
        const AudioContextClass =
          window.AudioContext ||
          (window as Window & typeof globalThis & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (!AudioContextClass) {
          return undefined
        }
        return new AudioContextClass()
      },
    }),
    pullFromQueue: assign({
      queue: ({ context }) => context.queue.slice(1),
      currentUrl: ({ context }) => context.queue[0],
    }),
  },
  guards: {
    hasQueue: ({ context }) => context.queue.length > 0,
  },
})

export type AudioPlaybackMachine = typeof audioPlaybackMachine
