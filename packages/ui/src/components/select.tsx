"use client";

import * as React from "react";
import { cn } from "@auctionreport/ui/lib/utils";
import { ChevronDown } from "lucide-react";

import {
  Select as SelectPrimitive,
  type SelectRootProps,
  type SelectTriggerProps,
  type SelectItemProps,
  type SelectValueProps,
  type SelectLabelProps,
  type SelectSeparatorProps,
  type SelectGroupProps,
  type SelectGroupLabelProps,
} from "@base-ui/react/select";

type Value = string | null | undefined;
type Multiple = boolean | undefined;

function Select({
  children,
  ...props
}: SelectRootProps<Value, Multiple>) {
  return <SelectPrimitive.Root {...props}>{children}</SelectPrimitive.Root>;
}

Select.displayName = "Select";

function SelectLabel({
  className,
  ...props
}: SelectLabelProps) {
  return (
    <SelectPrimitive.Label
      className={cn(
        "cursor-default text-xs font-semibold text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}

SelectLabel.displayName = "SelectLabel";

function SelectTrigger({
  className,
  children,
  ...props
}: SelectTriggerProps) {
  return (
    <SelectPrimitive.Trigger
      className={cn(
        "flex w-full items-center justify-between rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:size-4 [&_svg]:text-muted-foreground",
        className,
      )}
      {...props}
    >
      {children}
      <SelectIcon className="ml-2">
        <ChevronDown aria-hidden="true" />
      </SelectIcon>
    </SelectPrimitive.Trigger>
  );
}

SelectTrigger.displayName = "SelectTrigger";

function SelectValue({
  className,
  children,
  ...props
}: SelectValueProps) {
  return (
    <SelectPrimitive.Value
      className={cn(
        "flex w-full items-center justify-between overflow-hidden text-foreground placeholder:text-muted-foreground [&_svg]:size-4 [&_svg]:text-muted-foreground",
        className,
      )}
      {...props}
    >
      {children}
    </SelectPrimitive.Value>
  );
}

SelectValue.displayName = "SelectValue";

function SelectIcon({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Icon>) {
  return (
    <SelectPrimitive.Icon
      className={cn("size-4 opacity-50", className)}
      {...props}
    />
  );
}

SelectIcon.displayName = "SelectIcon";

function SelectContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Portal> & {
  children?: React.ReactNode;
}) {
  return (
    <SelectPrimitive.Portal {...props}>
      <SelectPrimitive.Positioner
        className="outline-hidden z-50"
        sideOffset={4}
        alignItemWithTrigger={false}
      >
        <SelectPrimitive.Popup
          className={cn(
            "min-w-[var(--anchor-width)] origin-[var(--transform-origin)] rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-md outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
            className,
          )}
        >
          <SelectPrimitive.List
            className="relative max-h-[var(--available-height)] overflow-y-auto p-1"
          >
            {children}
          </SelectPrimitive.List>
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  );
}

SelectContent.displayName = "SelectContent";

function SelectItem({
  className,
  children,
  ...props
}: SelectItemProps) {
  return (
    <SelectPrimitive.Item
      className={cn(
        "relative flex cursor-default items-center gap-2 rounded-lg px-2 py-1.5 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
        className,
      )}
      {...props}
    >
      {children}
    </SelectPrimitive.Item>
  );
}

SelectItem.displayName = "SelectItem";

function SelectSeparator({
  className,
  ...props
}: SelectSeparatorProps) {
  return (
    <SelectPrimitive.Separator
      className={cn("-mx-1 h-px bg-border", className)}
      {...props}
    />
  );
}

SelectSeparator.displayName = "SelectSeparator";

function SelectGroup({
  className,
  ...props
}: SelectGroupProps) {
  return (
    <SelectPrimitive.Group
      className={cn("relative flex w-full flex-col gap-1 px-2 py-1", className)}
      {...props}
    />
  );
}

SelectGroup.displayName = "SelectGroup";

function SelectGroupLabel({
  className,
  ...props
}: SelectGroupLabelProps) {
  return (
    <SelectPrimitive.GroupLabel
      className={cn("px-2 py-1.5 text-xs font-semibold text-muted-foreground", className)}
      {...props}
    />
  );
}

SelectGroupLabel.displayName = "SelectGroupLabel";

export {
  Select,
  SelectLabel,
  SelectTrigger,
  SelectValue,
  SelectIcon,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectGroup,
  SelectGroupLabel,
};
