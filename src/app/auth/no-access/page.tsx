import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { signOut } from "../actions";

export default function NoAccessPage() {
  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <h1 className="text-xl font-semibold">No access</h1>
        <p className="text-muted-foreground">
          You are signed in, but this email has not been given access to Aurum.
        </p>
        <form action={signOut}>
          <Button type="submit" variant="outline">
            Sign out
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
