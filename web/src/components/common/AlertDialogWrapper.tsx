import type React from "react";

/** Centered dialog box: as tall as its content, scrolling only when it doesn't fit the screen. */
const AlertDialogWrapper = ({ children }: { children?: React.ReactNode }) => (
  <div
    className="fixed top-1/2 left-1/2 panel w-[calc(100%-1.5rem)] max-w-xl -translate-x-1/2 -translate-y-1/2
      px-4 py-4 sm:px-6 animate-[fade-in_600ms] z-50 flex flex-col items-center gap-3
      max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain"
  >
    {children}
  </div>
);

export default AlertDialogWrapper;
