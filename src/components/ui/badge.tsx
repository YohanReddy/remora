import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

const badgeVariants = cva(
  "group/badge inline-flex h-5.5 w-fit shrink-0 items-center justify-center gap-1.5 overflow-hidden rounded-[5px] border border-transparent px-2 py-0.5 font-mono text-[10.5px] font-medium tracking-[0.06em] uppercase whitespace-nowrap transition-all focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "border-primary bg-primary text-primary-foreground [a]:hover:bg-primary/80",
        live:
          "border-[color-mix(in_oklch,var(--live),transparent_65%)] bg-[color-mix(in_oklch,var(--live),transparent_92%)] text-brand",
        premium:
          "border-[color-mix(in_oklch,var(--tint),transparent_55%)] bg-card bg-[radial-gradient(circle,color-mix(in_oklch,var(--tint),transparent_70%)_0.8px,transparent_1.2px)] bg-size-[4px_4px] text-tint-ink",
        secondary:
          "border-border bg-card text-foreground [a]:hover:border-[color-mix(in_oklch,var(--tint),var(--border)_55%)] [a]:hover:text-tint-ink",
        destructive:
          "bg-destructive/10 text-destructive focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:focus-visible:ring-destructive/40 [a]:hover:bg-destructive/20",
        outline:
          "border-border text-muted-foreground [a]:hover:border-[color-mix(in_oklch,var(--tint),var(--border)_55%)] [a]:hover:text-tint-ink",
        ghost:
          "hover:bg-muted hover:text-muted-foreground dark:hover:bg-muted/50",
        link: "text-primary underline-offset-4 decoration-tint hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
