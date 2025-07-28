import { useState } from "react"
import { ParameterSlider } from "./ParameterSlider"

export interface ChatParameters {
  temperature: number
  top_p: number
  presence_penalty: number
  frequency_penalty: number
}

interface ChatParameterPanelProps {
  parameters: ChatParameters
  onParametersChange: (parameters: ChatParameters) => void
}

const DEFAULT_PARAMETERS: ChatParameters = {
  temperature: 0.7,
  top_p: 1.0,
  presence_penalty: 0.0,
  frequency_penalty: 0.0,
}

export function ChatParameterPanel({
  parameters,
  onParametersChange,
}: ChatParameterPanelProps) {
  const [isExpanded, setIsExpanded] = useState(false)

  const handleParameterChange = (key: keyof ChatParameters, value: number) => {
    onParametersChange({
      ...parameters,
      [key]: value,
    })
  }

  const resetToDefaults = () => {
    onParametersChange(DEFAULT_PARAMETERS)
  }

  return (
    <div className="rounded-lg border border-gray-200 dark:border-gray-700">
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex w-full items-center justify-between rounded-lg px-4 py-3 text-left transition-colors hover:bg-gray-50 dark:hover:bg-gray-800"
      >
        <span className="font-medium text-gray-900 dark:text-gray-100">
          AI Parameters
        </span>
        <span className="text-gray-500 dark:text-gray-400">
          {isExpanded ? "−" : "+"}
        </span>
      </button>

      {isExpanded && (
        <div className="space-y-4 border-gray-200 border-t px-4 pt-4 pb-4 dark:border-gray-700">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={resetToDefaults}
              className="text-blue-600 text-xs hover:underline dark:text-blue-400"
            >
              Reset to defaults
            </button>
          </div>

          <ParameterSlider
            label="Temperature"
            value={parameters.temperature}
            min={0}
            max={2}
            step={0.1}
            onChange={(value) => handleParameterChange("temperature", value)}
            description="Controls randomness. Higher values make output more random, lower values more focused and deterministic."
            formatValue={(v) => v.toFixed(1)}
          />

          <ParameterSlider
            label="Top P"
            value={parameters.top_p}
            min={0}
            max={1}
            step={0.05}
            onChange={(value) => handleParameterChange("top_p", value)}
            description="Nucleus sampling. Alternative to temperature. Controls diversity by considering only tokens with top P probability mass."
            formatValue={(v) => v.toFixed(2)}
          />

          <ParameterSlider
            label="Presence Penalty"
            value={parameters.presence_penalty}
            min={-2}
            max={2}
            step={0.1}
            onChange={(value) =>
              handleParameterChange("presence_penalty", value)
            }
            description="Positive values penalize new tokens based on whether they appear in the text so far, increasing likelihood to talk about new topics."
            formatValue={(v) => v.toFixed(1)}
          />

          <ParameterSlider
            label="Frequency Penalty"
            value={parameters.frequency_penalty}
            min={-2}
            max={2}
            step={0.1}
            onChange={(value) =>
              handleParameterChange("frequency_penalty", value)
            }
            description="Positive values penalize new tokens based on their existing frequency, decreasing likelihood to repeat the same line verbatim."
            formatValue={(v) => v.toFixed(1)}
          />
        </div>
      )}
    </div>
  )
}
