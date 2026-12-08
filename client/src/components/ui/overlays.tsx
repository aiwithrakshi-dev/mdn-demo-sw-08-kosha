/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import * as DialogPrimitive from '@radix-ui/react-dialog';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import * as CheckboxPrimitive from '@radix-ui/react-checkbox';
import { Check, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;

export function DialogContent({ children, title, description, size = 'md', footer }: { children: ReactNode; title: string; description?: string; size?: 'sm' | 'md' | 'lg'; footer?: ReactNode }) {
  const width = size === 'sm' ? 'max-w-[480px]' : size === 'lg' ? 'max-w-[800px]' : 'max-w-[640px]';
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/35 data-[state=open]:animate-fade-in" />
      <DialogPrimitive.Content className={cn('fixed left-1/2 top-1/2 z-50 flex max-h-[90vh] w-[calc(100vw-32px)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-xl border border-line bg-surface shadow-2', width)}>
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
          <div>
            <DialogPrimitive.Title className="text-h2 text-ink">{title}</DialogPrimitive.Title>
            {description ? <DialogPrimitive.Description className="mt-1 text-body-sm text-ink-2">{description}</DialogPrimitive.Description> : null}
          </div>
          <DialogPrimitive.Close className="rounded-sm p-1 text-ink-2 hover:bg-surface-2 hover:text-ink" aria-label="Close dialog">
            <X className="h-5 w-5" />
          </DialogPrimitive.Close>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer ? <div className="flex flex-wrap justify-end gap-2 border-t border-line px-6 py-4">{footer}</div> : null}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function Sheet({ open, onOpenChange, title, children, side = 'right' }: { open: boolean; onOpenChange: (v: boolean) => void; title: string; children: ReactNode; side?: 'right' | 'left' | 'bottom' }) {
  const position =
    side === 'right' ? 'right-0 top-0 h-full w-[min(92vw,420px)] border-l' : side === 'left' ? 'left-0 top-0 h-full w-[min(92vw,340px)] border-r' : 'bottom-0 left-0 w-full max-h-[85vh] rounded-t-xl border-t';
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/35" />
        <DialogPrimitive.Content className={cn('fixed z-50 flex flex-col overflow-y-auto border-line bg-surface shadow-2', position)}>
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <DialogPrimitive.Title className="text-h3 text-ink">{title}</DialogPrimitive.Title>
            <DialogPrimitive.Close className="rounded-sm p-1 text-ink-2 hover:bg-surface-2" aria-label="Close panel">
              <X className="h-5 w-5" />
            </DialogPrimitive.Close>
          </div>
          <div className="flex-1 px-4 py-4">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export const Tabs = TabsPrimitive.Root;

export function TabsList({ children }: { children: ReactNode }) {
  return <TabsPrimitive.List className="flex gap-1 overflow-x-auto border-b border-line">{children}</TabsPrimitive.List>;
}

export function TabsTrigger({ value, children }: { value: string; children: ReactNode }) {
  return (
    <TabsPrimitive.Trigger
      value={value}
      className="whitespace-nowrap border-b-2 border-transparent px-3 py-2 text-body-sm font-semibold text-ink-2 hover:text-ink data-[state=active]:border-primary data-[state=active]:text-ink"
    >
      {children}
    </TabsPrimitive.Trigger>
  );
}

export function TabsContent({ value, children, className }: { value: string; children: ReactNode; className?: string }) {
  return <TabsPrimitive.Content value={value} className={cn('pt-4 focus-visible:outline-none', className)}>{children}</TabsPrimitive.Content>;
}

export function Tooltip({ content, children, side = 'top' }: { content: string; children: ReactNode; side?: 'top' | 'right' | 'bottom' | 'left' }) {
  return (
    <TooltipPrimitive.Provider delayDuration={200}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content side={side} sideOffset={6} className="z-[60] max-w-[260px] rounded-md border border-line bg-surface px-2 py-1 text-body-sm text-ink shadow-1">
            {content}
            <TooltipPrimitive.Arrow className="fill-line" />
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}

export const Popover = PopoverPrimitive.Root;
export const PopoverTrigger = PopoverPrimitive.Trigger;
export function PopoverContent({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content sideOffset={6} className={cn('z-[60] rounded-lg border border-line bg-surface p-3 shadow-1', className)}>
        {children}
      </PopoverPrimitive.Content>
    </PopoverPrimitive.Portal>
  );
}

export function Switch({ checked, onCheckedChange, label, id, srOnly }: { checked: boolean; onCheckedChange: (v: boolean) => void; label: string; id?: string; srOnly?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <SwitchPrimitive.Root
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        className="relative h-6 w-10 shrink-0 rounded-full border border-line bg-surface-2 data-[state=checked]:border-primary data-[state=checked]:bg-primary"
      >
        <SwitchPrimitive.Thumb className="block h-4 w-4 translate-x-1 rounded-full bg-surface shadow-1 transition-transform data-[state=checked]:translate-x-5 data-[state=checked]:bg-on-primary" />
      </SwitchPrimitive.Root>
      <label htmlFor={id} className={srOnly ? 'sr-only' : 'text-body-sm text-ink'}>{label}</label>
    </div>
  );
}

export function Checkbox({ checked, onCheckedChange, label, id, srOnly }: { checked: boolean; onCheckedChange: (v: boolean) => void; label: string; id: string; srOnly?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <CheckboxPrimitive.Root
        id={id}
        checked={checked}
        onCheckedChange={(v) => onCheckedChange(v === true)}
        className="flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border border-line bg-surface data-[state=checked]:border-primary data-[state=checked]:bg-primary"
      >
        <CheckboxPrimitive.Indicator>
          <Check className="h-3 w-3 text-on-primary" />
        </CheckboxPrimitive.Indicator>
      </CheckboxPrimitive.Root>
      <label htmlFor={id} className={srOnly ? 'sr-only' : 'text-body-sm text-ink'}>{label}</label>
    </div>
  );
}
