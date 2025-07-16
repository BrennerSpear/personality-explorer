import { assign, createMachine } from "xstate"

interface BufferRecord {
  chunks: string[]
  isComplete: boolean
}

interface TTSPlaybackContext {
  queue: string[]
  currentUrl?: string
  nextSid: number
  buffers: Map<number, BufferRecord>
}

export const ttsPlaybackMachine = createMachine({
  id: "ttsPlayback",
  initial: "idle",
  context: {
    queue: [],
    currentUrl: undefined,
    nextSid: 0,
    buffers: new Map(),
  } as TTSPlaybackContext,
  types: {},
  states: {
    idle: {
      always: [
        {
          guard: ({ context }) => {
            const buffer = context.buffers.get(context.nextSid)
            return !!buffer?.isComplete
          },
          actions: "processNextSentence",
        },
        {
          guard: ({ context }) => context.queue.length > 0,
          target: "speaking",
          actions: assign({
            currentUrl: ({ context }) => context.queue[0],
            queue: ({ context }) => context.queue.slice(1),
          }),
        },
      ],
      on: {
        ADD_CHUNK: {
          actions: "bufferChunk",
        },
      },
    },
    speaking: {
      on: {
        AUDIO_ENDED: {
          target: "idle",
          actions: assign({
            currentUrl: undefined,
          }),
        },
        ADD_CHUNK: {
          actions: "bufferChunk",
        },
      },
    },
  },
  on: {
    RESET: {
      target: ".idle",
      actions: assign({
        queue: [],
        currentUrl: undefined,
        nextSid: 0,
        buffers: new Map(),
      }),
    },
  },
}).provide({
  actions: {
    bufferChunk: assign({
      buffers: ({ context, event }) => {
        if (event.type !== "ADD_CHUNK") return context.buffers

        const { sid, isLastChunk, data } = event
        const newBuffers = new Map(context.buffers)

        // Initialize buffer if needed
        if (!newBuffers.has(sid)) {
          newBuffers.set(sid, { chunks: [], isComplete: false })
        }

        const buffer = newBuffers.get(sid)
        if (!buffer) return newBuffers

        buffer.chunks.push(data)

        if (isLastChunk) {
          buffer.isComplete = true
        }

        return newBuffers
      },
    }),
    processNextSentence: assign(({ context }) => {
      let nextSid = context.nextSid
      const newQueue = [...context.queue]
      const newBuffers = new Map<number, BufferRecord>(context.buffers)

      while (true) {
        const buffer = newBuffers.get(nextSid)
        if (!buffer || !buffer.isComplete) break

        const binaryChunks = buffer.chunks.map((chunk: string) =>
          Uint8Array.from(atob(chunk), (c) => c.charCodeAt(0)),
        )
        const totalLength = binaryChunks.reduce(
          (sum: number, chunk: Uint8Array) => sum + chunk.length,
          0,
        )
        const combinedBytes = new Uint8Array(totalLength)

        let offset = 0
        for (const chunk of binaryChunks) {
          combinedBytes.set(chunk, offset)
          offset += chunk.length
        }

        const url = URL.createObjectURL(
          new Blob([combinedBytes], { type: "audio/mp3" }),
        )

        newQueue.push(url)
        newBuffers.delete(nextSid)
        nextSid++
      }

      return {
        queue: newQueue,
        nextSid,
        buffers: newBuffers,
      }
    }),
  },
})

export type TTSPlaybackMachine = typeof ttsPlaybackMachine
