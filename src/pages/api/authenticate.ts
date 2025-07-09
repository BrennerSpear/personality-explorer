import { createClient } from "@deepgram/sdk"
import type { NextApiRequest, NextApiResponse } from "next"
import { env } from "~/env"

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" })
  }

  // Set cache control headers to prevent caching
  res.setHeader("Surrogate-Control", "no-store")
  res.setHeader("Cache-Control", "s-maxage=0, stale-while-revalidate")
  res.setHeader("Expires", "0")

  try {
    if (process.env.NODE_ENV === "development") {
      // In development, return the API key directly
      res.status(200).json({
        key: env.DEEPGRAM_API_KEY,
      })
    } else {
      // In production, create a temporary token
      const deepgram = createClient(env.DEEPGRAM_API_KEY)

      const { result: project } = await deepgram.manage.getProjectBalances(
        env.DEEPGRAM_PROJECT_ID || "",
      )

      if (!project) {
        return res.status(400).json({ error: "Cannot find project" })
      }

      const { result: newKey } = await deepgram.manage.createProjectKey(
        env.DEEPGRAM_PROJECT_ID || "",
        {
          comment: "Temporary key for live transcription",
          scopes: ["usage:write"],
          time_to_live_in_seconds: 60,
        },
      )

      res.status(200).json({ ...newKey, url: req.url })
    }
  } catch (error) {
    console.error("Error with Deepgram auth:", error)
    res.status(500).json({
      error: "Failed to authenticate",
      details: error instanceof Error ? error.message : "Unknown error",
    })
  }
}
