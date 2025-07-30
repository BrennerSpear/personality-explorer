import { fetchAccessToken } from "hume"
import { z } from "zod"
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

  getConfigById: publicProcedure
    .input(
      z.object({
        configId: z.string(),
        version: z.number().optional(),
      }),
    )
    .query(async ({ input }) => {
      const apiKey = process.env.HUME_API_KEY

      if (!apiKey) {
        throw new Error("Missing HUME_API_KEY environment variable")
      }

      try {
        // Use version 1 as default if not specified
        const version = input.version ?? 1
        const url = `https://api.hume.ai/v0/evi/configs/${input.configId}/version/${version}`

        const response = await fetch(url, {
          method: "GET",
          headers: {
            "X-Hume-Api-Key": apiKey,
            "Content-Type": "application/json",
          },
        })

        if (!response.ok) {
          const errorText = await response.text()
          throw new Error(
            `Hume API error: ${response.status} ${response.statusText} - ${errorText}`,
          )
        }

        const configData = await response.json()
        return configData
      } catch (error) {
        console.error("Failed to fetch Hume config:", error)
        throw new Error(
          `Failed to retrieve config: ${error instanceof Error ? error.message : "Unknown error"}`,
        )
      }
    }),

  listConfigs: publicProcedure.query(async () => {
    const apiKey = process.env.HUME_API_KEY

    if (!apiKey) {
      throw new Error("Missing HUME_API_KEY environment variable")
    }

    try {
      const url = "https://api.hume.ai/v0/evi/configs"

      const response = await fetch(url, {
        method: "GET",
        headers: {
          "X-Hume-Api-Key": apiKey,
          "Content-Type": "application/json",
        },
      })

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(
          `Hume API error: ${response.status} ${response.statusText} - ${errorText}`,
        )
      }

      const configsData = await response.json()
      return configsData
    } catch (error) {
      console.error("Failed to fetch Hume configs:", error)
      throw new Error(
        `Failed to retrieve configs: ${error instanceof Error ? error.message : "Unknown error"}`,
      )
    }
  }),
})
