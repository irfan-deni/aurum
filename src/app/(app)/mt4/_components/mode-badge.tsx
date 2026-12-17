import { Badge } from "@/components/ui/badge";

export function ModeBadge({ mode }: { mode: "demo" | "live" }) {
  return mode === "live" ? (
    <Badge>Live</Badge>
  ) : (
    <Badge variant="outline">Demo</Badge>
  );
}
