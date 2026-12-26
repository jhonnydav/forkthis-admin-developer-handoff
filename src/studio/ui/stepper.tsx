
import { createContext, useContext } from "react";
import { Check } from "@/theme/AdminGlyphs";

type Orientation = "horizontal" | "vertical";

interface StepperContextValue {
  value: number;
  onValueChange?: (step: number) => void;
  orientation: Orientation;
}

const StepperContext = createContext<StepperContextValue>({
  value: 1,
  orientation: "horizontal",
});

interface StepperItemContextValue {
  step: number;
  state: "completed" | "active" | "inactive";
}

const StepperItemContext = createContext<StepperItemContextValue>({
  step: 1,
  state: "inactive",
});

export function Stepper({
  value,
  onValueChange,
  orientation = "horizontal",
  className = "",
  children,
}: {
  value: number;
  onValueChange?: (step: number) => void;
  orientation?: Orientation;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <StepperContext.Provider value={{ value, onValueChange, orientation }}>
      <div
        role="list"
        data-orientation={orientation}
        className={`flex ${
          orientation === "vertical"
            ? "flex-col gap-1"
            : "flex-row items-center justify-between gap-2"
        } ${className}`}
      >
        {children}
      </div>
    </StepperContext.Provider>
  );
}

export function StepperItem({
  step,
  className = "",
  children,
}: {
  step: number;
  className?: string;
  children: React.ReactNode;
}) {
  const { value, orientation } = useContext(StepperContext);
  const state: "completed" | "active" | "inactive" =
    value > step ? "completed" : value === step ? "active" : "inactive";

  return (
    <StepperItemContext.Provider value={{ step, state }}>
      <div
        role="listitem"
        data-state={state}
        aria-current={state === "active" ? "step" : undefined}
        className={`group/step flex ${
          orientation === "vertical"
            ? "flex-col"
            : "items-center flex-1 last:flex-none"
        } ${className}`}
      >
        {children}
      </div>
    </StepperItemContext.Provider>
  );
}

export function StepperTrigger({
  className = "",
  children,
  onClick,
}: {
  className?: string;
  children: React.ReactNode;
  onClick?: () => void;
}) {
  const { onValueChange } = useContext(StepperContext);
  const { step } = useContext(StepperItemContext);

  return (
    <button
      type="button"
      onClick={() => {
        onValueChange?.(step);
        onClick?.();
      }}
      className={`inline-flex items-center gap-2.5 text-left rounded-xl transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${className}`}
    >
      {children}
    </button>
  );
}

export function StepperIndicator({ className = "" }: { className?: string }) {
  const { step, state } = useContext(StepperItemContext);

  return (
    <span
      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold transition-all ${
        state === "completed"
          ? "bg-primary text-white"
          : state === "active"
          ? "bg-accent-button text-on-accent-button ring-4 ring-accent-soft"
          : "border border-slate-300 bg-white text-slate-400 group-hover/step:border-slate-400"
      } ${className}`}
    >
      {state === "completed" ? (
        <Check className="w-3.5 h-3.5" weight="bold" />
      ) : (
        step
      )}
    </span>
  );
}

export function StepperTitle({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const { state } = useContext(StepperItemContext);

  return (
    <span
      className={`text-xs font-semibold transition-colors ${
        state === "active"
          ? "text-brand-navy"
          : state === "completed"
          ? "text-slate-700"
          : "text-slate-400"
      } ${className}`}
    >
      {children}
    </span>
  );
}

export function StepperDescription({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span className={`block text-[11px] text-slate-400 ${className}`}>
      {children}
    </span>
  );
}

export function StepperSeparator({ className = "" }: { className?: string }) {
  const { orientation } = useContext(StepperContext);
  const { state } = useContext(StepperItemContext);

  return (
    <div
      aria-hidden="true"
      className={`${
        orientation === "vertical"
          ? "ml-3 my-1 h-4 w-px"
          : "mx-2 h-px flex-1"
      } transition-colors ${
        state === "completed" ? "bg-primary" : "bg-slate-200"
      } ${className}`}
    />
  );
}
