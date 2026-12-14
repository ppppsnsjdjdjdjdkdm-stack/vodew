export interface ToolCandidate {
  path: string;
  version: string;
}

export function parseSemver(raw: string): [number, number, number] {
  const match = raw.match(/(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!match) return [0, 0, 0];
  return [
    Number(match[1] || 0),
    Number(match[2] || 0),
    Number(match[3] || 0),
  ];
}

export function compareVersions(a: string, b: string): number {
  const [aMaj, aMin, aPatch] = parseSemver(a);
  const [bMaj, bMin, bPatch] = parseSemver(b);
  if (aMaj !== bMaj) return aMaj - bMaj;
  if (aMin !== bMin) return aMin - bMin;
  return aPatch - bPatch;
}

export function pickHighestVersionCandidate<T extends ToolCandidate>(
  candidates: T[],
): T | null {
  if (candidates.length === 0) return null;
  const sorted = [...candidates].sort((x, y) =>
    compareVersions(y.version, x.version),
  );
  return sorted[0];
}
