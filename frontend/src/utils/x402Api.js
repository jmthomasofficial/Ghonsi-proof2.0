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

import {
    Connection,
    PublicKey,
    Transaction,
    TransactionInstruction,
    SystemProgram,
} from '@solana/web3.js';

import {
    getAssociatedTokenAddress,
    createAssociatedTokenAccountInstruction,
    createTransferInstruction,
} from '@solana/spl-token';

import bs58 from 'bs58';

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

function toBigIntAmount(amountSmallestUnit) {
    // backend sends strings like "1000"
    const s = String(amountSmallestUnit);
    return BigInt(s);
}

async function ensureAtaIx(connection, payerPk, mintPk, ownerPk) {
    const ata = await getAssociatedTokenAddress(mintPk, ownerPk, false);
    const info = await connection.getAccountInfo(ata);
    if (!info) {
        return createAssociatedTokenAccountInstruction(payerPk, ata, ownerPk, mintPk);
    }
    return null;
}

async function sendUsdcTransaction({
    wallet,
    rpcUrl,
    payTo,
    usdcMint,
    amountSmallestUnit,
}) {
    if (!wallet?.publicKey || !wallet?.sendTransaction) {
        throw new Error('Wallet not connected');
    }

    const connection = new Connection(rpcUrl, 'confirmed');
    const payerPk = wallet.publicKey;

    const payToPk = new PublicKey(payTo);
    const mintPk = new PublicKey(usdcMint);

    // ATA owner for receiver = payTo account owner (receive USDC into their wallet ATA)
    const senderAta = await getAssociatedTokenAddress(mintPk, payerPk, false);
    const receiverAta = await getAssociatedTokenAddress(mintPk, payToPk, false);

    // Ensure sender ATA exists (if it doesn't, Phantom will fail transfer)
    // We only auto-create receiver ATA.
    const receiverAtaInfo = await connection.getAccountInfo(receiverAta);
    const receiverAtaCreationIx = receiverAtaInfo
        ? null
        : createAssociatedTokenAccountInstruction(payerPk, receiverAta, payToPk, mintPk);

    const transferIx = createTransferInstruction(
        senderAta,
        receiverAta,
        payerPk,
        toBigIntAmount(amountSmallestUnit)
    );

    const tx = new Transaction();
    tx.add(...(receiverAtaCreationIx ? [receiverAtaCreationIx] : []));
    tx.add(transferIx);

    // sendTransaction expects a populated tx; it will sign with Phantom.
    const sig = await wallet.sendTransaction(tx, connection);

    // Optional: wait for confirmation so backend can verify.
    await connection.confirmTransaction(sig, 'confirmed');

    return sig;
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

        const payTo = paymentRequirements.payTo;
        const usdcMint = paymentRequirements.asset;
        const amountSmallestUnit = paymentRequirements.maxAmountRequired;

        const solanaTxSignature = await sendUsdcTransaction({
            wallet,
            rpcUrl,
            payTo,
            usdcMint,
            amountSmallestUnit,
        });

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
