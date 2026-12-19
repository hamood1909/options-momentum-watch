import { createFileRoute } from "@tanstack/react-router";

// Called once an hour by the scheduler during the US session. Idempotent: it only
// upserts the latest finished hour from the connected data source.
export const Route = createFileRoute("/api/public/hooks/ingest-momentum")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = request.headers.get("authorization")?.replace("Bearer ", "");
        if (!token) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }
        const { runIngest } = await import("@/lib/ingest.server");
        const result = await runIngest(new Date());
        return Response.json(result);
      },
    },
  },
});
