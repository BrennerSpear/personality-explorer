// Adapter to convert different control interfaces to unified format

export interface UnifiedVoiceControls {
  // Connection state
  isConnected: boolean
  isConnecting: boolean

  // Recording state
  isRecording: boolean
  isMuted: boolean

  // Playback state
  isPlaying: boolean

  // Audio data
  micFft?: number[]

  // Actions
  connect: () => Promise<void>
  disconnect: () => void
  toggleRecording: () => void
  mute: () => void
  unmute: () => void
}

export interface QwenVoiceControls {
  toggleRecording: () => void
  isRecording: boolean
  isPlaying: boolean
  sendMessageToModel: (message: string) => void
  conversationId: string | null
}

export function adaptQwenControls(
  qwenControls: QwenVoiceControls,
  micFft: number[] = [],
): UnifiedVoiceControls {
  return {
    isConnected: false, // For Qwen, we always show the single button interface
    isConnecting: false,
    isRecording: qwenControls.isRecording,
    isMuted: false, // Qwen doesn't have mute state
    isPlaying: qwenControls.isPlaying,
    micFft,
    connect: async () => {
      // For Qwen, this acts as the main button action
      if (qwenControls.isRecording) {
        // If recording, stop recording (finish recording)
        qwenControls.toggleRecording()
      } else if (!qwenControls.isPlaying) {
        // If not recording and not playing, start recording
        qwenControls.toggleRecording()
      }
      // If playing, do nothing (button is disabled)
    },
    disconnect: () => {
      // For Qwen, "disconnecting" means stopping everything
      if (qwenControls.isRecording) {
        qwenControls.toggleRecording()
      }
    },
    toggleRecording: qwenControls.toggleRecording,
    mute: () => {
      // Qwen doesn't support muting, could implement as stop recording
    },
    unmute: () => {
      // Qwen doesn't support unmuting
    },
  }
}
