import { findAccountByTokenHash, saveSync } from "@/db/queries/sync";
import { syncSchema } from "@/lib/mt4/sync-schema";
import { hashToken } from "@/lib/mt4/token";

const MAX_BYTES = 256 * 1024;
const MAX_CLOCK_AHEAD_MS = 5 * 60 * 1000;

function fail(status: number, error: string) {
  return Response.json({ error }, { status });
}

export async function POST(request: Request) {
  try {
    const token = request.headers
      .get("authorization")
      ?.match(/^Bearer (aurum_[\w-]{43})$/)?.[1];
    const account = token && (await findAccountByTokenHash(hashToken(token)));
    if (!account) return fail(401, "invalid_token");

    // Nothing in the body is looked at until the token has been accepted.
    if (Number(request.headers.get("content-length")) > MAX_BYTES) {
      return fail(413, "too_large");
    }
    const body = await request.text();
    if (Buffer.byteLength(body) > MAX_BYTES) return fail(413, "too_large");

    let json: unknown;
    try {
      json = JSON.parse(body);
    } catch {
      return fail(400, "invalid_json");
    }
    const message = syncSchema.safeParse(json);
    if (!message.success) {
      console.warn(
        `MT4 sync rejected for account ${account.id}:`,
        message.error.issues.slice(0, 5),
      );
      return fail(422, "invalid_message");
    }

    // Stops a token copied to another terminal from mixing demo and live data.
    const sent = message.data.account;
    if (
      sent.login !== account.login ||
      sent.server !== account.server ||
      sent.mode !== account.mode ||
      sent.currency !== account.currency
    ) {
      return fail(409, "account_mismatch");
    }

    // A reading from the future would count as "latest" until then.
    const ahead = message.data.snapshot.capturedAt.getTime() - Date.now();
    if (ahead > MAX_CLOCK_AHEAD_MS) return fail(422, "clock_ahead");

    await saveSync(account.id, account.tokenId, message.data);
    return Response.json({ status: "ok" });
  } catch (error) {
    console.error("MT4 sync failed:", error);
    return fail(503, "unavailable");
  }
}
