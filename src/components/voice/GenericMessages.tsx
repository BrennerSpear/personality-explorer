import { AnimatePresence, motion } from "motion/react"
import { type ComponentRef, forwardRef } from "react"
import Expressions from "~/components/hume/Expressions"
import { cn } from "~/utils/hume"
import type { UnifiedMessage } from "./adapters/messageAdapter"
import ThinkingAnimation from "./ThinkingAnimation"

interface GenericMessagesProps {
  messages: UnifiedMessage[]
  showEmotions?: boolean
  className?: string
  isWaitingForResponse?: boolean
  showControls?: boolean
}

const GenericMessages = forwardRef<
  ComponentRef<typeof motion.div>,
  GenericMessagesProps
>(function GenericMessages(
  {
    messages,
    showEmotions = false,
    className,
    isWaitingForResponse = false,
    showControls = true,
  },
  ref,
) {
  return (
    <motion.div
      layoutScroll
      className={cn(
        "grow overflow-auto p-4",
        showControls ? "pt-24" : "pt-4",
        className,
      )}
      ref={ref}
    >
      <motion.div
        className={"mx-auto flex w-full max-w-2xl flex-col gap-4 pb-24"}
      >
        <AnimatePresence mode={"popLayout"}>
          {messages.map((msg) => {
            if (
              msg.type === "user_message" ||
              msg.type === "assistant_message" ||
              msg.type === "thinking"
            ) {
              const isUserMessage = msg.type === "user_message"
              const shouldGrayOut = isUserMessage && isWaitingForResponse

              return (
                <motion.div
                  key={msg.id}
                  className={cn(
                    "w-[80%]",
                    "rounded-xl border border-border-primary bg-bg-surface",
                    isUserMessage ? "ml-auto" : "",
                    shouldGrayOut ? "pointer-events-none opacity-50" : "",
                  )}
                  initial={{
                    opacity: 0,
                    y: 10,
                  }}
                  animate={{
                    opacity: shouldGrayOut ? 0.5 : 1,
                    y: 0,
                  }}
                  exit={{
                    opacity: 0,
                    y: 0,
                  }}
                >
                  <div
                    className={"flex items-center justify-between px-3 pt-4"}
                  >
                    <div
                      className={cn(
                        "font-medium text-xs capitalize leading-none tracking-tight opacity-50",
                      )}
                    >
                      {msg.message.role}
                      {msg.audioTranscript && " (voice)"}
                    </div>
                    <div
                      className={cn(
                        "font-medium text-xs capitalize leading-none tracking-tight opacity-50",
                      )}
                    >
                      {msg.receivedAt.toLocaleTimeString(undefined, {
                        hour: "numeric",
                        minute: "2-digit",
                        second: undefined,
                      })}
                    </div>
                  </div>
                  <div className={"px-3 pb-3"}>
                    {msg.isThinking ? (
                      <ThinkingAnimation />
                    ) : (
                      msg.message.content
                    )}
                  </div>
                  {showEmotions &&
                    msg.models?.prosody?.scores &&
                    !msg.isThinking && (
                      <Expressions values={{ ...msg.models.prosody.scores }} />
                    )}
                </motion.div>
              )
            }

            return null
          })}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  )
})

export default GenericMessages
