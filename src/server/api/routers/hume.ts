import { fetchAccessToken } from "hume"
import { createTRPCRouter, publicProcedure } from "~/server/api/trpc"

export const humeRouter = createTRPCRouter({
  getAccessToken: publicProcedure.query(async () => {
    const apiKey = process.env.HUME_API_KEY
    const secretKey = process.env.HUME_SECRET_KEY

    if (!apiKey || !secretKey) {
      throw new Error(
        "Missing required environment variables (HUME_API_KEY or HUME_SECRET_KEY)",
      )
    }

    try {
      const accessToken = await fetchAccessToken({
        apiKey,
        secretKey,
      })

      if (!accessToken) {
        throw new Error("Unable to get access token")
      }

      return { accessToken }
    } catch (error) {
      console.error("Failed to fetch Hume access token:", error)
      throw new Error("Failed to authenticate with Hume")
    }
  }),

  getConfigs: publicProcedure.query(() => {
    // Placeholder for Hume voice configurations
    // You can replace these with your actual config IDs
    return {
      configs: [
        { id: "config-1", name: "Voice 1", configId: "HUME_CONFIG_1" },
        { id: "config-2", name: "Voice 2", configId: "HUME_CONFIG_2" },
        { id: "config-3", name: "Voice 3", configId: "HUME_CONFIG_3" },
      ],
    }
  }),
})
