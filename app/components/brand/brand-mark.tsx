import { cn } from "~/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <img
      src="/app-icon.svg"
      alt=""
      aria-hidden="true"
      className={cn("inline-block size-10 rounded-[0.85rem] shadow-sm", className)}
    />
  );
}
