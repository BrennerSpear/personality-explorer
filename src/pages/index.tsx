import Head from "next/head"
import Link from "next/link"
import { api } from "~/utils/api"

export default function Home() {
  const templatesQuery = api.promptLayer.getAllTemplates.useQuery()
  const createGroupMutation = api.promptLayer.createGroup.useMutation()

  const handleCreateGroup = async () => {
    try {
      const result = await createGroupMutation.mutateAsync()
      console.log("Created group with ID:", result.groupId)
    } catch (error) {
      console.error("Failed to create group:", error)
    }
  }

  return (
    <>
      <Head>
        <title>PromptLayer Dashboard</title>
        <meta name="description" content="PromptLayer Integration Example" />
        <link rel="icon" href="/favicon.ico" />
      </Head>
      <main className="flex min-h-screen flex-col bg-gradient-to-b from-[#2e026d] to-[#15162c] text-white">
        <div className="container mx-auto px-4 py-16">
          <h1 className="mb-8 font-extrabold text-5xl tracking-tight">
            PromptLayer Dashboard
          </h1>

          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-lg bg-white/10 p-6 backdrop-blur">
              <h2 className="mb-4 font-bold text-2xl">Templates</h2>
              {templatesQuery.isLoading ? (
                <p>Loading templates...</p>
              ) : templatesQuery.error ? (
                <p className="text-red-400">Error loading templates</p>
              ) : (
                <div className="space-y-2">
                  {Array.isArray(templatesQuery.data) &&
                  templatesQuery.data.length > 0 ? (
                    templatesQuery.data.map((template: any) => (
                      <Link
                        key={template.id || template.prompt_name}
                        href={`/templates/${encodeURIComponent(template.prompt_name)}`}
                        className="block rounded bg-white/5 p-3 transition-colors hover:bg-white/10"
                      >
                        <p className="font-semibold">{template.prompt_name}</p>
                        {template.version_number && (
                          <p className="text-gray-300 text-sm">
                            Version: {template.version_number}
                          </p>
                        )}
                        {template.tags?.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {template.tags.map((tag: string) => (
                              <span
                                key={tag}
                                className="rounded bg-purple-600/50 px-2 py-0.5 text-xs"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </Link>
                    ))
                  ) : (
                    <p className="text-gray-400">No templates found</p>
                  )}
                </div>
              )}
            </div>

            <div className="rounded-lg bg-white/10 p-6 backdrop-blur">
              <h2 className="mb-4 font-bold text-2xl">
                Available API Endpoints
              </h2>
              <div className="space-y-3 text-sm">
                <div className="rounded bg-white/5 p-3">
                  <p className="font-semibold text-purple-400">Templates</p>
                  <ul className="mt-1 space-y-1 text-gray-300">
                    <li>• Get all templates</li>
                    <li>• Get specific template</li>
                    <li>• Publish new template</li>
                  </ul>
                </div>
                <div className="rounded bg-white/5 p-3">
                  <p className="font-semibold text-purple-400">
                    Request Tracking
                  </p>
                  <ul className="mt-1 space-y-1 text-gray-300">
                    <li>• Log requests</li>
                    <li>• Track metadata</li>
                    <li>• Score requests</li>
                    <li>• Associate with prompts</li>
                  </ul>
                </div>
                <div className="rounded bg-white/5 p-3">
                  <p className="font-semibold text-purple-400">
                    Groups & Workflows
                  </p>
                  <ul className="mt-1 space-y-1 text-gray-300">
                    <li>• Create groups</li>
                    <li>• Track group associations</li>
                    <li>• Run workflows</li>
                  </ul>
                </div>
                <div className="rounded bg-white/5 p-3">
                  <p className="font-semibold text-purple-400">Execution</p>
                  <ul className="mt-1 space-y-1 text-gray-300">
                    <li>• Run prompts with variables</li>
                    <li>• Stream responses</li>
                    <li>• Specify providers/models</li>
                  </ul>
                </div>
              </div>
            </div>

            <div className="rounded-lg bg-white/10 p-6 backdrop-blur">
              <h2 className="mb-4 font-bold text-2xl">Quick Actions</h2>
              <div className="space-y-3">
                <button
                  onClick={handleCreateGroup}
                  disabled={createGroupMutation.isPending}
                  type="button"
                  className="w-full rounded bg-purple-600 px-4 py-2 font-semibold transition hover:bg-purple-700 disabled:opacity-50"
                >
                  {createGroupMutation.isPending
                    ? "Creating..."
                    : "Create New Group"}
                </button>
                {createGroupMutation.isSuccess && createGroupMutation.data && (
                  <p className="text-green-400 text-sm">
                    Created group ID: {createGroupMutation.data.groupId}
                  </p>
                )}
                {createGroupMutation.isError && (
                  <p className="text-red-400 text-sm">Failed to create group</p>
                )}
              </div>
            </div>

            <div className="rounded-lg bg-white/10 p-6 backdrop-blur md:col-span-2 lg:col-span-3">
              <h2 className="mb-4 font-bold text-2xl">Example Usage</h2>
              <pre className="overflow-x-auto rounded bg-black/50 p-4 text-sm">
                {`// Get a template
const template = await api.promptLayer.getTemplate.query({ 
  name: "personality-quiz" 
});

// Log a request
const log = await api.promptLayer.logRequest.mutate({
  provider: "openai",
  model: "gpt-4",
  input: "Tell me about personality types",
  output: "There are several personality frameworks...",
  request_start_time: Date.now(),
  request_end_time: Date.now() + 1000,
  tags: ["personality", "quiz"]
});

// Run a prompt
const result = await api.promptLayer.run.mutate({
  promptName: "personality-analyzer",
  input_variables: {
    user_response: "I enjoy spending time alone..."
  },
  model: "gpt-4"
});`}
              </pre>
            </div>
          </div>
        </div>
      </main>
    </>
  )
}
