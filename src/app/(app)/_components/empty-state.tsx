import type { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";

export function EmptyState({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-2 py-12 text-center text-base">
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="text-muted-foreground">{text}</p>
        {children && <div className="mt-4">{children}</div>}
      </CardContent>
    </Card>
  );
}
