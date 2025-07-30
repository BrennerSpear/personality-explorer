import { VoiceProvider } from "@humeai/voice-react"
import { type ComponentRef, useRef } from "react"
import { toast } from "sonner"
import Controls from "./Controls"
import Messages from "./Messages"
import StartCall from "./StartCall"

export default function HumeChat({
  accessToken,
  configId,
}: {
  accessToken: string
  configId: string
}) {
  const timeout = useRef<number | null>(null)
  const ref = useRef<ComponentRef<typeof Messages> | null>(null)

  return (
    <div
      className={
        "relative mx-auto flex h-[0px] w-full grow flex-col overflow-hidden"
      }
    >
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
        <Messages ref={ref} />
        <Controls />
        <StartCall configId={configId} accessToken={accessToken} />
      </VoiceProvider>
    </div>
  )
}
