import {
  createClient,
  type LiveClient,
  type LiveSchema,
  type LiveTranscriptionEvent,
  LiveTranscriptionEvents,
  SOCKET_STATES,
} from "@deepgram/sdk"
import type React from "react"
import { createContext, type ReactNode, useContext, useState } from "react"

interface DeepgramContextType {
  connection: LiveClient | null
  connectToDeepgram: (options: LiveSchema) => Promise<void>
  disconnectFromDeepgram: () => void
  connectionState: SOCKET_STATES
}

const DeepgramContext = createContext<DeepgramContextType | undefined>(
  undefined,
)

const useDeepgram = () => {
  const context = useContext(DeepgramContext)
  if (!context) {
    throw new Error("useDeepgram must be used within a DeepgramContextProvider")
  }
  return context
}

interface DeepgramContextProviderProps {
  children: ReactNode
}

const DeepgramContextProvider: React.FC<DeepgramContextProviderProps> = ({
  children,
}) => {
  const [connection, setConnection] = useState<LiveClient | null>(null)
  const [connectionState, setConnectionState] = useState<SOCKET_STATES>(
    SOCKET_STATES.closed,
  )

  const getToken = async () => {
    const response = await fetch("/api/authenticate", {
      method: "POST",
    })
    if (!response.ok) {
      throw new Error("Failed to get Deepgram token")
    }
    const result = await response.json()
    return result.key || result.token
  }

  const connectToDeepgram = async (options: LiveSchema) => {
    try {
      const token = await getToken()
      const deepgram = createClient(token)

      const newConnection = deepgram.listen.live(options)

      newConnection.on(LiveTranscriptionEvents.Open, () => {
        setConnectionState(SOCKET_STATES.open)
      })

      newConnection.on(LiveTranscriptionEvents.Close, () => {
        setConnectionState(SOCKET_STATES.closed)
      })

      newConnection.on(LiveTranscriptionEvents.Error, (error) => {
        console.error("Deepgram connection error:", error)
        setConnectionState(SOCKET_STATES.closed)
      })

      setConnection(newConnection)
    } catch (error) {
      console.error("Error connecting to Deepgram:", error)
      setConnectionState(SOCKET_STATES.closed)
    }
  }

  const disconnectFromDeepgram = () => {
    if (connection) {
      connection.requestClose()
      setConnection(null)
      setConnectionState(SOCKET_STATES.closed)
    }
  }

  return (
    <DeepgramContext.Provider
      value={{
        connection,
        connectToDeepgram,
        disconnectFromDeepgram,
        connectionState,
      }}
    >
      {children}
    </DeepgramContext.Provider>
  )
}

export {
  DeepgramContextProvider,
  useDeepgram,
  SOCKET_STATES,
  LiveTranscriptionEvents,
  type LiveTranscriptionEvent,
}
