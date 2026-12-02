const corsHeaders = (origin: string) => {
  const allowed = /^https:\/\/(?:igomv\.com|www\.igomv\.com|[a-z0-9-]+\.vercel\.app)$/.test(origin)
    || /^http:\/\/localhost:\d+$/.test(origin);
  return {
    "Access-Control-Allow-Origin": allowed ? origin : "https://igomv.com",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-supabase-api-version",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
};

Deno.serve(async (request: Request) => {
  const headers = corsHeaders(request.headers.get("origin") || "");
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405, headers: { ...headers, "Content-Type": "application/json" },
    });
  }

  try {
    const { token } = await request.json();
    if (typeof token !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(token)) {
      return new Response(JSON.stringify({ error: "Tracking link is invalid." }), {
        status: 404, headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    const projectUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!projectUrl || !serviceKey) throw new Error("Tracking service is unavailable.");

    const query = new URL("/rest/v1/packages", projectUrl);
    query.searchParams.set("select", "package_number,partner_tracking_reference,partner_tracking_number,status,area,created_at,updated_at");
    query.searchParams.set("public_tracking_token", "eq." + token);
    query.searchParams.set("limit", "1");

    const result = await fetch(query, {
      headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey },
    });
    if (!result.ok) throw new Error("Could not look up package status.");
    const rows = await result.json();
    if (!rows.length) {
      return new Response(JSON.stringify({ error: "No package found for this tracking link." }), {
        status: 404, headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    const row = rows[0];
    return new Response(JSON.stringify({
      reference: row.partner_tracking_reference || row.partner_tracking_number || "IGO-" + row.package_number,
      status: row.status,
      area: row.area,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }), { headers: { ...headers, "Content-Type": "application/json", "Cache-Control": "no-store" } });
  } catch {
    return new Response(JSON.stringify({ error: "Could not load tracking details. Try again shortly." }), {
      status: 500, headers: { ...headers, "Content-Type": "application/json" },
    });
  }
});
