/**
 * Audio utility functions for voice chat functionality
 */

/**
 * Convert WebM audio blob to WAV format
 */
export async function convertWebMToWAV(webmBlob: Blob): Promise<Blob> {
  // Create an audio context to decode the WebM audio
  const AudioContextClass =
    window.AudioContext ||
    (
      window as Window &
        typeof globalThis & { webkitAudioContext?: typeof AudioContext }
    ).webkitAudioContext
  if (!AudioContextClass) {
    throw new Error("AudioContext not supported")
  }
  const audioContext = new AudioContextClass()

  // Read the blob as array buffer
  const arrayBuffer = await webmBlob.arrayBuffer()

  // Decode the audio data
  const audioBuffer = await audioContext.decodeAudioData(arrayBuffer)

  // Convert to WAV
  const wavBuffer = audioBufferToWav(audioBuffer)

  // Create blob from WAV buffer
  return new Blob([wavBuffer], { type: "audio/wav" })
}

/**
 * Convert AudioBuffer to WAV format ArrayBuffer
 */
export function audioBufferToWav(audioBuffer: AudioBuffer): ArrayBuffer {
  const numChannels = audioBuffer.numberOfChannels
  const sampleRate = audioBuffer.sampleRate
  const length = audioBuffer.length * numChannels * 2 + 44
  const buffer = new ArrayBuffer(length)
  const view = new DataView(buffer)

  // WAV header
  const writeString = (offset: number, string: string) => {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i))
    }
  }

  writeString(0, "RIFF")
  view.setUint32(4, length - 8, true)
  writeString(8, "WAVE")
  writeString(12, "fmt ")
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, numChannels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * numChannels * 2, true)
  view.setUint16(32, numChannels * 2, true)
  view.setUint16(34, 16, true)
  writeString(36, "data")
  view.setUint32(40, length - 44, true)

  // Convert audio data
  let offset = 44
  for (let i = 0; i < audioBuffer.length; i++) {
    for (let channel = 0; channel < numChannels; channel++) {
      const sample = Math.max(
        -1,
        Math.min(1, audioBuffer.getChannelData(channel)[i] || 1),
      )
      view.setInt16(offset, sample * 0x7fff, true)
      offset += 2
    }
  }

  return buffer
}

/**
 * Decode base64 PCM audio chunk and create AudioBuffer
 */
export function decodeAudioChunk(
  base64Audio: string,
  audioContext: AudioContext,
): AudioBuffer {
  // Decode base64 to binary data (browser-compatible)
  const binaryString = atob(base64Audio)
  const bytes = new Uint8Array(binaryString.length)
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i)
  }

  // Convert to Web Audio API format
  // Based on the example: 24kHz sample rate, 1 channel, 16-bit signed PCM
  const sampleRate = 24000
  const numChannels = 1
  const bytesPerSample = 2
  const numSamples = bytes.length / bytesPerSample

  // Create an AudioBuffer for the PCM data
  const audioBuffer = audioContext.createBuffer(
    numChannels,
    numSamples,
    sampleRate,
  )

  // Convert 16-bit signed PCM to float32 samples
  const channelData = audioBuffer.getChannelData(0)
  const dataView = new DataView(bytes.buffer)

  for (let i = 0; i < numSamples; i++) {
    const byteIndex = i * 2
    if (byteIndex + 1 < bytes.length) {
      // Read 16-bit signed integer (little-endian)
      const sample = dataView.getInt16(byteIndex, true)
      // Convert from signed 16-bit (-32768 to 32767) to float (-1 to 1)
      channelData[i] = sample / 32768
    }
  }

  return audioBuffer
}

/**
 * Wait for audio queue to finish playing
 */
export function waitForAudioQueueToFinish(
  audioQueue: AudioBuffer[],
  isPlayingGetter: () => boolean,
): Promise<void> {
  return new Promise<void>((resolve) => {
    const checkQueue = () => {
      if (audioQueue.length === 0 && !isPlayingGetter()) {
        resolve()
      } else {
        setTimeout(checkQueue, 100)
      }
    }
    checkQueue()
  })
}
