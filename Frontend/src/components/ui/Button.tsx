import type { ComponentProps } from "react";

const VARIANTS = {
  primary: "bg-petrol-600 text-white hover:bg-petrol-700",
  secondary: "border border-line bg-white text-ink hover:bg-mist",
  danger: "bg-brick-600 text-white hover:bg-brick-700",
  quiet: "text-muted hover:bg-mist hover:text-ink",
};

const SIZES = {
  md: "h-10 px-4",
  sm: "h-8 px-3",
};

interface ButtonStyle {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
}

/** Use directly only for links that should look like buttons. */
export function buttonClass({
  variant = "primary",
  size = "md",
}: ButtonStyle = {}): string {
  return `inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${SIZES[size]}`;
}

export function Button({
  variant,
  size,
  type = "button",
  className = "",
  ...props
}: ComponentProps<"button"> & ButtonStyle) {
  return (
    <button
      type={type}
      className={`${buttonClass({ variant, size })} ${className}`}
      {...props}
    />
  );
}
