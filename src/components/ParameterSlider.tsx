interface ParameterSliderProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (value: number) => void
  description?: string
  formatValue?: (value: number) => string
}

export function ParameterSlider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  description,
  formatValue = (v) => v.toString(),
}: ParameterSliderProps) {
  const id = `slider-${label.toLowerCase().replace(/\s+/g, "-")}`

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label
          htmlFor={id}
          className="font-medium text-gray-700 text-sm dark:text-gray-300"
        >
          {label}
        </label>
        <span className="font-mono text-gray-500 text-sm dark:text-gray-400">
          {formatValue(value)}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="slider h-2 w-full cursor-pointer appearance-none rounded-lg bg-gray-200 dark:bg-gray-700"
      />
      {description && (
        <p className="text-gray-500 text-xs dark:text-gray-400">
          {description}
        </p>
      )}
    </div>
  )
}
