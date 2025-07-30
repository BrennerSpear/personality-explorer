import { useVoice } from "@humeai/voice-react"
import { Mic, MicOff, Phone } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import { Button } from "~/components/ui/button"
import { Toggle } from "~/components/ui/toggle"
import { cn } from "~/utils/hume"
import MicFFT from "./MicFFT"

export default function Controls() {
  const { disconnect, status, isMuted, unmute, mute, micFft } = useVoice()

  return (
    <div
      className={cn(
        "absolute bottom-0 left-0 flex w-full items-center justify-center p-4 pb-6",
        "bg-gradient-to-t from-bg-surface via-bg-surface/90 to-transparent",
      )}
    >
      <AnimatePresence>
        {status.value === "connected" ? (
          <motion.div
            initial={{
              y: "100%",
              opacity: 0,
            }}
            animate={{
              y: 0,
              opacity: 1,
            }}
            exit={{
              y: "100%",
              opacity: 0,
            }}
            className={
              "flex items-center gap-4 rounded-full border border-border-primary/50 bg-bg-surface p-4"
            }
          >
            <Toggle
              className={"rounded-full"}
              pressed={!isMuted}
              onPressedChange={() => {
                if (isMuted) {
                  unmute()
                } else {
                  mute()
                }
              }}
            >
              {isMuted ? (
                <MicOff className={"size-4"} />
              ) : (
                <Mic className={"size-4"} />
              )}
            </Toggle>

            <div className={"relative grid h-8 w-48 shrink grow-0"}>
              <MicFFT fft={micFft} className={"fill-current"} />
            </div>

            <Button
              className={"flex items-center gap-1 rounded-full"}
              onClick={() => {
                disconnect()
              }}
              variant={"destructive"}
            >
              <span>
                <Phone
                  className={"size-4 fill-current opacity-50"}
                  strokeWidth={0}
                />
              </span>
              <span>End Call</span>
            </Button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
