import "server-only";

export type ScanResult =
  | "clean"
  | "malicious"
  | "unknown"
  | "unavailable";

export async function checkFileHash(
  hash: string,
): Promise<ScanResult> {
  const apiKey = process.env.VIRUSTOTAL_API_KEY;

  if (!apiKey) return "unavailable";

  try {
    const response = await fetch(
      `https://www.virustotal.com/api/v3/files/${hash}`,
      {
        headers: {
          "x-apikey": apiKey,
          accept: "application/json",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      },
    );

    if (response.status === 404) return "unknown";
    if (!response.ok) return "unavailable";

    const result = await response.json();
    const stats =
      result.data?.attributes?.last_analysis_stats;

    if (!stats) return "unknown";

    if (stats.malicious > 0 || stats.suspicious > 0) {
      return "malicious";
    }

    if (
      stats.malicious === 0 &&
      stats.suspicious === 0 &&
      stats.harmless + stats.undetected > 0
    ) {
      return "clean";
    }

    return "unknown";
  } catch {
    return "unavailable";
  }
}
