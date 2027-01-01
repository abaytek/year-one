"use client";

import * as React from "react";
import { Calendar as CalendarIcon } from "lucide-react";
import type { DateFormatPreference } from "@/lib/types";
import { formatDateWithPreference, isValidDateKey } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./dialog";
import { CalendarPopover } from "./calendar-popover";
import { DateInputTrigger } from "./date-input-trigger";

export interface DatePickerProps {
  value: string; // YYYY-MM-DD or ""
  onChange: (value: string) => void;
  todayKey: string;
  dateFormat?: DateFormatPreference;
  weekStartDay?: 0 | 1;
  minDate?: string;
  maxDate?: string;
  placeholder?: string;
  size?: "sm" | "md" | "lg";
  clearable?: boolean;
  disabled?: boolean;
  error?: string;
  id?: string;
  label?: string;
  className?: string;
  align?: "start" | "center" | "end";
}

function useIsMobile() {
  const [mobile, setMobile] = React.useState(false);
  React.useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const update = () => setMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return mobile;
}

export function DatePicker({
  value,
  onChange,
  todayKey,
  dateFormat = "MMM d, yyyy",
  weekStartDay = 1,
  minDate,
  maxDate,
  placeholder = "Select date",
  size = "md",
  clearable = false,
  disabled = false,
  error,
  id,
  label = "Select date",
  className,
  align = "start",
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false);
  const isMobile = useIsMobile();

  const formatted =
    value && isValidDateKey(value) ? formatDateWithPreference(value, dateFormat) : "";

  const handleSelect = (dk: string) => {
    onChange(dk);
    setOpen(false);
  };

  const handleClear = () => {
    onChange("");
    setOpen(false);
  };

  const trigger = (
    <DateInputTrigger
      id={id}
      icon={<CalendarIcon className="h-4 w-4" />}
      valueLabel={formatted}
      placeholder={placeholder}
      size={size}
      open={open}
      error={Boolean(error)}
      disabled={disabled}
      clearable={clearable}
      onClear={handleClear}
      aria-label={label}
      className={className}
      onClick={isMobile ? () => setOpen(true) : undefined}
    />
  );

  const calendarNode = (
    <CalendarPopover
      key={`${open}-${value || todayKey}`}
      selectedDate={value && isValidDateKey(value) ? value : undefined}
      todayKey={todayKey}
      weekStartDay={weekStartDay}
      minDate={minDate}
      maxDate={maxDate}
      onSelectDate={handleSelect}
      onClear={clearable ? handleClear : undefined}
      showClearButton={clearable}
      className="mx-auto"
    />
  );

  return (
    <div className="w-full space-y-1">
      {isMobile ? (
        <>
          {trigger}
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent className="top-auto bottom-0 left-0 right-0 translate-x-0 translate-y-0 max-w-none w-full rounded-b-none rounded-t-3xl p-4 pb-6">
              <DialogHeader className="pb-1">
                <DialogTitle className="text-sm">{label}</DialogTitle>
              </DialogHeader>
              {calendarNode}
            </DialogContent>
          </Dialog>
        </>
      ) : (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>{trigger}</PopoverTrigger>
          <PopoverContent align={align} className="p-0">
            {calendarNode}
          </PopoverContent>
        </Popover>
      )}
      {error && (
        <p className="text-[11px] text-red-400" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
