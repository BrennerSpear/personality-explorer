import { useVoice } from "@humeai/voice-react"
import { Phone } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import { toast } from "sonner"
import { Button } from "~/components/ui/button"

export default function StartCall({
  configId,
  accessToken,
}: {
  configId?: string
  accessToken: string
}) {
  const { status, connect } = useVoice()

  return (
    <AnimatePresence>
      {status.value !== "connected" ? (
        <motion.div
          className={
            "absolute inset-0 flex items-center justify-center bg-bg-primary p-4"
          }
          initial="initial"
          animate="enter"
          exit="exit"
          variants={{
            initial: { opacity: 0 },
            enter: { opacity: 1 },
            exit: { opacity: 0 },
          }}
        >
          <AnimatePresence>
            <motion.div
              variants={{
                initial: { scale: 0.5 },
                enter: { scale: 1 },
                exit: { scale: 0.5 },
              }}
            >
              <Button
                className={"z-50 flex items-center gap-1.5 rounded-full"}
                onClick={() => {
                  connect({
                    auth: { type: "accessToken", value: accessToken },
                    configId,
                    // additional options can be added here
                    // like resumedChatGroupId and sessionSettings
                  })
                    .then(() => {})
                    .catch(() => {
                      toast.error("Unable to start call")
                    })
                    .finally(() => {})
                }}
              >
                <span>
                  <Phone
                    className={"size-4 fill-current opacity-50"}
                    strokeWidth={0}
                  />
                </span>
                <span>Start Call</span>
              </Button>
            </motion.div>
          </AnimatePresence>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
