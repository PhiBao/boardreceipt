import { captureSolariPage, type SolariCapture } from "./client";

export const floridaBusinessSearchUrl = "https://www2.myfloridalicense.com/online-services/";

export async function captureFloridaPublicRecord(vendorName: string): Promise<SolariCapture & { querySubmitted: false }> {
  if (!vendorName.trim()) throw new Error("A vendor name is required for public-record verification.");
  const capture = await captureSolariPage(floridaBusinessSearchUrl);
  return { ...capture, querySubmitted: false };
}
