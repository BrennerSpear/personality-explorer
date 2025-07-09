import { PromptLayer } from "promptlayer"
import { z } from "zod"
import { env } from "~/env"
import { createTRPCRouter, publicProcedure } from "~/server/api/trpc"

export const promptLayerRouter = createTRPCRouter({
  getAllTemplates: publicProcedure
    .input(
      z
        .object({
          page: z.number().optional(),
          per_page: z.number().optional(),
        })
        .optional(),
    )
    .query(async ({ input }) => {
      const promptLayerClient = new PromptLayer({
        apiKey: env.PROMPTLAYER_API_KEY,
      })

      try {
        const templates = await promptLayerClient.templates.all(input)
        return templates
      } catch (error) {
        console.error("Error fetching templates:", error)
        throw new Error("Failed to fetch templates")
      }
    }),

  getTemplate: publicProcedure
    .input(
      z.object({
        name: z.string(),
        version: z.number().optional(),
        label: z.string().optional(),
        provider: z.string().optional(),
        model: z.string().optional(),
        metadata_filters: z.record(z.string()).optional(),
        input_variables: z.record(z.unknown()).optional(),
      }),
    )
    .query(async ({ input }) => {
      const promptLayerClient = new PromptLayer({
        apiKey: env.PROMPTLAYER_API_KEY,
      })

      try {
        const { name, ...params } = input
        const template = await promptLayerClient.templates.get(name, params)
        return template
      } catch (error) {
        console.error("Error fetching template:", error)
        throw new Error("Failed to fetch template")
      }
    }),

  logRequest: publicProcedure
    .input(
      z.object({
        provider: z.string(),
        model: z.string(),
        request_start_time: z.number(),
        request_end_time: z.number(),
        input: z.union([
          z.object({
            type: z.literal("completion"),
            content: z.array(z.any()),
            input_variables: z.array(z.string()).optional(),
          }),
          z.object({
            type: z.literal("chat"),
            messages: z.array(z.any()),
            input_variables: z.array(z.string()).optional(),
          }),
        ]),
        output: z.union([
          z.object({
            type: z.literal("completion"),
            content: z.array(z.any()),
            input_variables: z.array(z.string()).optional(),
          }),
          z.object({
            type: z.literal("chat"),
            messages: z.array(z.any()),
            input_variables: z.array(z.string()).optional(),
          }),
        ]),
        parameters: z.record(z.unknown()).optional(),
        tags: z.array(z.string()).optional(),
        metadata: z.record(z.string()).optional(),
        prompt_name: z.string().optional(),
        prompt_version_number: z.number().optional(),
        prompt_input_variables: z.record(z.unknown()).optional(),
        input_tokens: z.number().optional(),
        output_tokens: z.number().optional(),
        price: z.number().optional(),
        function_name: z.string().optional(),
        score: z.number().min(0).max(100).optional(),
        prompt_id: z.number().optional(),
      }),
    )
    .mutation(async ({ input }) => {
      const promptLayerClient = new PromptLayer({
        apiKey: env.PROMPTLAYER_API_KEY,
      })

      try {
        const result = await promptLayerClient.logRequest(input)
        return result
      } catch (error) {
        console.error("Error logging request:", error)
        throw new Error("Failed to log request")
      }
    }),

  trackMetadata: publicProcedure
    .input(
      z.object({
        request_id: z.number(),
        metadata: z.record(z.string()),
      }),
    )
    .mutation(async ({ input }) => {
      const promptLayerClient = new PromptLayer({
        apiKey: env.PROMPTLAYER_API_KEY,
      })

      try {
        const result = await promptLayerClient.track.metadata(input)
        return { success: result }
      } catch (error) {
        console.error("Error tracking metadata:", error)
        throw new Error("Failed to track metadata")
      }
    }),

  trackScore: publicProcedure
    .input(
      z.object({
        request_id: z.number(),
        score: z.number().min(0).max(100),
      }),
    )
    .mutation(async ({ input }) => {
      const promptLayerClient = new PromptLayer({
        apiKey: env.PROMPTLAYER_API_KEY,
      })

      try {
        const result = await promptLayerClient.track.score(input)
        return { success: result }
      } catch (error) {
        console.error("Error scoring request:", error)
        throw new Error("Failed to score request")
      }
    }),

  trackPrompt: publicProcedure
    .input(
      z.object({
        request_id: z.number(),
        prompt_name: z.string(),
        prompt_input_variables: z.record(z.unknown()),
        version: z.number().optional(),
        label: z.string().optional(),
      }),
    )
    .mutation(async ({ input }) => {
      const promptLayerClient = new PromptLayer({
        apiKey: env.PROMPTLAYER_API_KEY,
      })

      try {
        const result = await promptLayerClient.track.prompt(input)
        return { success: result }
      } catch (error) {
        console.error("Error tracking prompt:", error)
        throw new Error("Failed to track prompt")
      }
    }),

  trackGroup: publicProcedure
    .input(
      z.object({
        request_id: z.number(),
        group_id: z.number(),
      }),
    )
    .mutation(async ({ input }) => {
      const promptLayerClient = new PromptLayer({
        apiKey: env.PROMPTLAYER_API_KEY,
      })

      try {
        const result = await promptLayerClient.track.group(input)
        return { success: result }
      } catch (error) {
        console.error("Error tracking group:", error)
        throw new Error("Failed to track group")
      }
    }),

  createGroup: publicProcedure.mutation(async () => {
    const promptLayerClient = new PromptLayer({
      apiKey: env.PROMPTLAYER_API_KEY,
    })

    try {
      const groupId = await promptLayerClient.group.create()
      return { groupId }
    } catch (error) {
      console.error("Error creating group:", error)
      throw new Error("Failed to create group")
    }
  }),

  // publishTemplate: publicProcedure
  //   .input(
  //     z.object({
  //       prompt_name: z.string(),
  //       prompt_template: z.union([
  //         z.object({
  //           template: z.string(),
  //         }),
  //         z.object({
  //           messages: z.array(z.any()),
  //         }),
  //       ]),
  //       tags: z.array(z.string()).optional(),
  //       metadata: z.record(z.string()).optional(),
  //       commit_message: z.string().optional(),
  //       release_labels: z.array(z.string()).optional(),
  //       function_call: z.string().optional(),
  //       functions: z.array(z.any()).optional(),
  //       tool_choice: z.string().optional(),
  //       tools: z.array(z.any()).optional(),
  //     }),
  //   )
  //   .mutation(async ({ input }) => {
  //     const promptLayerClient = new PromptLayer({
  //       apiKey: env.PROMPTLAYER_API_KEY,
  //     })

  //     try {
  //       const result = await promptLayerClient.templates.publish(input)
  //       return result
  //     } catch (error) {
  //       console.error("Error publishing template:", error)
  //       throw new Error("Failed to publish template")
  //     }
  //   }),

  runWorkflow: publicProcedure
    .input(
      z.object({
        workflowName: z.string(),
        stream: z.boolean().optional(),
        input_variables: z.record(z.unknown()).optional(),
        metadata: z.record(z.string()).optional(),
        timeout: z.number().optional(),
      }),
    )
    .mutation(async ({ input }) => {
      const promptLayerClient = new PromptLayer({
        apiKey: env.PROMPTLAYER_API_KEY,
      })

      try {
        const result = await promptLayerClient.runWorkflow(input)
        return result
      } catch (error) {
        console.error("Error running workflow:", error)
        throw new Error("Failed to run workflow")
      }
    }),

  run: publicProcedure
    .input(
      z.object({
        promptName: z.string(),
        input_variables: z.record(z.unknown()).optional(),
        provider: z.string().optional(),
        model: z.string().optional(),
        stream: z.boolean().optional(),
        metadata: z.record(z.string()).optional(),
        tags: z.array(z.string()).optional(),
      }),
    )
    .mutation(async ({ input }) => {
      const promptLayerClient = new PromptLayer({
        apiKey: env.PROMPTLAYER_API_KEY,
      })

      try {
        const result = await promptLayerClient.run(input)
        return result
      } catch (error) {
        console.error("Error running prompt:", error)
        throw new Error("Failed to run prompt")
      }
    }),
})
