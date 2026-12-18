import type { VerifyChangesOutcome, VerifyChangesRequest } from "../model/change-verification.js";

export interface ChangeVerifier {
  verify(request: VerifyChangesRequest): Promise<VerifyChangesOutcome>;
}

export type ChangeVerifierFactory = () => ChangeVerifier;
