import Head from "next/head"
import Link from "next/link"
import { useRouter } from "next/router"
import React, { useState } from "react"
import * as HoverCard from "@radix-ui/react-hover-card"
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
  const [showPromptLayerInfo, setShowPromptLayerInfo] = useState(false)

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

          <div className="mb-8">
            <h1 className="mb-2 font-bold text-4xl">{name}</h1>
            <div className="mb-4 space-y-1">
              <p className="text-purple-300 text-xl">
                {templateQuery.data?.metadata?.model?.model_config_display_name || 
                 templateQuery.data?.llm_kwargs?.model || 
                 "Loading..."}
              </p>
              <div className="flex items-center gap-2">
                <HoverCard.Root>
                  <HoverCard.Trigger asChild>
                    <span className="cursor-help text-gray-300 underline decoration-dotted">
                      Character
                    </span>
                  </HoverCard.Trigger>
                  <HoverCard.Portal>
                    <HoverCard.Content 
                      className="w-[450px] max-h-[500px] overflow-y-auto rounded-lg bg-gray-900 p-5 shadow-lg"
                      sideOffset={5}
                    >
                      <div className="space-y-4">
                        <h3 className="font-semibold text-white text-lg">System Prompts</h3>
                        {templateQuery.data?.llm_kwargs?.messages
                          ?.filter((msg: any) => msg.role === "system")
                          ?.map((msg: any, index: number) => (
                            <div key={index} className="rounded-md bg-gray-800 p-3">
                              <p className="whitespace-pre-wrap text-gray-200 text-sm">
                                {msg.content}
                              </p>
                            </div>
                          )) || (
                          <p className="text-gray-400">No system prompts defined</p>
                        )}
                      </div>
                      <HoverCard.Arrow className="fill-gray-900" />
                    </HoverCard.Content>
                  </HoverCard.Portal>
                </HoverCard.Root>
                <span className="text-gray-400">•</span>
                <span className="text-gray-300">
                  Version {templateQuery.data?.version || "1"}
                </span>
              </div>
            </div>
          </div>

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
                <h2 className="mb-4 font-semibold text-2xl">Conversation</h2>

                <div className="space-y-4">
                  <div
                    className="flex flex-col rounded bg-black/50 p-4"
                    style={{ height: "600px" }}
                  >
                    <div className="mb-4 flex-1 overflow-y-auto">
                        {messages.length > 0 && (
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
              </div>

              <div className="rounded-lg bg-white/10 p-6 backdrop-blur">
                <button
                  onClick={() => setShowPromptLayerInfo(!showPromptLayerInfo)}
                  className="mb-4 flex w-full items-center justify-between text-left"
                >
                  <h2 className="font-semibold text-2xl">PromptLayer Info</h2>
                  <span className={`text-2xl transition-transform duration-200 ${showPromptLayerInfo ? 'rotate-90' : ''}`}>
                    {showPromptLayerInfo ? '▼' : '▶'}
                  </span>
                </button>
                {showPromptLayerInfo && (
                  <div className="rounded bg-black/50 p-4">
                    <pre className="overflow-x-auto whitespace-pre-wrap break-words text-xs">
                      {JSON.stringify(templateQuery.data, null, 2)}
                    </pre>
                  </div>
                )}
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
