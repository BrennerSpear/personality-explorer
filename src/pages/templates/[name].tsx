import Head from "next/head"
import Link from "next/link"
import { useRouter } from "next/router"
import { useState } from "react"
import { api } from "~/utils/api"

export default function TemplatePage() {
  const router = useRouter()
  const { name } = router.query
  const [selectedVersion, setSelectedVersion] = useState<number | undefined>()
  const [selectedLabel, setSelectedLabel] = useState<string | undefined>()

  const templateQuery = api.promptLayer.getTemplate.useQuery(
    {
      name: name as string,
      version: selectedVersion,
      label: selectedLabel,
    },
    {
      enabled: !!name && typeof name === "string",
    },
  )

  if (!name || typeof name !== "string") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-[#2e026d] to-[#15162c] text-white">
        <p>Loading...</p>
      </div>
    )
  }

  return (
    <>
      <Head>
        <title>{name} - PromptLayer Template</title>
        <meta name="description" content={`Details for ${name} template`} />
        <link rel="icon" href="/favicon.ico" />
      </Head>
      <main className="min-h-screen bg-gradient-to-b from-[#2e026d] to-[#15162c] text-white">
        <div className="container mx-auto px-4 py-8">
          <div className="mb-6">
            <Link
              href="/"
              className="text-purple-400 transition-colors hover:text-purple-300"
            >
              ← Back to Dashboard
            </Link>
          </div>

          <h1 className="mb-8 font-bold text-4xl">{name}</h1>

          {templateQuery.isLoading ? (
            <div className="rounded-lg bg-white/10 p-6 backdrop-blur">
              <p>Loading template details...</p>
            </div>
          ) : templateQuery.error ? (
            <div className="rounded-lg bg-red-900/20 p-6 backdrop-blur">
              <p className="text-red-400">
                Error loading template: {templateQuery.error.message}
              </p>
            </div>
          ) : templateQuery.data ? (
            <div className="grid gap-6">
              <div className="rounded-lg bg-white/10 p-6 backdrop-blur">
                <h2 className="mb-4 font-semibold text-2xl">
                  Template Content
                </h2>
                <div className="rounded bg-black/50 p-4">
                  <pre className="overflow-x-auto text-sm">
                    {typeof templateQuery.data.prompt_template === "string"
                      ? templateQuery.data.prompt_template
                      : JSON.stringify(
                          templateQuery.data.prompt_template,
                          null,
                          2,
                        )}
                  </pre>
                </div>
              </div>

              {templateQuery.data.metadata && (
                <div className="rounded-lg bg-white/10 p-6 backdrop-blur">
                  <h2 className="mb-4 font-semibold text-2xl">Metadata</h2>
                  <div className="space-y-2">
                    {Object.entries(templateQuery.data.metadata).map(
                      ([key, value]) => (
                        <div key={key} className="flex items-start gap-2">
                          <span className="font-medium text-purple-400">
                            {key}:
                          </span>
                          <span className="text-gray-300">{String(value)}</span>
                        </div>
                      ),
                    )}
                  </div>
                </div>
              )}

              {templateQuery.data.tags &&
                templateQuery.data.tags.length > 0 && (
                  <div className="rounded-lg bg-white/10 p-6 backdrop-blur">
                    <h2 className="mb-4 font-semibold text-2xl">Tags</h2>
                    <div className="flex flex-wrap gap-2">
                      {templateQuery.data.tags.map((tag: string) => (
                        <span
                          key={tag}
                          className="rounded-full bg-purple-600/50 px-3 py-1 text-sm"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

              {(templateQuery.data as any).input_variables && (
                <div className="rounded-lg bg-white/10 p-6 backdrop-blur">
                  <h2 className="mb-4 font-semibold text-2xl">
                    Input Variables
                  </h2>
                  <div className="space-y-2">
                    {Object.entries(
                      (templateQuery.data as any).input_variables,
                    ).map(([key, value]) => (
                      <div key={key} className="rounded bg-white/5 p-3">
                        <p className="font-medium">{key}</p>
                        {value !== null && value !== undefined && (
                          <p className="mt-1 text-gray-300 text-sm">
                            {typeof value === "object"
                              ? JSON.stringify(value, null, 2)
                              : String(value)}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-lg bg-white/10 p-6 backdrop-blur">
                <h2 className="mb-4 font-semibold text-2xl">Version Options</h2>
                <div className="flex gap-4">
                  <div>
                    <label className="mb-2 block font-medium text-sm">
                      Version Number
                    </label>
                    <input
                      type="number"
                      placeholder="Latest"
                      value={selectedVersion || ""}
                      onChange={(e) =>
                        setSelectedVersion(
                          e.target.value ? Number(e.target.value) : undefined,
                        )
                      }
                      className="rounded bg-white/20 px-3 py-2 text-white placeholder-gray-400"
                    />
                  </div>
                  <div>
                    <label className="mb-2 block font-medium text-sm">
                      Label
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. production"
                      value={selectedLabel || ""}
                      onChange={(e) =>
                        setSelectedLabel(e.target.value || undefined)
                      }
                      className="rounded bg-white/20 px-3 py-2 text-white placeholder-gray-400"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      onClick={() => templateQuery.refetch()}
                      type="button"
                      className="rounded bg-purple-600 px-4 py-2 font-medium transition-colors hover:bg-purple-700"
                    >
                      Load Version
                    </button>
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-white/10 p-6 backdrop-blur">
                <h2 className="mb-4 font-semibold text-2xl">Raw Response</h2>
                <div className="rounded bg-black/50 p-4">
                  <pre className="overflow-x-auto text-xs">
                    {JSON.stringify(templateQuery.data, null, 2)}
                  </pre>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-lg bg-white/10 p-6 backdrop-blur">
              <p className="text-gray-400">No template data available</p>
            </div>
          )}
        </div>
      </main>
    </>
  )
}
