import { useRouter } from "@tanstack/react-router";
import type React from "react";
import { twMerge } from "tailwind-merge";
import { t } from "../../i18n";

type BackButtonProps = { className?: string; children?: React.ReactNode };

const BackButton = ({ className, children }: BackButtonProps) => {
  const router = useRouter();
  return (
    <button
      onClick={() => router.history.back()}
      className={twMerge("px-6 py-2 border rounded-box border-current w-fit", className)}
    >
      {children || t.common.goBack}
    </button>
  );
};

export default BackButton;
