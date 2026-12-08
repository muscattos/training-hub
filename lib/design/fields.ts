/**
 * Class strings for native <select> and <textarea>, matching components/ui/input.tsx: inset background,
 * 40 px tall on phones (36 px from sm), 16 px text on phones so iOS does not zoom into the field.
 */
const FIELD =
  "border-input bg-background/70 dark:bg-background/60 rounded-md border text-base transition-[border-color,box-shadow] duration-150 outline-none focus-visible:border-ring focus-visible:ring-ring/30 focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50 md:text-sm";

export const SELECT_CLASS = `${FIELD} h-10 min-w-0 px-2.5 sm:h-9`;
export const TEXTAREA_CLASS = `${FIELD} w-full px-3 py-2 placeholder:text-muted-foreground/80`;
