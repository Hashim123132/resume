import { toast } from "sonner";

// Toast configuration for consistent styling
export const showSuccess = (message: string) => {
  toast.success(message, {
    style: {
      background: "var(--popover)",
      color: "var(--popover-foreground)",
      border: "var(--border)",
    },
  });
};

export const showError = (message: string) => {
  toast.error(message, {
    style: {
      background: "var(--popover)",
      color: "var(--popover-foreground)",
      border: "var(--border)",
    },
  });
};

export const showInfo = (message: string) => {
  toast.info(message, {
    style: {
      background: "var(--popover)",
      color: "var(--popover-foreground)",
      border: "var(--border)",
    },
  });
};

export const showWarning = (message: string) => {
  toast.warning(message, {
    style: {
      background: "var(--popover)",
      color: "var(--popover-foreground)",
      border: "var(--border)",
    },
  });
};

export const showLoading = (message: string) => {
  return toast.loading(message, {
    style: {
      background: "var(--popover)",
      color: "var(--popover-foreground)",
      border: "var(--border)",
    },
  });
};

export const dismissToast = (toastId: string | number) => {
  toast.dismiss(toastId);
};

export { toast };
