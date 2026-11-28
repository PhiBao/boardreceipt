export function matchConfidence(input: {
  vendorMatched: boolean;
  contractMatched: boolean;
  bidMatched: boolean;
  approvalMatched: boolean;
  ambiguous: boolean;
}): number {
  if (input.ambiguous) return 0.4;
  let score = 0;
  if (input.vendorMatched) score += 0.25;
  if (input.contractMatched) score += 0.35;
  if (input.bidMatched) score += 0.2;
  if (input.approvalMatched) score += 0.2;
  return Number(score.toFixed(2));
}
