"use client";

import * as React from "react";
import { cn } from "@auctionreport/ui/lib/utils";
import { X } from "lucide-react";

import {
  Dialog as DialogPrimitive,
  type DialogRootProps,
  type DialogPortalProps,
  type DialogTriggerProps,
  type DialogCloseProps,
  type DialogTitleProps,
  type DialogDescriptionProps,
} from "@base-ui/react/dialog";

function Dialog({ ...props }: DialogRootProps) {
  return <DialogPrimitive.Root {...props} />;
}

function DialogPortal({ ...props }: DialogPortalProps) {
  return <DialogPrimitive.Portal {...props} />;
}

function DialogTrigger({
  className,
  children,
  render,
  ...props
}: DialogTriggerProps & {
  render?: React.ReactElement;
  children?: React.ReactNode;
}) {
  return (
    <DialogPrimitive.Trigger
      className={cn(
        "inline-flex items-center justify-center rounded-lg border border-transparent bg-transparent px-3 py-1.5 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0",
        className,
      )}
      {...props}
      {...(render ? { render } : {})}
    >
      {render ? undefined : children}
    </DialogPrimitive.Trigger>
  );
}

DialogTrigger.displayName = "DialogTrigger";

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Backdrop>) {
  return (
    <DialogPrimitive.Backdrop
      className={cn(
        "fixed inset-0 z-50 bg-foreground/80 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
        className,
      )}
      {...props}
    />
  );
}

DialogOverlay.displayName = "DialogOverlay";

function DialogClose({
  className,
  ...props
}: DialogCloseProps) {
  return (
    <DialogPrimitive.Close
      className={cn(
        "absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-secondary",
        className,
      )}
      {...props}
    >
      <X aria-hidden="true" className="size-4" />
    </DialogPrimitive.Close>
  );
}

DialogClose.displayName = "DialogClose";

function DialogTitle({
  className,
  ...props
}: DialogTitleProps) {
  return (
    <DialogPrimitive.Title
      className={cn("text-title-s font-semibold text-foreground", className)}
      {...props}
    />
  );
}

DialogTitle.displayName = "DialogTitle";

function DialogDescription({
  className,
  ...props
}: DialogDescriptionProps) {
  return (
    <DialogPrimitive.Description
      className={cn("text-body-s text-muted-foreground", className)}
      {...props}
    />
  );
}

DialogDescription.displayName = "DialogDescription";

function DialogContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Viewport> & {
  children?: React.ReactNode;
}) {
  return (
    <DialogPrimitive.Portal>
      <DialogOverlay />
      <DialogPrimitive.Viewport
        className={cn(
          "fixed left-[50%] top-[50%] z-50 grid w-full max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 border border-border bg-background p-6 shadow-lg outline-none sm:rounded-lg sm:p-6",
          className,
        )}
        {...props}
      >
        <DialogPrimitive.Popup className="w-full">{children}</DialogPrimitive.Popup>
      </DialogPrimitive.Viewport>
    </DialogPrimitive.Portal>
  );
}

DialogContent.displayName = "DialogContent";

export {
  Dialog,
  DialogPortal,
  DialogTrigger,
  DialogOverlay,
  DialogClose,
  DialogTitle,
  DialogDescription,
  DialogContent,
};
