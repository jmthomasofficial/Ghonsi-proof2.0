import 'dotenv/config';
import * as anchor from "@coral-xyz/anchor";
import { Program, BN } from "@coral-xyz/anchor";
import { GhonsiProof } from "./target/types/ghonsi_proof";
import { PublicKey } from "@solana/web3.js";

async function main() {
  const pdaArg = process.argv[2];

  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);
  const program = anchor.workspace.GhonsiProof as Program<GhonsiProof>;

  if (!pdaArg) {
    console.error("Usage: node query-proof.ts <proof-pda-address>");
    process.exit(1);
  }

  const proofPda = new PublicKey(pdaArg);
  console.log(`\n🔍 Fetching proof: ${proofPda.toBase58()}\n`);

  let data: any;
  try {
    data = await program.account.proof.fetch(proofPda);
  } catch (e) {
    console.error("❌ Account not found or could not be deserialized.");
    process.exit(1);
  }

  const status = Object.keys(data.status)[0];

  console.log("═".repeat(80));
  console.log(`   Owner:           ${data.owner.toBase58()}`);
  console.log(`   Arweave CID:     ${data.ipfsCid}`);
  console.log(`   Status:          ${status.toUpperCase()}`);
  console.log(`   Submitted:       ${new Date(data.submissionDate.toNumber() * 1000).toLocaleString()}`);
  console.log(`   PDA:             ${proofPda.toBase58()}`);
  console.log(`\n   🔍 Explorer: https://explorer.solana.com/address/${proofPda.toBase58()}?cluster=devnet`);
  console.log("═".repeat(80) + "\n");
}

main();