import 'dotenv/config';
import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { GhonsiProof } from "./target/types/ghonsi_proof";

async function main() {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);
  const program = anchor.workspace.GhonsiProof as Program<GhonsiProof>;

  // Optional: filter by owner wallet — pass a pubkey as CLI arg, else fetch all
  const ownerArg = process.argv[2];
  let filters: any[] = [];

  if (ownerArg) {
    // owner field is at bytes 8 (discriminator) in the account data
    filters = [{
      memcmp: {
        offset: 8,
        bytes: ownerArg,
      }
    }];
    console.log(`\n🔍 Fetching proofs for owner: ${ownerArg}\n`);
  } else {
    console.log("\n🔍 Fetching ALL proof accounts...\n");
  }

  const proofs = await program.account.proof.all(filters);

  if (proofs.length === 0) {
    console.log("❌ No proofs found.");
    return;
  }

  console.log(`📊 Found ${proofs.length} proof(s):\n`);
  console.log("═".repeat(80));

  proofs.forEach((proof, index) => {
    const data = proof.account;
    const status = Object.keys(data.status)[0];

    console.log(`\n${index + 1}.`);
    console.log("─".repeat(80));
    console.log(`   Owner:       ${data.owner.toBase58()}`);
    console.log(`   Arweave CID: ${data.ipfsCid}`);
    console.log(`   Status:      ${status.toUpperCase()}`);
    console.log(`   Submitted:   ${new Date(data.submissionDate.toNumber() * 1000).toLocaleString()}`);
    console.log(`   PDA:         ${proof.publicKey.toBase58()}`);
    console.log(`   Explorer:    https://explorer.solana.com/address/${proof.publicKey.toBase58()}?cluster=devnet`);
  });

  console.log("\n" + "═".repeat(80) + "\n");
}

main();