export const HUD_TOAST_EVENT = "ut:hud-toast";

export function emitHudToast(message: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<{ message: string }>(HUD_TOAST_EVENT, {
      detail: { message },
    })
  );
}
