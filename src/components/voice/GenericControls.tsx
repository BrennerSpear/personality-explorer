import { Mic, MicOff, Phone, Play } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import MicFFT from "~/components/hume/MicFFT"
import { Button } from "~/components/ui/button"
import { Toggle } from "~/components/ui/toggle"
import { cn } from "~/utils/hume"
import type { UnifiedVoiceControls } from "./adapters/controlAdapter"

interface GenericControlsProps {
  controls: UnifiedVoiceControls
  showMicFFT?: boolean
  className?: string
  isWaitingForResponse?: boolean
  provider?: "hume" | "qwen"
}

export default function GenericControls({
  controls,
  showMicFFT = true,
  className,
  isWaitingForResponse = false,
  provider = "qwen",
}: GenericControlsProps) {
  const {
    isConnected,
    isConnecting,
    isRecording,
    isMuted,
    isPlaying,
    micFft,
    connect,
    disconnect,
    mute,
    unmute,
  } = controls

  return (
    <div
      className={cn(
        "absolute bottom-0 left-0 flex w-full items-center justify-center p-4 pb-6",
        "bg-gradient-to-t from-bg-surface via-bg-surface/90 to-transparent",
        className,
      )}
    >
      <AnimatePresence>
        {isConnected ? (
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

            {showMicFFT && (
              <div className={"relative grid h-8 w-48 shrink grow-0"}>
                <MicFFT fft={micFft || []} className={"fill-current"} />
              </div>
            )}

            {isPlaying && (
              <div className="flex items-center gap-2 text-sm text-warning">
                <Play className="size-4 animate-pulse" />
                <span>Playing</span>
              </div>
            )}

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
              <span>Stop Session</span>
            </Button>
          </motion.div>
        ) : (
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
            className="flex flex-col items-center gap-4"
          >
            <Button
              className={"z-50 flex items-center gap-1.5 rounded-full"}
              onClick={() => {
                connect().catch(() => {
                  // Error handling could be added here
                })
              }}
              disabled={isConnecting || isPlaying || isWaitingForResponse}
              variant={isRecording ? "destructive" : "default"}
            >
              <span>
                {isRecording ? (
                  <Mic className="size-4 fill-current" strokeWidth={0} />
                ) : (
                  <Phone
                    className="size-4 fill-current opacity-50"
                    strokeWidth={0}
                  />
                )}
              </span>
              <span>
                {isConnecting
                  ? "Connecting..."
                  : isRecording
                    ? "Finish Recording"
                    : isPlaying
                      ? "Start Recording"
                      : isWaitingForResponse
                        ? "Processing..."
                        : provider === "hume"
                          ? "Start Call"
                          : "Record a Message"}
              </span>
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
