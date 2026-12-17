import { LinkButton } from "@/components/link-button";
import { EmptyState } from "./_components/empty-state";

export default function NotFound() {
  return (
    <EmptyState
      title="Not found"
      text="It may have been deleted, or the link is wrong."
    >
      <LinkButton href="/">Go to overview</LinkButton>
    </EmptyState>
  );
}
