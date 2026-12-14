"use client";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "./ui/select";

/** Radix Select can't hold an empty value, so "no choice" travels as this sentinel. */
const ANY = "__any";

export type Option = { value: string; label: string; disabled?: boolean };

/**
 * shadcn Select for a flat option list. `anyLabel` adds a first "no filter" item that maps to
 * `undefined`. Pass `name` to submit the value with a plain <form>.
 */
export function OptionSelect({
  options,
  value,
  defaultValue,
  onValueChange,
  anyLabel,
  placeholder,
  name,
  disabled,
  size,
  className,
  "aria-label": ariaLabel,
  id,
}: {
  options: Option[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (v: string | undefined) => void;
  anyLabel?: string;
  /** Shown while nothing is picked (when there is no `anyLabel`). */
  placeholder?: string;
  name?: string;
  disabled?: boolean;
  size?: "sm" | "default";
  className?: string;
  "aria-label"?: string;
  id?: string;
}) {
  const wrap = (v: string | undefined) => (v ? v : anyLabel ? ANY : "");
  // Controlled when the caller listens for changes, otherwise a plain form field.
  const state = onValueChange ? { value: wrap(value) } : { defaultValue: wrap(defaultValue) || undefined };
  return (
    <Select name={name} disabled={disabled} {...state} onValueChange={(v) => onValueChange?.(v === ANY ? undefined : v)}>
      <SelectTrigger id={id} size={size} aria-label={ariaLabel} className={className}>
        <SelectValue placeholder={anyLabel ?? placeholder} />
      </SelectTrigger>
      <SelectContent position="popper">
        <SelectGroup>
          {anyLabel && <SelectItem value={ANY}>{anyLabel}</SelectItem>}
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value} disabled={o.disabled}>
              {o.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
