import * as React from "react";
import { cn } from "@/lib/utils";

function InputGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="input-group"
      className={cn(
        "relative flex items-center rounded-xl border border-slate-200 bg-white shadow-xs focus-within:border-[#8a42c4] focus-within:ring-1 focus-within:ring-[#8a42c4]",
        className
      )}
      {...props}
    />
  );
}

function InputGroupInput({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      data-slot="input-group-input"
      className={cn(
        "flex h-9 w-full bg-transparent px-3 py-1 text-sm outline-none placeholder:text-slate-400 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
}

function InputGroupAddon({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="input-group-addon"
      className={cn(
        "flex items-center justify-center px-2.5 text-slate-400 [&_svg]:size-4",
        className
      )}
      {...props}
    />
  );
}

export { InputGroup, InputGroupInput, InputGroupAddon };
