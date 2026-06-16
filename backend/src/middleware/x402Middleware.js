// ─────────────────────────────────────────────────────────────────────────────
// x402 Payment Middleware
//
// Reusable Express middleware that gates routes behind an HTTP 402
// micro-payment (x402 protocol v2).
//
// Flow:
//   1. Client hits a protected route without payment → 402 + accepts array
//   2. Client pays via their wallet / agent and retries with X-PAYMENT header
//   3. Middleware verifies payment via the facilitator
//   4. On success → next()  |  On failure → 402
// ─────────────────────────────────────────────────────────────────────────────

const x402Config = require('../config/x402Config');
const { createClient } = require('@supabase/supabase-js');
const { Connection, PublicKey } = require('@solana/web3.js');



// ── Build the 402 response payload ──────────────────────────────────────────

function build402Response(overrides = {}) {
    const config = { ...x402Config, ...overrides };

    return {
        x402Version: config.x402Version,
        accepts: [
            {
                scheme: 'exact',
                network: config.network,
                maxAmountRequired: config.amount,
                resource: config.payTo,
                description: overrides.description || 'Payment required to access this resource',
                mimeType: 'application/json',
                payTo: config.payTo,
                maxTimeoutSeconds: 300,
                asset: config.asset,
                extra: {
                    name: 'Ghonsi Proof Premium Access',
                    ...(overrides.extra || {}),
                },
            },
        ],
        facilitatorUrl: config.facilitatorUrl,
        error: 'Payment required',
    };
}

// ── Verify payment on-chain using Solana RPC ───────────────────────────────

async function verifySolanaUsdcPayment({
    signature,
    userPublicKey,
    payTo,
    requiredAmountSmallestUnit,
    assetMint,
    rpcUrl,
}) {
    // Trust-minimized verification:
    // - signature exists and is confirmed
    // - transaction includes a token transfer of `assetMint` to `payTo`
    // - amount matches `requiredAmountSmallestUnit`
    //
    // NOTE: This is a pragmatic parser; it checks postTokenBalances and log transfers.
    try {
        const connection = new Connection(rpcUrl, 'confirmed');
        const tx = await connection.getTransaction(signature, {
            maxSupportedTransactionVersion: 0,
            commitment: 'confirmed',
        });

        if (!tx) return { valid: false, error: 'Transaction not found/confirmed' };
        if (tx.meta?.err) return { valid: false, error: 'Transaction failed' };

        const payToPk = new PublicKey(payTo);
        const assetMintPk = new PublicKey(assetMint);
        const userPk = userPublicKey ? new PublicKey(userPublicKey) : null;

        // Heuristic: inspect postTokenBalances for the receiving token account matching payTo owner.
        const balances = tx.meta?.postTokenBalances || [];
        const preBalances = tx.meta?.preTokenBalances || [];

        // Find token accounts owned by payTo for the asset mint, then compute delta.
        let matched = false;
        let received = 0n;

        for (const post of balances) {
            if (!post?.mint) continue;
            if (String(post.mint) !== String(assetMintPk)) continue;
            if (!post.owner) continue;
            if (String(post.owner) !== String(payToPk)) continue;

            const pre = preBalances.find(
                (b) => b?.accountIndex === post.accountIndex && String(b.mint) === String(assetMintPk)
            );

            const postAmt = BigInt(post.uiTokenAmount?.amount ?? post.amount ?? '0');
            const preAmt = pre ? BigInt(pre.uiTokenAmount?.amount ?? pre.amount ?? '0') : 0n;
            const delta = postAmt - preAmt;
            if (delta > 0n) {
                matched = true;
                received = delta;
                break;
            }
        }

        if (!matched) {
            return { valid: false, error: 'No matching USDC transfer to payTo found' };
        }

        if (received !== BigInt(requiredAmountSmallestUnit)) {
            return { valid: false, error: `USDC amount mismatch. Received ${received} expected ${requiredAmountSmallestUnit}` };
        }

        // Optionally ensure signer/user matches: skip strict checking due to parsing complexity.
        // If you want stricter verification, we can parse transfer instructions.

        return { valid: true, result: { signature } };
    } catch (err) {
        return { valid: false, error: err.message };
    }
}

// ── Middleware factory ──────────────────────────────────────────────────────


/**
 * Creates an x402 payment middleware.
 *
 * @param {Object} [options]                  Route-specific overrides
 * @param {string} [options.amount]           Override default price
 * @param {string} [options.description]      Human-readable description
 * @param {string} [options.payTo]            Override receiving address
 * @param {Object} [options.extra]            Extra metadata for the accepts entry
 * @returns {Function} Express middleware
 *
 * @example
 *   // Default config (0.001 USDC)
 *   app.get('/api/gigs/premium/:id', createX402Middleware(), handler);
 *
 *   // Custom price
 *   app.get('/api/reports/:id', createX402Middleware({ amount: '5000', description: 'Premium report' }), handler);
 */
function createX402Middleware(options = {}) {
    const cost = options.cost ?? 1; // credits cost

    // Validate that payTo is configured
    const payTo = options.payTo || x402Config.payTo;
    if (!payTo) {
        console.warn('[x402] WARNING: X402_PAY_TO_ADDRESS is not set. Payment middleware will reject all requests.');
    }

    return async function x402Middleware(req, res, next) {
        // Self-sufficient auth:
        // 1) If req.user is already present, use it.
        // 2) Otherwise, extract Bearer token from Authorization header and verify via Supabase.
        let user = req.user || null;
        if (!user?.id) {
            const token = req.headers.authorization?.split(' ')[1];
            if (!token) {
                return res.status(401).json({ error: 'Unauthorized: Invalid or missing token.' });
            }

            // If req.supabase isn't available, create a fallback client.
            // Per migration spec: use ANON key for self-auth fallback.
            const supabase = req.supabase || createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);


            const { data: authUserResp, error: authErr } = await supabase.auth.getUser(token);
            if (authErr || !authUserResp?.user) {
                return res.status(401).json({ error: 'Unauthorized: Invalid or missing token.' });
            }

            user = authUserResp.user;
            req.user = user;

            // Attach supabase for downstream credit queries.
            req.supabase = supabase;
        }


        // Fetch current credits
        const { data: profile, error: profileErr } = await req.supabase
            .from('profiles')
            .select('credits')
            .eq('user_id', user.id)
            .maybeSingle();


        if (profileErr || !profile) {
            console.error('[x402] failed to load credits:', profileErr?.message);
            return res.status(500).json({ error: 'Failed to load credits' });
        }

        const credits = Number(profile.credits || 0);

        // IF credits >= cost: deduct and allow
        if (credits >= cost) {
            const { error: deductErr } = await req.supabase
                .from('profiles')
                .update({ credits: credits - cost })
                .eq('user_id', user.id);

            if (deductErr) {
                console.error('[x402] deduct failed:', deductErr.message);
                return res.status(500).json({ error: 'Failed to deduct credits' });
            }

            req.x402 = { verified: true, creditsDeducted: cost, payTo };
            return next();
        }

        // credits < cost: require payment. Return 402 payload.
        // We will top up by 50 credits per payment.
        const creditTopUp = 50;

        // X-PAYMENT must be the Solana transaction signature.
        const paymentSignature = req.headers['x-payment'];

        // If no signature, require payment.
        if (!paymentSignature || typeof paymentSignature !== 'string') {
            return res.status(402).json(
                build402Response({
                    ...options,
                    description: `Payment required to buy Proof Credits. Need ${creditTopUp} credits more.`,
                    maxAmountRequired: options.amount || x402Config.amount,
                })
            );
        }

        const rpcUrl = process.env.SOLANA_RPC_URL || process.env.NEXT_PUBLIC_SOLANA_RPC_URL || 'https://api.devnet.solana.com';
        const requiredAmountSmallestUnit = options.amount || x402Config.amount;

        const { valid, error, result } = await verifySolanaUsdcPayment({
            signature: paymentSignature,
            userPublicKey: user.id,
            payTo,
            requiredAmountSmallestUnit,
            assetMint: options.asset || x402Config.asset,
            rpcUrl,
        });

        if (!valid) {
            return res.status(402).json({
                ...build402Response(options),
                error: 'Payment verification failed',
                details: error || 'The payment could not be verified',
            });
        }

        // Payment valid: add 50 credits and deduct cost.
        const newCredits = credits + creditTopUp - cost;
        const { error: updateErr } = await req.supabase
            .from('profiles')
            .update({ credits: newCredits })
            .eq('user_id', user.id);


        if (updateErr) {
            console.error('[x402] credits update after payment failed:', updateErr.message);
            return res.status(500).json({ error: 'Failed to apply credits after payment' });
        }

        req.x402 = {
            verified: true,
            payment: result,
            creditsAdded: creditTopUp,
            creditsDeducted: cost,
            payTo,
            signature: paymentSignature,
        };


        next();
    };
}

const x402Middleware = createX402Middleware();

module.exports = {
    x402Middleware,
    createX402Middleware,
    build402Response,
};
