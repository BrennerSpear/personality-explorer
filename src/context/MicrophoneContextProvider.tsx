import type React from "react"
import { createContext, type ReactNode, useContext, useState } from "react"

export enum MicrophoneState {
  NotSetup = "not_setup",
  SettingUp = "setting_up",
  Ready = "ready",
  Opening = "opening",
  Open = "open",
  Error = "error",
  Pausing = "pausing",
  Paused = "paused",
}

export enum MicrophoneEvents {
  DataAvailable = "dataavailable",
  Error = "error",
  Pause = "pause",
  Resume = "resume",
  Start = "start",
  Stop = "stop",
}

interface MicrophoneContextType {
  microphone: MediaRecorder | null
  startMicrophone: () => void
  stopMicrophone: () => void
  setupMicrophone: () => Promise<void>
  microphoneState: MicrophoneState
  stream: MediaStream | null
}

const MicrophoneContext = createContext<MicrophoneContextType | undefined>(
  undefined,
)

const useMicrophone = () => {
  const context = useContext(MicrophoneContext)
  if (!context) {
    throw new Error(
      "useMicrophone must be used within a MicrophoneContextProvider",
    )
  }
  return context
}

interface MicrophoneContextProviderProps {
  children: ReactNode
}

const MicrophoneContextProvider: React.FC<MicrophoneContextProviderProps> = ({
  children,
}) => {
  const [microphone, setMicrophone] = useState<MediaRecorder | null>(null)
  const [microphoneState, setMicrophoneState] = useState<MicrophoneState>(
    MicrophoneState.NotSetup,
  )
  const [stream, setStream] = useState<MediaStream | null>(null)

  const setupMicrophone = async () => {
    try {
      setMicrophoneState(MicrophoneState.SettingUp)

      const userMedia = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
        },
      })

      const mediaRecorder = new MediaRecorder(userMedia, {
        mimeType: "audio/webm",
      })

      setMicrophone(mediaRecorder)
      setStream(userMedia)
      setMicrophoneState(MicrophoneState.Ready)
    } catch (error) {
      console.error("Error setting up microphone:", error)
      setMicrophoneState(MicrophoneState.Error)
    }
  }

  const startMicrophone = () => {
    if (microphone && microphoneState === MicrophoneState.Ready) {
      setMicrophoneState(MicrophoneState.Opening)
      microphone.start(250) // Send data every 250ms
      setMicrophoneState(MicrophoneState.Open)
    }
  }

  const stopMicrophone = () => {
    if (microphone && microphoneState === MicrophoneState.Open) {
      setMicrophoneState(MicrophoneState.Pausing)
      microphone.stop()
      setMicrophoneState(MicrophoneState.Paused)
    }
  }

  return (
    <MicrophoneContext.Provider
      value={{
        microphone,
        startMicrophone,
        stopMicrophone,
        setupMicrophone,
        microphoneState,
        stream,
      }}
    >
      {children}
    </MicrophoneContext.Provider>
  )
}

export { MicrophoneContextProvider, useMicrophone }
