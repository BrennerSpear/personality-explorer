import { motion } from "motion/react"
import type { CSSProperties } from "react"
import * as R from "remeda"
import {
  expressionColors,
  isExpressionColor,
} from "~/utils/hume/expressionColors"
import { expressionLabels } from "~/utils/hume/expressionLabels"

export default function Expressions({
  values,
}: {
  values: Record<string, number>
}) {
  const top3 = R.pipe(
    values,
    R.entries(),
    R.sortBy(R.pathOr([1], 0)),
    R.reverse(),
    R.take(3),
  )

  return (
    <div className={"grid w-full grid-cols-1 gap-3 p-3 text-xs md:grid-cols-3"}>
      {top3.map(([key, value]) => (
        <div key={key} className={"w-full overflow-hidden"}>
          <div className={"flex items-center justify-between gap-1 pb-1"}>
            <div className={"truncate font-medium tracking-tight"}>
              {expressionLabels[key]}
            </div>
            <div className={"tabular-nums tracking-tight opacity-50"}>
              {value.toFixed(2)}
            </div>
          </div>
          <div
            className={"relative h-1"}
            style={
              {
                "--bg": isExpressionColor(key)
                  ? expressionColors[key]
                  : "var(--bg)",
              } as CSSProperties
            }
          >
            <div
              className={
                "absolute top-0 left-0 size-full rounded-full bg-[var(--bg)] opacity-10"
              }
            />
            <motion.div
              className={
                "absolute top-0 left-0 h-full rounded-full bg-[var(--bg)]"
              }
              initial={{ width: 0 }}
              animate={{
                width: `${R.pipe(
                  value,
                  R.clamp({ min: 0, max: 1 }),
                  (value) => `${value * 100}%`,
                )}`,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}
