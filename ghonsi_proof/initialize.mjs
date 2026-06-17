import * as anchor from "@coral-xyz/anchor";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import { readFileSync } from "fs";

const PROGRAM_ID = new PublicKey("6kaiFeqqB6zY1L5uo6r59JrRyDBUptGXVLcf78tXPxRX");
const COLLECTION_MINT = new PublicKey("CZihNy9TJ4jEAe2NGdSC6cys7755u75tTYYEm7ipA7zY");
const RPC = "https://mainnet.helius-rpc.com/?api-key=8242c00a-41bb-4e0e-b9b0-862b785c47b1";

const adminKeypair = Keypair.fromSecretKey(
  Uint8Array.from(JSON.parse(readFileSync("/home/ome/.config/solana/deploy-wallet.json", "utf8")))
);

const connection = new Connection(RPC, "confirmed");
const wallet = new anchor.Wallet(adminKeypair);
const provider = new anchor.AnchorProvider(connection, wallet, { commitment: "confirmed" });

const idl = JSON.parse(readFileSync("./target/idl/ghonsi_proof.json", "utf8"));
const program = new anchor.Program(idl, provider);

const [programAuthority] = PublicKey.findProgramAddressSync(
  [Buffer.from("program_authority")],
  PROGRAM_ID
);

console.log("Program Authority PDA:", programAuthority.toBase58());
console.log("Admin:", adminKeypair.publicKey.toBase58());

try {
  const tx = await program.methods
    .initialize(COLLECTION_MINT)
    .accounts({
      admin: adminKeypair.publicKey,
      programAuthority,
      systemProgram: anchor.web3.SystemProgram.programId,
    })
    .rpc();

  console.log("✅ Initialized! Tx:", tx);
} catch (e) {
  if (e.message?.includes("already in use") || e.message?.includes("0x0")) {
    console.log("⚠️  Already initialized under this program — you're good!");
  } else {
    console.error("❌ Error:", e.message);
  }
}