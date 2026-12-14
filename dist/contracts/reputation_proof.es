/**
* ===================================================================================
* Contract for a reputation proof
* ===================================================================================
*
* PURPOSE:
* To govern a box of a reputation proof. The proof is a token. Each box of the proof
* holds the proof token as its first token, and holds one opinion. The amount of the
* token in the box is the weight of the opinion. The contract keeps the supply of the
* proof token, and lets only the owner change the boxes.
* The contract does not use a type box. R4 is the digest of the formal of the
* opinion type, and a reader maps it to a type.
*
* SPENDING RULES:
* There are two ways to spend this box:
*
* 1. OWNER PATH:
*    a. The transaction has an input with the propositionBytes of R7. The script of
*       that input checks the signature.
*    b. The proof boxes in the outputs have the same total amount of the proof token,
*       at least the same total amount of each other token, and at least the same
*       total nanoERG as the proof boxes in the inputs.
*    c. If the box is locked (first Boolean of R6 is true), the transaction also
*       makes a proof box with the same R4, R5, R6, R8 and R9 as this box, and at
*       least the same amount of the proof token. So the owner cannot unlock the box,
*       cannot change its modes, and cannot change the polarity of its opinion.
*    d. No data input is needed.
*
* 2. ERG TOP-UP PATH (PUBLIC, NO SIGNATURE):
*    Anyone can spend this box if the transaction makes exactly one box with the same
*    ErgoTree and the proof token as its first token, and that box has the same
*    tokens, the same registers R4 to R9, and at least the same nanoERG.
*
* REGISTERS AND TOKENS:
* -----------------------------------------------------------------------------------
* Token(0): (Coll[Byte], Long)  -> (proofTokenId, amount); amount is the weight
* R4: Coll[Byte]               -> digest of the formal of the opinion type
* R5: Coll[Byte]               -> object of the opinion, or the digest of the object
* R6: (Boolean, (Boolean, Boolean)) -> (locked, (object_digest, content_digest))
*                                 locked: the box is locked.
*                                 object_digest: false if R5 is the object, true if
*                                 R5 is the digest of the object.
*                                 content_digest: false if R9 is the content, true if
*                                 R9 is the digest of the content.
* R7: Coll[Byte]               -> propositionBytes of the owner
* R8: Boolean                  -> positive (true for a positive opinion)
* R9: Coll[Byte]               -> content, or the digest of the content
* -----------------------------------------------------------------------------------
*/
{

  // --- Path 1: Admin Transaction (signed by the owner) ---
  val ownerSignedPath = {
    val isOwner = INPUTS.exists { (b: Box) => b.propositionBytes == SELF.R7[Coll[Byte]].get }
    if (isOwner) {

      // Extract data from this box's (SELF) register structure.
      val isLocked = SELF.R6[(Boolean, (Boolean, Boolean))].get._1
      val repTokenId = SELF.tokens(0)._1
      
      // PROOF OF COMPLETENESS

      val repBoxesOnInputs = INPUTS.filter { (b: Box) =>
        blake2b256(b.propositionBytes) == blake2b256(SELF.propositionBytes) &&
        b.tokens.size > 0 && b.tokens(0)._1 == repTokenId &&
        b.R7[Coll[Byte]].get == SELF.R7[Coll[Byte]].get &&
        b.R4[Coll[Byte]].isDefined &&
        b.R5[Coll[Byte]].isDefined &&
        b.R8[Boolean].isDefined
      }

      val repBoxesOnOutputs = OUTPUTS.filter { (b: Box) =>
        blake2b256(b.propositionBytes) == blake2b256(SELF.propositionBytes) &&
        b.tokens.size > 0 && b.tokens(0)._1 == repTokenId &&
        b.R7[Coll[Byte]].get == SELF.R7[Coll[Byte]].get &&
        b.R4[Coll[Byte]].isDefined &&
        b.R5[Coll[Byte]].isDefined &&
        b.R8[Boolean].isDefined
      }

      val correctManagedSupply = {
        val inputsAmount = repBoxesOnInputs.fold(0L, { (sum: Long, b: Box) => sum + b.tokens(0)._2 })
        val outputsAmount = repBoxesOnOutputs.fold(0L, { (sum: Long, b: Box) => sum + b.tokens(0)._2 })

        val valuePreserved = {

          val tokensArePreserved = {
            val secondaryInputTokens = repBoxesOnInputs.flatMap({ (b: Box) =>
              if (b.tokens.size > 1) { b.tokens.slice(1, b.tokens.size) } else { Coll[(Coll[Byte], Long)]() }
            })
            val secondaryOutputTokens = repBoxesOnOutputs.flatMap({ (b: Box) =>
              if (b.tokens.size > 1) { b.tokens.slice(1, b.tokens.size) } else { Coll[(Coll[Byte], Long)]() }
            })
            
            val uniqueTokenIds = secondaryInputTokens.fold(Coll[Coll[Byte]](), { (acc: Coll[Coll[Byte]], t: (Coll[Byte], Long)) =>
              if (acc.exists({ (x: Coll[Byte]) => x == t._1 })) acc else acc.append(Coll(t._1))
            })
            
            uniqueTokenIds.forall({ (tokenId: Coll[Byte]) =>
              val totalIn = secondaryInputTokens
                .filter({ (t: (Coll[Byte], Long)) => t._1 == tokenId })
                .fold(0L, { (sum: Long, t: (Coll[Byte], Long)) => sum + t._2 })
              val totalOut = secondaryOutputTokens
                .filter({ (t: (Coll[Byte], Long)) => t._1 == tokenId })
                .fold(0L, { (sum: Long, t: (Coll[Byte], Long)) => sum + t._2 })
              totalOut >= totalIn
            })
          }

          val nativeErgIsPreserved = {
            val totalNativeIn = repBoxesOnInputs.fold(0L, { (sum: Long, b: Box) => sum + b.value })
            val totalNativeOut = repBoxesOnOutputs.fold(0L, { (sum: Long, b: Box) => sum + b.value })
            totalNativeOut >= totalNativeIn
          }

          tokensArePreserved && nativeErgIsPreserved
        }

        inputsAmount == outputsAmount &&  // Reputation proof tokens are preserved.
        valuePreserved
      }
      
      // LOCKING LOGIC
      val correctLock =  {
        if (isLocked) {
          repBoxesOnOutputs.exists { (x: Box) => {
            x.tokens(0)._2 >= SELF.tokens(0)._2 &&              // Preserve token amount or increase it.
            x.R4[Coll[Byte]].get == SELF.R4[Coll[Byte]].get &&  // Keep the type digest.
            x.R5[Coll[Byte]].get == SELF.R5[Coll[Byte]].get &&  // Preserve unique object data.
            x.R6[(Boolean, (Boolean, Boolean))].get == SELF.R6[(Boolean, (Boolean, Boolean))].get && // Keep the modes: locked stays true.
            x.R8[Boolean].get == SELF.R8[Boolean].get &&        // Keep the polarity.
            x.R9[Coll[Byte]].get == SELF.R9[Coll[Byte]].get     // Keep the content.
          }}
        }
        else { true }
      }

      correctManagedSupply && correctLock
    } 
    else { false }
  }

  // --- Path 2: ERG Top-Up (public, no signature) ---
  val publicTopUpPath = {
    // Filter the outputs to find the one that is a successor to this box.
    val successorOutputs = OUTPUTS.filter { (box: Box) =>
      box.propositionBytes == SELF.propositionBytes &&
      box.tokens.size > 0 &&
      box.tokens(0)._1 == SELF.tokens(0)._1
    }

    // If exactly one successor is found...
    if (successorOutputs.size == 1) {
      val successor = successorOutputs(0)

      // Define the conditions for total immutability.
      val registersAreImmutable = (
        successor.R4[Coll[Byte]] == SELF.R4[Coll[Byte]] &&
        successor.R5[Coll[Byte]] == SELF.R5[Coll[Byte]] &&
        successor.R6[(Boolean, (Boolean, Boolean))] == SELF.R6[(Boolean, (Boolean, Boolean))] &&
        successor.R7[Coll[Byte]] == SELF.R7[Coll[Byte]] &&
        successor.R8[Boolean]    == SELF.R8[Boolean]    &&
        successor.R9[Coll[Byte]] == SELF.R9[Coll[Byte]]
      )
      
      val tokensAreImmutable = successor.tokens == SELF.tokens
      
      // The ERG value of the output must be greater than or equal to the input's.
      val canOnlyAddErgs = successor.value >= SELF.value

      // The transaction is valid if everything is immutable and only ERGs are added.
      registersAreImmutable && tokensAreImmutable && canOnlyAddErgs
    } else {
      false
    }
  }
  
  // The transaction is valid if it meets the owner path OR the public top-up path.
  sigmaProp(ownerSignedPath || publicTopUpPath)
}
