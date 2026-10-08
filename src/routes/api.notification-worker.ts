import { timingSafeEqual } from "node:crypto";
import { createFileRoute } from "@tanstack/react-router";

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const supplied = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const suppliedBytes = Buffer.from(supplied);
  const expectedBytes = Buffer.from(expected);
  if (secret.length < 16 || suppliedBytes.length !== expectedBytes.length) return false;
  return timingSafeEqual(suppliedBytes, expectedBytes);
}

export const Route = createFileRoute("/api/notification-worker")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!authorized(request)) {
          return Response.json(
            { error: "Unauthorized" },
            {
              status: 401,
              headers: { "Cache-Control": "private, no-store, max-age=0" },
            },
          );
        }
        try {
          const { dispatchRegistrationNotifications } =
            await import("@/lib/registration-notifications.server");
          const result = await dispatchRegistrationNotifications({ limit: 25 });
          if (result.configurationMissing.length) {
            return Response.json(
              { error: "Email worker configuration is incomplete." },
              {
                status: 503,
                headers: { "Cache-Control": "private, no-store, max-age=0" },
              },
            );
          }
          return Response.json(result, {
            headers: { "Cache-Control": "private, no-store, max-age=0" },
          });
        } catch (error) {
          console.error("[Notification worker] Failed", error);
          return Response.json(
            { error: "Notification worker failed." },
            {
              status: 500,
              headers: { "Cache-Control": "private, no-store, max-age=0" },
            },
          );
        }
      },
    },
  },
});
