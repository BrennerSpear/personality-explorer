import { assign, createMachine } from "xstate"

interface AudioPlaybackContext {
  queue: string[]
  currentUrl?: string
}

export const audioPlaybackMachine = createMachine({
  id: "audioPlayback",
  initial: "idle",
  context: {
    queue: [],
    currentUrl: undefined,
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

        const binaryString = atob(base64Audio)
        const bytes = new Uint8Array(binaryString.length)
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i)
        }

        const url = URL.createObjectURL(
          new Blob([bytes], { type: "audio/wav" }),
        )

        return [...context.queue, url]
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
