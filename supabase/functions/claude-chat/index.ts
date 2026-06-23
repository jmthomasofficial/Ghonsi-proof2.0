const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-payment",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Expose-Headers": "Content-Type",
  Vary: "Origin",
} as const;

declare const Deno: {
  env: { get(key: string): string | undefined };
};

const serve: (handler: (req: Request) => Promise<Response>) => void = (handler) => {
  (globalThis as any).Deno?.serve?.(handler);
};

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json();

    const anthropicApiKey = (globalThis as any)?.Deno?.env?.get?.("ANTHROPIC_API_KEY");
    if (!anthropicApiKey) {
      return new Response(
        JSON.stringify({
          error: "Missing ANTHROPIC_API_KEY",
          hint:
            "Set Supabase Edge Function env var ANTHROPIC_API_KEY and redeploy.",
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Forward only Anthropic-supported fields.
    const anthropicPayload = {
      model: body?.model,
      max_tokens: body?.max_tokens,
      system: body?.system,
      messages: body?.messages,
      temperature: body?.temperature,
      top_p: body?.top_p,
      stop_sequences: body?.stop_sequences,
    };

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": anthropicApiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify(anthropicPayload),
    });

    const data = await response.json();

    return new Response(JSON.stringify(data), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: response.status,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

