import { assign, createMachine } from "xstate"

interface BufferRecord {
  chunks: string[]
  expectedChunks: number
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
            return !!(buffer && buffer.chunks.length >= buffer.expectedChunks)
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

        const { sid, chunkIndex, isLastChunk, data } = event
        const newBuffers = new Map(context.buffers)

        // Initialize buffer if needed
        if (!newBuffers.has(sid)) {
          newBuffers.set(sid, { chunks: [], expectedChunks: 0 })
        }

        const buffer = newBuffers.get(sid)
        if (!buffer) return newBuffers
        buffer.chunks[chunkIndex] = data

        if (isLastChunk) {
          buffer.expectedChunks = chunkIndex + 1
        }

        return newBuffers
      },
    }),
    processNextSentence: assign({
      queue: ({ context }) => {
        const buffer = context.buffers.get(context.nextSid)
        if (!buffer || buffer.chunks.length < buffer.expectedChunks) {
          return context.queue
        }

        // Combine chunks into blob URL
        const binaryChunks = buffer.chunks.map((chunk) =>
          Uint8Array.from(atob(chunk), (c) => c.charCodeAt(0)),
        )
        const totalLength = binaryChunks.reduce(
          (sum, chunk) => sum + chunk.length,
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

        return [...context.queue, url]
      },
      nextSid: ({ context }) => {
        const buffer = context.buffers.get(context.nextSid)
        if (!buffer || buffer.chunks.length < buffer.expectedChunks) {
          return context.nextSid
        }
        return context.nextSid + 1
      },
      buffers: ({ context }) => {
        const buffer = context.buffers.get(context.nextSid)
        if (!buffer || buffer.chunks.length < buffer.expectedChunks) {
          return context.buffers
        }
        // Remove the processed sentence from buffers
        const newBuffers = new Map(context.buffers)
        newBuffers.delete(context.nextSid)
        return newBuffers
      },
    }),
  },
})

export type TTSPlaybackMachine = typeof ttsPlaybackMachine
