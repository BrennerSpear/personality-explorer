import { z } from "zod"
import { createTRPCRouter, publicProcedure } from "~/server/api/trpc"
import { addMessageToConversation, getOrCreateConversation } from "~/utils/kv"

export const conversationRouter = createTRPCRouter({
  getOrCreate: publicProcedure
    .input(
      z.object({
        conversationId: z.string(),
      }),
    )
    .query(async ({ input }) => {
      return await getOrCreateConversation(input.conversationId)
    }),

  addMessage: publicProcedure
    .input(
      z.object({
        conversationId: z.string(),
        message: z.object({
          type: z.enum(["user", "assistant"]),
          content: z.string(),
          audioTranscript: z.boolean().optional(),
        }),
      }),
    )
    .mutation(async ({ input }) => {
      return await addMessageToConversation(input.conversationId, input.message)
    }),
})
