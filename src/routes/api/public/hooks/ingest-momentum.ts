import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

// Called once an hour by the scheduler during the US session. Idempotent: it only
// upserts the latest finished hour from the connected data source.
export const Route = createFileRoute("/api/public/hooks/ingest-momentum")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authError = await authenticateCronRequest(request);
        if (authError) {
          return authError;
        }

        const { runIngest } = await import("@/lib/ingest.server");
        const result = await runIngest(new Date());
        return Response.json(result);
      },
    },
  },
});
