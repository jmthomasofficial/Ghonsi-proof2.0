import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { GhonsiProof } from "../target/types/ghonsi_proof";
import { Keypair, PublicKey, SystemProgram } from "@solana/web3.js";
import { assert } from "chai";

// ─── PDAs ─────────────────────────────────────────────────────────────────────

function programAuthorityPda(programId: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("program_authority")],
    programId
  );
}

function proofPda(
  owner: PublicKey,
  proofId: string,
  programId: PublicKey
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("proof"), owner.toBuffer(), Buffer.from(proofId)],
    programId
  );
}

// ─── Test Suite ───────────────────────────────────────────────────────────────

describe("ghonsi_proof", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.GhonsiProof as Program<GhonsiProof>;

  // Wallets
  const primaryAdmin = (provider.wallet as anchor.Wallet).payer;
  const secondaryAdmin = Keypair.generate();
  const user1 = Keypair.generate();
  const user2 = Keypair.generate();
  const nonAdmin = Keypair.generate();

  // PDAs
  const [programAuthorityKey] = programAuthorityPda(program.programId);

  // Collection mint placeholder (kept for ABI compat with initialize)
  const collectionMint = Keypair.generate();

  // Reusable proof keys across describe blocks
  let proofKey1: PublicKey;   // user1, proof-001 — used in verify tests
  let rejectProofKey: PublicKey; // user1, proof-rej — used in reject tests
  let revokeProofKey: PublicKey; // user1, proof-rev — used in revoke tests
  let closeProofKey: PublicKey;  // user1, proof-close — used in close tests

  // ─── Setup ─────────────────────────────────────────────────────────────────
  before(async () => {
    const FUND = 2 * anchor.web3.LAMPORTS_PER_SOL;
    const wallets = [secondaryAdmin, user1, user2, nonAdmin];
    await Promise.all(
      wallets.map(async (kp) => {
        const tx = new anchor.web3.Transaction().add(
          anchor.web3.SystemProgram.transfer({
            fromPubkey: primaryAdmin.publicKey,
            toPubkey: kp.publicKey,
            lamports: FUND,
          })
        );
        await provider.sendAndConfirm(tx, [primaryAdmin]);
      })
    );
  });

  // ─── Helper ────────────────────────────────────────────────────────────────
  async function submitProof(
    admin: Keypair,
    owner: Keypair,
    proofId = "proof-001",
    ipfsCid = "arweave-test-cid-0000000000000000000000"
  ): Promise<PublicKey> {
    const [proof] = proofPda(owner.publicKey, proofId, program.programId);
    await program.methods
      .submitProof(proofId, ipfsCid)
      .accounts({
        owner: owner.publicKey,
        proof,
        programAuthority: programAuthorityKey,
        admin: admin.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([owner, admin])
      .rpc();
    return proof;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. INITIALIZE
  // ═══════════════════════════════════════════════════════════════════════════

  describe("initialize", () => {
    it("sets up program authority with primary admin", async () => {
      await program.methods
        .initialize(collectionMint.publicKey)
        .accounts({
          admin: primaryAdmin.publicKey,
          programAuthority: programAuthorityKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([primaryAdmin])
        .rpc();

      const state = await program.account.programAuthority.fetch(
        programAuthorityKey
      );
      assert.ok(state.primaryAdmin.equals(primaryAdmin.publicKey));
      assert.equal(state.adminCount, 1);
      assert.isFalse(state.paused);
    });

    it("fails if called a second time (account already exists)", async () => {
      try {
        await program.methods
          .initialize(collectionMint.publicKey)
          .accounts({
            admin: primaryAdmin.publicKey,
            programAuthority: programAuthorityKey,
            systemProgram: SystemProgram.programId,
          })
          .signers([primaryAdmin])
          .rpc();
        assert.fail("should have thrown");
      } catch (e: any) {
        assert.ok(e.toString().length > 0);
      }
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. ADMIN MANAGEMENT
  // ═══════════════════════════════════════════════════════════════════════════

  describe("admin management", () => {
    it("primary admin can add a secondary admin", async () => {
      await program.methods
        .addAdmin(secondaryAdmin.publicKey)
        .accounts({
          admin: primaryAdmin.publicKey,
          programAuthority: programAuthorityKey,
        })
        .signers([primaryAdmin])
        .rpc();

      const state = await program.account.programAuthority.fetch(
        programAuthorityKey
      );
      assert.equal(state.adminCount, 2);
    });

    it("fails if non-primary tries to add admin", async () => {
      try {
        await program.methods
          .addAdmin(nonAdmin.publicKey)
          .accounts({
            admin: secondaryAdmin.publicKey,
            programAuthority: programAuthorityKey,
          })
          .signers([secondaryAdmin])
          .rpc();
        assert.fail("should have thrown");
      } catch (e: any) {
        assert.include(e.toString(), "Unauthorized");
      }
    });

    it("fails to add an already-existing admin", async () => {
      try {
        await program.methods
          .addAdmin(secondaryAdmin.publicKey)
          .accounts({
            admin: primaryAdmin.publicKey,
            programAuthority: programAuthorityKey,
          })
          .signers([primaryAdmin])
          .rpc();
        assert.fail("should have thrown");
      } catch (e: any) {
        assert.include(e.toString(), "AlreadyAdmin");
      }
    });

    it("primary admin can remove a secondary admin", async () => {
      await program.methods
        .removeAdmin(secondaryAdmin.publicKey)
        .accounts({
          admin: primaryAdmin.publicKey,
          programAuthority: programAuthorityKey,
        })
        .signers([primaryAdmin])
        .rpc();

      const state = await program.account.programAuthority.fetch(
        programAuthorityKey
      );
      assert.equal(state.adminCount, 1);
    });

    it("cannot remove the primary admin", async () => {
      try {
        await program.methods
          .removeAdmin(primaryAdmin.publicKey)
          .accounts({
            admin: primaryAdmin.publicKey,
            programAuthority: programAuthorityKey,
          })
          .signers([primaryAdmin])
          .rpc();
        assert.fail("should have thrown");
      } catch (e: any) {
        assert.include(e.toString(), "CannotRemovePrimaryAdmin");
      }
    });

    it("re-adds secondary admin for subsequent tests", async () => {
      await program.methods
        .addAdmin(secondaryAdmin.publicKey)
        .accounts({
          admin: primaryAdmin.publicKey,
          programAuthority: programAuthorityKey,
        })
        .signers([primaryAdmin])
        .rpc();

      const state = await program.account.programAuthority.fetch(
        programAuthorityKey
      );
      assert.equal(state.adminCount, 2);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. PRIMARY ADMIN CONTROLS
  // ═══════════════════════════════════════════════════════════════════════════

  describe("primary admin controls", () => {
    it("primary admin can update the collection mint", async () => {
      const newMint = Keypair.generate();
      await program.methods
        .setCollection(newMint.publicKey)
        .accounts({
          admin: primaryAdmin.publicKey,
          programAuthority: programAuthorityKey,
        })
        .signers([primaryAdmin])
        .rpc();

      const state = await program.account.programAuthority.fetch(
        programAuthorityKey
      );
      assert.ok(state.collectionMint.equals(newMint.publicKey));
    });

    it("non-primary cannot call set_collection", async () => {
      try {
        await program.methods
          .setCollection(Keypair.generate().publicKey)
          .accounts({
            admin: secondaryAdmin.publicKey,
            programAuthority: programAuthorityKey,
          })
          .signers([secondaryAdmin])
          .rpc();
        assert.fail("should have thrown");
      } catch (e: any) {
        assert.include(e.toString(), "Unauthorized");
      }
    });

    it("primary admin can pause the program", async () => {
      await program.methods
        .setPaused(true)
        .accounts({
          admin: primaryAdmin.publicKey,
          programAuthority: programAuthorityKey,
        })
        .signers([primaryAdmin])
        .rpc();

      const state = await program.account.programAuthority.fetch(
        programAuthorityKey
      );
      assert.isTrue(state.paused);
    });

    it("primary admin can unpause", async () => {
      await program.methods
        .setPaused(false)
        .accounts({
          admin: primaryAdmin.publicKey,
          programAuthority: programAuthorityKey,
        })
        .signers([primaryAdmin])
        .rpc();

      const state = await program.account.programAuthority.fetch(
        programAuthorityKey
      );
      assert.isFalse(state.paused);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. SUBMIT PROOF
  // ═══════════════════════════════════════════════════════════════════════════

  describe("submit_proof", () => {
    it("admin can submit a proof for a user", async () => {
      proofKey1 = await submitProof(primaryAdmin, user1, "proof-001");

      const proofData = await program.account.proof.fetch(proofKey1);
      assert.ok(proofData.owner.equals(user1.publicKey));
      assert.deepEqual(proofData.status, { pending: {} });
      assert.ok(proofData.submissionDate.toNumber() > 0);
      assert.equal(proofData.ipfsCid, "arweave-test-cid-0000000000000000000000");
    });

    it("secondary admin can also submit a proof", async () => {
      await submitProof(secondaryAdmin, user2, "proof-002");
    });

    it("non-admin cannot submit", async () => {
      try {
        await submitProof(nonAdmin, user1, "proof-bad");
        assert.fail("should have thrown");
      } catch (e: any) {
        assert.include(e.toString(), "Unauthorized");
      }
    });

    it("fails when proof_id exceeds 32 chars", async () => {
      try {
        await submitProof(primaryAdmin, user1, "a".repeat(33));
        assert.fail("should have thrown");
      } catch (e: any) {
        assert.include(e.toString(), "IdTooLong");
      }
    });

    it("fails when ipfs_cid exceeds 43 chars", async () => {
      try {
        const [proof] = proofPda(user1.publicKey, "proof-cid-long", program.programId);
        await program.methods
          .submitProof("proof-cid-long", "c".repeat(44))
          .accounts({
            owner: user1.publicKey,
            proof,
            programAuthority: programAuthorityKey,
            admin: primaryAdmin.publicKey,
            systemProgram: SystemProgram.programId,
          })
          .signers([user1, primaryAdmin])
          .rpc();
        assert.fail("should have thrown");
      } catch (e: any) {
        assert.include(e.toString(), "CidTooLong");
      }
    });

    it("fails when program is paused", async () => {
      await program.methods
        .setPaused(true)
        .accounts({
          admin: primaryAdmin.publicKey,
          programAuthority: programAuthorityKey,
        })
        .signers([primaryAdmin])
        .rpc();

      try {
        await submitProof(primaryAdmin, user1, "proof-paused");
        assert.fail("should have thrown");
      } catch (e: any) {
        assert.include(e.toString(), "ProgramPaused");
      } finally {
        await program.methods
          .setPaused(false)
          .accounts({
            admin: primaryAdmin.publicKey,
            programAuthority: programAuthorityKey,
          })
          .signers([primaryAdmin])
          .rpc();
      }
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // 5. VERIFY PROOF
  // ═══════════════════════════════════════════════════════════════════════════

  describe("verify_proof", () => {
    it("admin can verify a pending proof", async () => {
      await program.methods
        .verifyProof()
        .accounts({
          proof: proofKey1,
          admin: primaryAdmin.publicKey,
          programAuthority: programAuthorityKey,
        })
        .signers([primaryAdmin])
        .rpc();

      const proofData = await program.account.proof.fetch(proofKey1);
      assert.deepEqual(proofData.status, { verified: {} });
    });

    it("cannot verify an already-processed proof", async () => {
      try {
        await program.methods
          .verifyProof()
          .accounts({
            proof: proofKey1,
            admin: primaryAdmin.publicKey,
            programAuthority: programAuthorityKey,
          })
          .signers([primaryAdmin])
          .rpc();
        assert.fail("should have thrown");
      } catch (e: any) {
        assert.include(e.toString(), "ProofAlreadyProcessed");
      }
    });

    it("non-admin cannot verify", async () => {
      const tempProof = await submitProof(primaryAdmin, user1, "proof-na");
      try {
        await program.methods
          .verifyProof()
          .accounts({
            proof: tempProof,
            admin: nonAdmin.publicKey,
            programAuthority: programAuthorityKey,
          })
          .signers([nonAdmin])
          .rpc();
        assert.fail("should have thrown");
      } catch (e: any) {
        assert.include(e.toString(), "Unauthorized");
      }
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // 6. REJECT PROOF
  // ═══════════════════════════════════════════════════════════════════════════

  describe("reject_proof", () => {
    before(async () => {
      rejectProofKey = await submitProof(primaryAdmin, user1, "proof-rej");
    });

    it("admin can reject a pending proof with a reason", async () => {
      await program.methods
        .rejectProof("Does not meet quality standards")
        .accounts({
          proof: rejectProofKey,
          admin: primaryAdmin.publicKey,
          programAuthority: programAuthorityKey,
        })
        .signers([primaryAdmin])
        .rpc();

      const proofData = await program.account.proof.fetch(rejectProofKey);
      assert.deepEqual(proofData.status, { rejected: {} });
      // rejectionReason is emitted as a program log only — not stored on-chain
    });

    it("cannot reject an already-rejected proof", async () => {
      try {
        await program.methods
          .rejectProof("Again")
          .accounts({
            proof: rejectProofKey,
            admin: primaryAdmin.publicKey,
            programAuthority: programAuthorityKey,
          })
          .signers([primaryAdmin])
          .rpc();
        assert.fail("should have thrown");
      } catch (e: any) {
        assert.include(e.toString(), "ProofAlreadyProcessed");
      }
    });

    it("fails when rejection reason exceeds 200 chars", async () => {
      const longReasonProof = await submitProof(
        primaryAdmin,
        user1,
        "proof-long-r"
      );
      try {
        await program.methods
          .rejectProof("r".repeat(201))
          .accounts({
            proof: longReasonProof,
            admin: primaryAdmin.publicKey,
            programAuthority: programAuthorityKey,
          })
          .signers([primaryAdmin])
          .rpc();
        assert.fail("should have thrown");
      } catch (e: any) {
        assert.include(e.toString(), "ReasonTooLong");
      }
    });

    it("non-admin cannot reject", async () => {
      const tempProof = await submitProof(primaryAdmin, user1, "proof-rej-na");
      try {
        await program.methods
          .rejectProof("Nope")
          .accounts({
            proof: tempProof,
            admin: nonAdmin.publicKey,
            programAuthority: programAuthorityKey,
          })
          .signers([nonAdmin])
          .rpc();
        assert.fail("should have thrown");
      } catch (e: any) {
        assert.include(e.toString(), "Unauthorized");
      }
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // 7. REVOKE PROOF
  // ═══════════════════════════════════════════════════════════════════════════

  describe("revoke_proof", () => {
    before(async () => {
      // Submit then verify, so revoke has a Verified proof to work with
      revokeProofKey = await submitProof(primaryAdmin, user1, "proof-rev");
      await program.methods
        .verifyProof()
        .accounts({
          proof: revokeProofKey,
          admin: primaryAdmin.publicKey,
          programAuthority: programAuthorityKey,
        })
        .signers([primaryAdmin])
        .rpc();
    });

    it("primary admin can revoke a verified proof", async () => {
      await program.methods
        .revokeProof()
        .accounts({
          proof: revokeProofKey,
          admin: primaryAdmin.publicKey,
          programAuthority: programAuthorityKey,
        })
        .signers([primaryAdmin])
        .rpc();

      const proofData = await program.account.proof.fetch(revokeProofKey);
      assert.deepEqual(proofData.status, { revoked: {} });
    });

    it("secondary admin cannot revoke (primary only)", async () => {
      const proof2 = await submitProof(secondaryAdmin, user2, "proof-sec-rev");
      await program.methods
        .verifyProof()
        .accounts({
          proof: proof2,
          admin: secondaryAdmin.publicKey,
          programAuthority: programAuthorityKey,
        })
        .signers([secondaryAdmin])
        .rpc();

      try {
        await program.methods
          .revokeProof()
          .accounts({
            proof: proof2,
            admin: secondaryAdmin.publicKey,
            programAuthority: programAuthorityKey,
          })
          .signers([secondaryAdmin])
          .rpc();
        assert.fail("should have thrown");
      } catch (e: any) {
        assert.include(e.toString(), "Unauthorized");
      }
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // 8. CLOSE PROOF
  // ═══════════════════════════════════════════════════════════════════════════

  describe("close_proof", () => {
    before(async () => {
      // Submit then reject so close has a Rejected proof to reclaim
      closeProofKey = await submitProof(primaryAdmin, user1, "proof-close");
      await program.methods
        .rejectProof("Test close")
        .accounts({
          proof: closeProofKey,
          admin: primaryAdmin.publicKey,
          programAuthority: programAuthorityKey,
        })
        .signers([primaryAdmin])
        .rpc();
    });

    it("owner can close a rejected proof and reclaim rent", async () => {
      const balanceBefore = await provider.connection.getBalance(
        user1.publicKey
      );

      await program.methods
        .closeProof()
        .accounts({
          proof: closeProofKey,
          owner: user1.publicKey,
        })
        .signers([user1])
        .rpc();

      const balanceAfter = await provider.connection.getBalance(
        user1.publicKey
      );
      assert.isAbove(balanceAfter, balanceBefore); // rent reclaimed
    });

    it("cannot close a verified (active) proof", async () => {
      try {
        await program.methods
          .closeProof()
          .accounts({
            proof: proofKey1, // proofKey1 is Verified
            owner: user1.publicKey,
          })
          .signers([user1])
          .rpc();
        assert.fail("should have thrown");
      } catch (e: any) {
        assert.include(e.toString(), "CannotCloseActiveProof");
      }
    });

    it("non-owner cannot close proof", async () => {
      // Use revokeProofKey which is Revoked (closeable) but belongs to user1
      try {
        await program.methods
          .closeProof()
          .accounts({
            proof: revokeProofKey,
            owner: user2.publicKey, // wrong owner
          })
          .signers([user2])
          .rpc();
        assert.fail("should have thrown");
      } catch (e: any) {
        assert.ok(e.toString().length > 0);
      }
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // 9. RESET AUTHORITY
  // ═══════════════════════════════════════════════════════════════════════════

  describe("reset_authority", () => {
    it("primary admin can transfer authority to a new address", async () => {
      const newAdmin = Keypair.generate();

      // Fund the new admin so it can sign
      const tx = new anchor.web3.Transaction().add(
        anchor.web3.SystemProgram.transfer({
          fromPubkey: primaryAdmin.publicKey,
          toPubkey: newAdmin.publicKey,
          lamports: anchor.web3.LAMPORTS_PER_SOL,
        })
      );
      await provider.sendAndConfirm(tx, [primaryAdmin]);

      await program.methods
        .resetAuthority(newAdmin.publicKey)
        .accounts({
          admin: primaryAdmin.publicKey,
          programAuthority: programAuthorityKey,
        })
        .signers([primaryAdmin])
        .rpc();

      const state = await program.account.programAuthority.fetch(
        programAuthorityKey
      );
      assert.ok(state.primaryAdmin.equals(newAdmin.publicKey));

      // Transfer back so other tests aren't broken
      await program.methods
        .resetAuthority(primaryAdmin.publicKey)
        .accounts({
          admin: newAdmin.publicKey,
          programAuthority: programAuthorityKey,
        })
        .signers([newAdmin])
        .rpc();
    });

    it("non-primary cannot reset authority", async () => {
      try {
        await program.methods
          .resetAuthority(nonAdmin.publicKey)
          .accounts({
            admin: secondaryAdmin.publicKey,
            programAuthority: programAuthorityKey,
          })
          .signers([secondaryAdmin])
          .rpc();
        assert.fail("should have thrown");
      } catch (e: any) {
        assert.include(e.toString(), "Unauthorized");
      }
    });
  });
});