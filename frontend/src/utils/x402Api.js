/* eslint-disable no-console */
// ─────────────────────────────────────────────────────────────────────────────
// Solana x402 Frontend Client (Payment Required → Phantom tx → Retry)
// ─────────────────────────────────────────────────────────────────────────────
//
// Backend returns HTTP 402 with an x402 payload containing:
///  - accepts[0].payTo
///  - accepts[0].maxAmountRequired
///  - accepts[0].asset (USDC mint)
///
// This client will:
/// 1) Detect 402
/// 2) Send the required USDC from the connected Phantom wallet to payTo
/// 3) Retry the original request with X-PAYMENT = <solanaTxSignature>
//
// NOTE: This implementation assumes USDC is transferred as an SPL-token transfer.
// ─────────────────────────────────────────────────────────────────────────────

import { Connection } from '@solana/web3.js';

import { sendUsdtPayment } from './solanaPaymentApi';

export function isPaymentRequired(error) {
    return error?.response?.status === 402 || error?.status === 402;
}

export function parsePaymentRequirements(responseData) {
    if (!responseData?.accepts || !responseData.accepts[0]) return null;
    const accept = responseData.accepts[0];
    return {
        version: responseData.x402Version,
        scheme: accept.scheme,
        network: accept.network,
        payTo: accept.payTo,
        maxAmountRequired: accept.maxAmountRequired,
        asset: accept.asset, // USDC mint
        resource: accept.resource,
        description: accept.description,
        facilitatorUrl: responseData.facilitatorUrl,
        extra: accept.extra,
    };
}



export async function fetchWithX402(url, options = {}, wallet = null) {
    const config = {
        headers: {
            'Content-Type': 'application/json',
            ...options.headers,
        },
        ...options,
    };

    let response = await fetch(url, config);

    if (response.status === 402) {
        const payload = await response.json();
        const paymentRequirements = parsePaymentRequirements(payload);

        if (!paymentRequirements) {
            throw new Error('Invalid 402 response - no payment requirements found');
        }

        const rpcUrl =
            process.env.NEXT_PUBLIC_SOLANA_RPC_URL ||
            'https://api.devnet.solana.com';

        const amountSmallestUnit = paymentRequirements.maxAmountRequired;

        const { publicKey, signTransaction } = wallet || {};

        if (!publicKey || !signTransaction) {
            const err = new Error('Wallet not connected');
            err.code = 'WALLET_NOT_CONNECTED';
            err.details = {
                hasWallet: !!wallet,
                hasPublicKey: !!publicKey,
                hasSignTransaction: !!signTransaction,
                walletKeys: wallet ? Object.keys(wallet) : null,
            };
            throw err;
        }

        const connection = new Connection(rpcUrl, 'confirmed');

        // Delegate Solana execution to the canonical payment executor
        const solanaTxSignature = await sendUsdtPayment(
            connection,
            publicKey,
            signTransaction,
            amountSmallestUnit
        );

        // Retry with signature only (backend expects X-PAYMENT = signature)
        config.headers['X-PAYMENT'] = solanaTxSignature;

        response = await fetch(url, config);
    }

    return response;
}

export class X402Client {
    constructor(baseUrl, wallet = null) {
        this.baseUrl = baseUrl;
        this.wallet = wallet;
    }
    setWallet(wallet) {
        this.wallet = wallet;
    }
    async request(endpoint, options = {}) {
        const url = `${this.baseUrl}${endpoint}`;
        return fetchWithX402(url, options, this.wallet);
    }
    async get(endpoint, options = {}) {
        return this.request(endpoint, { ...options, method: 'GET' });
    }
    async post(endpoint, data, options = {}) {
        return this.request(endpoint, {
            ...options,
            method: 'POST',
            body: JSON.stringify(data),
        });
    }
}

export function useX402Client(baseUrl, wallet = null) {
    return new X402Client(baseUrl, wallet);
}

export function formatUSDCAmount(amountInSmallestUnit) {
    const amount = parseFloat(amountInSmallestUnit) / Math.pow(10, 6);
    return amount.toFixed(amount % 1 === 0 ? 0 : 6);
}

export default {
    X402Client,
    fetchWithX402,
    isPaymentRequired,
    parsePaymentRequirements,
    formatUSDCAmount,
};
