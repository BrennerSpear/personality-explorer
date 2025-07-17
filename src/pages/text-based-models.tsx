import Head from "next/head"
import Link from "next/link"
import { ThemeToggle } from "~/components/ThemeToggle"
import { api } from "~/utils/api"

export default function Home() {
  const templatesQuery = api.promptLayer.getAllTemplates.useQuery()

  return (
    <>
      <Head>
        <title>AI Companions - Personality Explorer</title>
        <meta
          name="description"
          content="Discover and chat with unique AI companion personalities"
        />
        <link rel="icon" href="/favicon.ico" />
      </Head>
      <main className="min-h-screen bg-gradient-to-b from-bg-secondary to-bg-primary text-text-primary">
        <div className="container mx-auto px-4 py-8">
          <div className="mb-8 flex items-center justify-between">
            <div />
            <ThemeToggle />
          </div>

          {/* Hero Section */}
          <div className="mb-12 text-center">
            <h1 className="mb-4 font-extrabold text-6xl tracking-tight">
              Meet Your AI Companions
            </h1>
            <p className="mx-auto max-w-2xl text-text-secondary text-xl">
              Explore unique AI personalities designed to assist, inspire, and
              accompany you on your journey. Each companion has their own
              expertise and conversational style.
            </p>
          </div>

          {/* Companions Grid */}
          {templatesQuery.isLoading ? (
            <div className="flex h-64 items-center justify-center">
              <p className="text-text-secondary text-xl">
                Discovering companions...
              </p>
            </div>
          ) : templatesQuery.error ? (
            <div className="flex h-64 items-center justify-center">
              <p className="text-error text-xl">Error loading companions</p>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.isArray(templatesQuery.data) &&
              templatesQuery.data.length > 0 ? (
                templatesQuery.data.map((template) => (
                  <Link
                    key={template.id || template.prompt_name}
                    href={`/templates/${encodeURIComponent(template.prompt_name)}`}
                    className="group relative overflow-hidden rounded-2xl bg-bg-surface p-6 shadow-lg transition-all hover:scale-105 hover:shadow-xl"
                  >
                    {/* Avatar */}
                    <div className="mb-4 flex justify-center">
                      <div className="flex h-24 w-24 items-center justify-center rounded-full bg-bg-accent text-5xl shadow-inner">
                        🤖
                      </div>
                    </div>

                    {/* Companion Info */}
                    <h3 className="mb-1 text-center font-bold text-2xl text-text-primary">
                      {template.prompt_name
                        .split("-")
                        .map(
                          (word) =>
                            word.charAt(0).toUpperCase() + word.slice(1),
                        )
                        .join(" ")}
                    </h3>
                    <p className="mb-3 text-center font-medium text-primary-500">
                      AI Companion
                    </p>

                    {/* Tags */}
                    {template.tags && template.tags.length > 0 && (
                      <div className="flex flex-wrap justify-center gap-1">
                        {template.tags.map((tag: string) => (
                          <span
                            key={tag}
                            className="rounded-full bg-primary-600/20 px-3 py-1 font-medium text-primary-400 text-xs"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Hover Effect */}
                    <div className="absolute inset-x-0 bottom-0 flex h-0 items-center justify-center bg-primary-600 text-white transition-all group-hover:h-12">
                      <span className="font-medium">Start Conversation →</span>
                    </div>
                  </Link>
                ))
              ) : (
                <div className="col-span-full flex h-64 items-center justify-center">
                  <p className="text-text-muted text-xl">No companions found</p>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </>
  )
}
