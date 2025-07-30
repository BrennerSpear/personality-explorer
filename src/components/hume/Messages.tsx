import { useVoice } from "@humeai/voice-react"
import { AnimatePresence, motion } from "motion/react"
import { type ComponentRef, forwardRef } from "react"
import { cn } from "~/utils/hume"
import Expressions from "./Expressions"

const Messages = forwardRef<
  ComponentRef<typeof motion.div>,
  Record<never, never>
>(function Messages(_, ref) {
  const { messages } = useVoice()

  return (
    <motion.div
      layoutScroll
      className={"grow overflow-auto p-4 pt-24"}
      ref={ref}
    >
      <motion.div
        className={"mx-auto flex w-full max-w-2xl flex-col gap-4 pb-24"}
      >
        <AnimatePresence mode={"popLayout"}>
          {messages.map((msg, index) => {
            if (
              msg.type === "user_message" ||
              msg.type === "assistant_message"
            ) {
              return (
                <motion.div
                  key={msg.type + index}
                  className={cn(
                    "w-[80%]",
                    "bg-card",
                    "rounded-xl border border-border",
                    msg.type === "user_message" ? "ml-auto" : "",
                  )}
                  initial={{
                    opacity: 0,
                    y: 10,
                  }}
                  animate={{
                    opacity: 1,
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
                  <div className={"px-3 pb-3"}>{msg.message.content}</div>
                  <Expressions values={{ ...msg.models.prosody?.scores }} />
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

export default Messages
