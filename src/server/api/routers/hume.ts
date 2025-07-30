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
      }),
    )
    .query(async ({ input }) => {
      const apiKey = process.env.HUME_API_KEY

      if (!apiKey) {
        throw new Error("Missing HUME_API_KEY environment variable")
      }

      try {
        // Use the list-configs endpoint to get the latest version
        const url = `https://api.hume.ai/v0/evi/configs/${input.configId}?restrict_to_most_recent=true&page_size=1`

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

        const listResponse = await response.json()

        // Extract the first (and only) config from the paginated response
        if (listResponse.configs_page?.length > 0) {
          return listResponse.configs_page[0]
        } else {
          throw new Error(`Config not found: ${input.configId}`)
        }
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
