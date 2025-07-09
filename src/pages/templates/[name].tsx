import Head from "next/head"
import Link from "next/link"
import { useRouter } from "next/router"
import React, { useState } from "react"
import { api } from "~/utils/api"

interface Message {
  role: "user" | "assistant" | "system"
  content: string
}

export default function TemplatePage() {
  const router = useRouter()
  const { name } = router.query
  const [selectedVersion, setSelectedVersion] = useState<number | undefined>()
  const [selectedLabel, setSelectedLabel] = useState<string | undefined>()
  const [messages, setMessages] = useState<Message[]>([])
  const [inputMessage, setInputMessage] = useState("")
  const [selectedModel, setSelectedModel] = useState<string | undefined>()
  const [inputVariables, setInputVariables] = useState<Record<string, string>>(
    {},
  )
  const [showChat, setShowChat] = useState(false)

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

  const modelsQuery = api.chat.getAvailableModels.useQuery()
  const sendMessageMutation = api.chat.sendMessage.useMutation()

  // Set default model from template data
  React.useEffect(() => {
    if (templateQuery.data?.llm_kwargs?.model && !selectedModel) {
      setSelectedModel(templateQuery.data.llm_kwargs.model)
    }
  }, [templateQuery.data, selectedModel])

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || !templateQuery.data) return

    const newMessage: Message = {
      role: "user",
      content: inputMessage,
    }

    setMessages((prev) => [...prev, newMessage])
    setInputMessage("")

    try {
      // Get system messages from template
      const systemMessages = templateQuery.data.llm_kwargs?.messages?.filter(
        (msg: any) => msg.role === "system"
      ) || []
      
      const result = await sendMessageMutation.mutateAsync({
        messages: [...messages, newMessage],
        model: selectedModel || "anthropic/claude-3-haiku",
        systemMessages,
        inputVariables,
      })

      const assistantMessage: Message = {
        role: "assistant",
        content: result.content,
      }

      setMessages((prev) => [...prev, assistantMessage])
    } catch (error) {
      console.error("Error sending message:", error)
      const errorMessage: Message = {
        role: "assistant",
        content: "Sorry, I encountered an error processing your message.",
      }
      setMessages((prev) => [...prev, errorMessage])
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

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
                  <pre className="overflow-x-auto whitespace-pre-wrap break-words text-sm">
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
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="font-semibold text-2xl">AI Conversation</h2>
                  <button
                    onClick={() => setShowChat(!showChat)}
                    type="button"
                    className="rounded bg-purple-600 px-4 py-2 font-medium transition-colors hover:bg-purple-700"
                  >
                    {showChat ? "Hide Chat" : "Start Chat"}
                  </button>
                </div>

                {showChat && (
                  <div className="space-y-4">
                    <div className="mb-4">
                      <label className="mb-2 block font-medium text-sm">
                        Model
                      </label>
                      <div className="rounded bg-white/20 px-3 py-2 text-white">
                        {templateQuery.data?.metadata?.model?.model_config_display_name || 
                         templateQuery.data?.llm_kwargs?.model || 
                         "Loading..."}
                      </div>
                    </div>

                    <div>
                      <label className="mb-2 block font-medium text-sm">
                        Template Variables
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {Object.keys(inputVariables).length === 0 ? (
                          <div className="col-span-2">
                            <input
                              type="text"
                              placeholder="Variable name (e.g., name)"
                              onKeyPress={(e) => {
                                if (e.key === "Enter") {
                                  const target = e.target as HTMLInputElement
                                  const key = target.value.trim()
                                  if (key) {
                                    setInputVariables((prev) => ({
                                      ...prev,
                                      [key]: "",
                                    }))
                                    target.value = ""
                                  }
                                }
                              }}
                              className="w-full rounded bg-white/20 px-3 py-2 text-white placeholder-gray-400"
                            />
                            <p className="mt-1 text-gray-400 text-xs">
                              Press Enter to add a variable
                            </p>
                          </div>
                        ) : (
                          Object.entries(inputVariables).map(([key, value]) => (
                            <div key={key} className="flex gap-2">
                              <label className="flex-1">
                                <span className="block text-gray-400 text-xs">
                                  {key}
                                </span>
                                <input
                                  type="text"
                                  value={value}
                                  onChange={(e) =>
                                    setInputVariables((prev) => ({
                                      ...prev,
                                      [key]: e.target.value,
                                    }))
                                  }
                                  className="w-full rounded bg-white/20 px-3 py-2 text-white placeholder-gray-400"
                                  placeholder={`Value for ${key}`}
                                />
                              </label>
                              <button
                                onClick={() =>
                                  setInputVariables((prev) => {
                                    const newVars = { ...prev }
                                    delete newVars[key]
                                    return newVars
                                  })
                                }
                                type="button"
                                className="mt-5 rounded bg-red-600/50 px-2 py-1 text-xs hover:bg-red-600"
                              >
                                ×
                              </button>
                            </div>
                          ))
                        )}
                        {Object.keys(inputVariables).length > 0 && (
                          <button
                            onClick={() => {
                              const key = prompt("Enter variable name:")
                              if (key?.trim()) {
                                setInputVariables((prev) => ({
                                  ...prev,
                                  [key.trim()]: "",
                                }))
                              }
                            }}
                            type="button"
                            className="rounded bg-green-600/50 px-3 py-2 text-sm hover:bg-green-600"
                          >
                            + Add Variable
                          </button>
                        )}
                      </div>
                    </div>

                    <div
                      className="rounded bg-black/50 p-4"
                      style={{ height: "400px" }}
                    >
                      <div className="mb-4 h-80 overflow-y-auto">
                        {messages.length === 0 ? (
                          <div className="flex h-full items-center justify-center text-gray-400">
                            Start a conversation using the prompt template
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {messages.map((message, index) => (
                              <div
                                key={index}
                                className={`flex ${
                                  message.role === "user"
                                    ? "justify-end"
                                    : "justify-start"
                                }`}
                              >
                                <div
                                  className={`max-w-xs rounded-lg p-3 ${
                                    message.role === "user"
                                      ? "bg-purple-600 text-white"
                                      : "bg-gray-700 text-gray-100"
                                  }`}
                                >
                                  <p className="text-sm">{message.content}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={inputMessage}
                          onChange={(e) => setInputMessage(e.target.value)}
                          onKeyPress={handleKeyPress}
                          placeholder="Type your message..."
                          disabled={sendMessageMutation.isPending}
                          className="flex-1 rounded bg-white/20 px-3 py-2 text-white placeholder-gray-400 disabled:opacity-50"
                        />
                        <button
                          onClick={handleSendMessage}
                          disabled={
                            !inputMessage.trim() ||
                            sendMessageMutation.isPending
                          }
                          type="button"
                          className="rounded bg-purple-600 px-4 py-2 font-medium transition-colors hover:bg-purple-700 disabled:opacity-50"
                        >
                          {sendMessageMutation.isPending ? "..." : "Send"}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded-lg bg-white/10 p-6 backdrop-blur">
                <h2 className="mb-4 font-semibold text-2xl">Raw Response</h2>
                <div className="rounded bg-black/50 p-4">
                  <pre className="overflow-x-auto whitespace-pre-wrap break-words text-xs">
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
