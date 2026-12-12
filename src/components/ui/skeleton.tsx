import { cn } from "cn"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("skeleton-print rounded-[3px]", className)}
      {...props}
    />
  )
}

export { Skeleton }
