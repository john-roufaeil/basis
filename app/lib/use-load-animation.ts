import { useState } from "react";

export function useLoadAnimation(isLoading: boolean): string {
  const [showedLoader, setShowedLoader] = useState(isLoading);

  if (isLoading && !showedLoader) {
    setShowedLoader(true);
  }

  return showedLoader || isLoading ? "animate-fade-in" : "animate-entry";
}
