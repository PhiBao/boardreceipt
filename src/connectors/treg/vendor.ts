import { companyEnrich, TregError, webSearch, type TregReceipt } from "./client";

export interface CompanySummary {
  name?: string;
  legalName?: string;
  domain?: string;
  website?: string;
  industry?: string;
  country?: string;
}

export interface VendorSearchResult {
  title?: string;
  url?: string;
  snippet?: string;
}

export async function enrichVendorDomain(domain: string, options: Parameters<typeof companyEnrich>[1] = {}): Promise<{
  found: boolean;
  company?: CompanySummary;
  receipt?: TregReceipt;
}> {
  try {
    const receipt = await companyEnrich(domain, options);
    const body = receipt.body as CompanySummary;
    return {
      found: Boolean(body.name && body.domain?.toLowerCase() === domain.toLowerCase()),
      company: {
        name: body.name,
        legalName: body.legalName,
        domain: body.domain,
        website: body.website,
        industry: body.industry,
        country: body.country,
      },
      receipt,
    };
  } catch (error) {
    if (error instanceof TregError && error.status === 404) {
      return { found: false, receipt: error.receipt };
    }
    throw error;
  }
}

export async function searchVendorEvidence(query: string, options: Parameters<typeof webSearch>[1] = {}): Promise<{
  results: VendorSearchResult[];
  receipt?: TregReceipt;
}> {
  const receipt = await webSearch(query, options);
  const body = receipt.body as { output?: { results?: VendorSearchResult[] } };
  return { results: body.output?.results ?? [], receipt };
}
