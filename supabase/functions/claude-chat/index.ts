import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Include full CORS set so the browser can read the 402 response body
// (and the interceptor can parse the X402 payload) without being blocked.
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Expose-Headers': 'Content-Type',
  Vary: 'Origin',
}

function jsonResponse(body: any, status = 200) {
  return new Response(JSON.stringify(body), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    status,
  })
}

// Borrow exact payload structure from backend/src/middleware/x402Middleware.js build402Response()
// and ensure required keys always exist for the interceptor contract.
function build402Response(overrides: any = {}, config: any = {}) {
  const x402Version = overrides.x402Version ?? config.x402Version ?? 2
  const payTo = overrides.payTo ?? config.payTo
  const maxAmountRequired = overrides.maxAmountRequired ?? config.amount
  const asset = overrides.asset ?? config.asset

  return {
    x402Version,
    accepts: [
      {
        scheme: overrides.scheme ?? 'exact',
        network: overrides.network ?? config.network,
        payTo,
        maxAmountRequired,
        asset,
        resource: overrides.resource ?? payTo,
        description:
          overrides.description ?? 'Payment required to access this resource',
        mimeType: overrides.mimeType ?? 'application/json',
        maxTimeoutSeconds: overrides.maxTimeoutSeconds ?? 300,
        facilitatorUrl: overrides.facilitatorUrl ?? config.facilitatorUrl,
        extra: {
          name: overrides.extra?.name ?? 'Ghonsi Proof Premium Access',
          ...(overrides.extra || {}),
        },
      },
    ],
    facilitatorUrl: overrides.facilitatorUrl ?? config.facilitatorUrl,
    error: overrides.error ?? 'Payment required',
  }
}

function getX402Config() {
  return {
    payTo: Deno.env.get('X402_PAY_TO_ADDRESS') || '',
    amount: Deno.env.get('X402_DEFAULT_AMOUNT') || '1000',
    network: Deno.env.get('X402_NETWORK') || 'solana',
    asset:
      Deno.env.get('X402_SOLANA_USDC') ||
      Deno.env.get('X402_ASSET') ||
      'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
    facilitatorUrl: Deno.env.get('X402_FACILITATOR_URL') || 'https://x402.org/facilitator',
    x402Version: 2,
  }
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authorization = req.headers.get('authorization') || ''
    const token = authorization.startsWith('Bearer ')
      ? authorization.slice('Bearer '.length)
      : null

    const cfg = getX402Config()

    if (!token) {
      return jsonResponse(
        build402Response(
          {
            description: 'Payment required (missing auth token)',
            error: 'Payment required',
            payTo: cfg.payTo,
            asset: cfg.asset,
            maxAmountRequired: cfg.amount,
          },
          cfg,
        ),
        402,
      )
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
    if (!supabaseUrl || !anonKey) {
      return jsonResponse(
        { error: 'Server misconfiguration: missing SUPABASE_URL or SUPABASE_ANON_KEY' },
        500,
      )
    }

    const supabase = createClient(supabaseUrl, anonKey)

    // Verify auth using the same JWT token passed by frontend
    const { data: authUserResp, error: authErr } =
      await supabase.auth.getUser(token)
    if (authErr || !authUserResp?.user) {
      return jsonResponse(
        build402Response(
          {
            description: 'Payment required (invalid auth)',
            error: 'Payment required',
            payTo: cfg.payTo,
            asset: cfg.asset,
            maxAmountRequired: cfg.amount,
          },
          cfg,
        ),
        402,
      )
    }

    const userId = authUserResp.user.id

    // Credits gate
    const { data: profile, error: profileErr } = await supabase
      .from('profiles')
      .select('credits')
      .eq('user_id', userId)
      .maybeSingle()

    if (profileErr || !profile) {
      return jsonResponse(
        build402Response(
          {
            description: 'Payment required (profile not found)',
            error: 'Payment required',
            payTo: cfg.payTo,
            asset: cfg.asset,
            maxAmountRequired: cfg.amount,
          },
          cfg,
        ),
        402,
      )
    }

    const credits = Number((profile as any).credits ?? 0)

    // MUST block with HTTP 402 when credits <= 0
    if (credits <= 0) {
      return jsonResponse(
        build402Response(
          {
            description: 'Payment required to access this resource',
            error: 'Payment required',
            // ensure exact keys interceptor expects
            payTo: cfg.payTo,
            asset: cfg.asset,
            maxAmountRequired: cfg.amount,
          },
          cfg,
        ),
        402,
      )
    }

    // Continue to Claude API call
    const body = await req.json()

    const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY')
    if (!anthropicKey) {
      return jsonResponse(
        { error: 'Server misconfiguration: missing ANTHROPIC_API_KEY' },
        500,
      )
    }

    const claudeRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': anthropicKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify(body),
    })

    const data = await claudeRes.json()
    return jsonResponse(data, claudeRes.status)
  } catch (error: any) {
    return jsonResponse({ error: error?.message || String(error) }, 500)
  }
})
