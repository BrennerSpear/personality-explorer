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
        <label htmlFor={id} className="font-medium text-sm text-text-primary">
          {label}
        </label>
        <span className="font-mono text-sm text-text-muted">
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
        className="slider h-2 w-full cursor-pointer appearance-none rounded-lg bg-bg-surface"
      />
      {description && <p className="text-text-muted text-xs">{description}</p>}
    </div>
  )
}
