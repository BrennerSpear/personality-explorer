import { useVoice, VoiceProvider } from "@humeai/voice-react"
import { type ComponentRef, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import {
  adaptQwenControls,
  type QwenVoiceControls,
} from "./adapters/controlAdapter"
import {
  adaptHumeMessages,
  adaptQwenMessages,
  createThinkingMessage,
  type HumeMessage,
  type QwenMessage,
} from "./adapters/messageAdapter"
import GenericControls from "./GenericControls"
import GenericMessages from "./GenericMessages"

interface HumeVoiceInterfaceProps {
  provider: "hume"
  accessToken: string
  configId: string
  showControls?: boolean
  useExternalProvider?: boolean
}

interface QwenVoiceInterfaceProps {
  provider: "qwen"
  qwenControls: QwenVoiceControls
  qwenMessages: QwenMessage[]
  micFft?: number[]
  showControls?: boolean
}

type VoiceInterfaceProps = HumeVoiceInterfaceProps | QwenVoiceInterfaceProps

function HumeVoiceInterface({
  accessToken,
  configId,
  showControls = true,
  useExternalProvider = false,
}: Omit<HumeVoiceInterfaceProps, "provider">) {
  const timeout = useRef<number | null>(null)
  const ref = useRef<ComponentRef<typeof GenericMessages> | null>(null)

  const content = (
    <>
      <HumeMessages ref={ref} showControls={showControls} />
      {showControls && (
        <HumeControls accessToken={accessToken} configId={configId} />
      )}
    </>
  )

  if (useExternalProvider) {
    // Don't create our own VoiceProvider, use the external one
    return (
      <div className="relative flex h-full w-full grow flex-col overflow-hidden">
        {content}
      </div>
    )
  }

  return (
    <div className="relative flex h-full w-full grow flex-col overflow-hidden">
      <VoiceProvider
        onMessage={() => {
          if (timeout.current) {
            window.clearTimeout(timeout.current)
          }

          timeout.current = window.setTimeout(() => {
            if (ref.current) {
              const scrollHeight = ref.current.scrollHeight

              ref.current.scrollTo({
                top: scrollHeight,
                behavior: "smooth",
              })
            }
          }, 200)
        }}
        onError={(error) => {
          toast.error(error.message)
        }}
      >
        {content}
      </VoiceProvider>
    </div>
  )
}

function HumeMessages({
  ref,
  showControls = true,
}: {
  ref: React.Ref<ComponentRef<typeof GenericMessages>>
  showControls?: boolean
}) {
  const { messages } = useVoice()

  // Filter for user/assistant messages and adapt them
  const humeMessages = messages.filter(
    (msg) => msg.type === "user_message" || msg.type === "assistant_message",
  ) as HumeMessage[]
  const adaptedMessages = adaptHumeMessages(humeMessages)

  return (
    <GenericMessages
      ref={ref}
      messages={adaptedMessages}
      showEmotions={true}
      showControls={showControls}
    />
  )
}

function HumeControls({
  accessToken,
  configId,
}: {
  accessToken: string
  configId: string
}) {
  const { disconnect, status, isMuted, unmute, mute, micFft, connect } =
    useVoice()

  const controls = {
    isConnected: status.value === "connected",
    isConnecting: status.value === "connecting",
    isRecording: !isMuted && status.value === "connected",
    isMuted,
    isPlaying: false, // Hume doesn't expose this state easily
    micFft,
    connect: () =>
      connect({
        auth: { type: "accessToken", value: accessToken },
        configId,
      }),
    disconnect: () => disconnect(),
    toggleRecording: () => {
      if (isMuted) {
        unmute()
      } else {
        mute()
      }
    },
    mute: () => mute(),
    unmute: () => unmute(),
  }

  return (
    <GenericControls controls={controls} showMicFFT={true} provider="hume" />
  )
}

function QwenVoiceInterface({
  qwenControls,
  qwenMessages,
  micFft = [],
  showControls = true,
}: Omit<QwenVoiceInterfaceProps, "provider">) {
  const ref = useRef<ComponentRef<typeof GenericMessages> | null>(null)
  const [isWaitingForResponse, setIsWaitingForResponse] = useState(false)
  const [lastMessageCount, setLastMessageCount] = useState(qwenMessages.length)

  const prevRecordingRef = useRef(qwenControls.isRecording)

  // Track when we've finished recording and are waiting for a response
  useEffect(() => {
    const wasRecording = prevRecordingRef.current
    const isCurrentlyRecording = qwenControls.isRecording

    // If we just stopped recording and we're not playing, we're waiting for response
    if (!isCurrentlyRecording && !qwenControls.isPlaying && wasRecording) {
      setIsWaitingForResponse(true)
    }

    // If we start playing or the message count increases, we're no longer waiting
    if (qwenControls.isPlaying || qwenMessages.length > lastMessageCount) {
      setIsWaitingForResponse(false)
      setLastMessageCount(qwenMessages.length)
    }

    // Update the previous recording state
    prevRecordingRef.current = isCurrentlyRecording
  }, [
    qwenControls.isRecording,
    qwenControls.isPlaying,
    qwenMessages.length,
    lastMessageCount,
  ])

  const adaptedMessages = adaptQwenMessages(qwenMessages)
  const adaptedControls = adaptQwenControls(qwenControls, micFft)

  // Add thinking message if we're waiting for response
  const messagesWithThinking = isWaitingForResponse
    ? [...adaptedMessages, createThinkingMessage()]
    : adaptedMessages

  return (
    <div className="relative flex h-full w-full grow flex-col overflow-hidden">
      <GenericMessages
        ref={ref}
        messages={messagesWithThinking}
        showEmotions={false}
        isWaitingForResponse={isWaitingForResponse}
        showControls={showControls}
      />
      {showControls && (
        <GenericControls
          controls={adaptedControls}
          showMicFFT={false}
          isWaitingForResponse={isWaitingForResponse}
          provider="qwen"
        />
      )}
    </div>
  )
}

export default function VoiceInterface(props: VoiceInterfaceProps) {
  if (props.provider === "hume") {
    return <HumeVoiceInterface {...props} />
  } else {
    return <QwenVoiceInterface {...props} />
  }
}
