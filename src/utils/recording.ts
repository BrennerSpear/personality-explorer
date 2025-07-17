/**
 * Recording utilities for audio capture
 */

/**
 * Gets the best supported audio MIME type
 */
export function getSupportedMimeType(): string {
  if (typeof MediaRecorder === "undefined") {
    throw new Error("MediaRecorder not supported")
  }

  // Try to use WAV format if supported, otherwise fall back to webm
  if (MediaRecorder.isTypeSupported("audio/wav")) {
    return "audio/wav"
  }
  return "audio/webm"
}

/**
 * Creates a MediaRecorder instance with optimal settings
 */
export function createMediaRecorder(stream: MediaStream): MediaRecorder {
  const mimeType = getSupportedMimeType()

  return new MediaRecorder(stream, {
    mimeType,
  })
}

/**
 * Stops all tracks in a media stream
 */
export function stopMediaStream(stream: MediaStream): void {
  for (const track of stream.getTracks()) {
    track.stop()
  }
}

/**
 * Records audio from the user's microphone
 */
export async function recordAudio(): Promise<{
  recorder: MediaRecorder
  stream: MediaStream
}> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const recorder = createMediaRecorder(stream)

    return { recorder, stream }
  } catch (error) {
    throw new Error(
      `Failed to start recording: ${error instanceof Error ? error.message : String(error)}`,
    )
  }
}
