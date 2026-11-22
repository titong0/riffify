import type React from "react";

const AlertDialogWrapper = ({ children }: { children?: React.ReactNode }) => (
  <div
    className="fixed top-1/2 left-1/2 panel w-full md:w-4/5 max-w-2xl -translate-x-1/2 -translate-y-1/2
      p-2 animate-[fade-in_600ms] z-50 flex flex-col items-center max-h-[85vh] h-full overflow-y-auto"
  >
    {children}
  </div>
);

export default AlertDialogWrapper;
