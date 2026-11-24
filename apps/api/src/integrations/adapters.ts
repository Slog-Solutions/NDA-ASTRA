/**
 * Integration adapter contract. NDA has not defined the real interfaces for E-Dossier,
 * Reception or legacy databases, so ONLY clearly-labelled mock adapters exist.
 * No adapter ever opens a connection to an operational NDA system.
 */
export interface IntegrationAdapter {
  code: string;
  name: string;
  /** false = mock / non-production */
  production: boolean;
  description: string;
  /** documented field mapping this adapter will use once the real interface is known */
  fieldMapping: Record<string, string>;
  test(): Promise<Record<string, unknown>>;
  sync(): Promise<Record<string, unknown>>;
}

const mock = (code: string, name: string, description: string, fieldMapping: Record<string, string>): IntegrationAdapter => ({
  code, name, production: false, description: `MOCK — NON-PRODUCTION. ${description}`, fieldMapping,
  async test() { return { mock: true, reachable: true, note: "Simulated check; no external system contacted" }; },
  async sync() { return { mock: true, recordsPulled: 0, note: "Mock adapter pulls nothing. Real interface pending NDA decision #18." }; },
});

export const ADAPTERS: IntegrationAdapter[] = [
  mock("e-dossier", "E-Dossier", "Would exchange cadet dossier data with the existing E-Dossier system.", { academyNumber: "<TBD>", fullName: "<TBD>", dossierRef: "<TBD>" }),
  mock("reception", "Reception", "Would receive newly reported cadet details from Reception.", { academyNumber: "<TBD>", dateOfReporting: "<TBD>", squadron: "<TBD>" }),
];
