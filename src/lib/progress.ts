export const PORTFOLIO_PATHS = [
  "/about",
  "/skills",
  "/projects",
  "/experience",
  "/contact",
] as const;

const VISITED_KEY = "ut-portfolio-visited";

export function getVisited(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.sessionStorage.getItem(VISITED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

export function markVisited(path: string): void {
  if (typeof window === "undefined") return;
  try {
    const current = getVisited();
    if (current.includes(path)) return;
    window.sessionStorage.setItem(VISITED_KEY, JSON.stringify([...current, path]));
  } catch {
    // ignore — sessionStorage may be unavailable
  }
}

export function isAllExplored(visited: string[]): boolean {
  return PORTFOLIO_PATHS.every((path) => visited.includes(path));
}
