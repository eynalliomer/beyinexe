export interface SirBulgusu {
  satir: number; // 1'den başlar
  desen: string; // desen adı; değerin kendisi asla taşınmaz
}

/** Tek kaynak desen listesi (yaygın API anahtarı ve özel anahtar biçimleri). */
const DESENLER: ReadonlyArray<readonly [string, RegExp]> = [
  ["anthropic-anahtari", /sk-ant-[A-Za-z0-9_-]{20,}/],
  ["openai-anahtari", /sk-(?!ant-)[A-Za-z0-9_-]{32,}/],
  ["aws-erisim-anahtari", /AKIA[0-9A-Z]{16}/],
  ["github-token", /ghp_[A-Za-z0-9]{30,}/],
  ["github-pat", /github_pat_[A-Za-z0-9_]{20,}/],
  ["slack-token", /xox[bpa]-[A-Za-z0-9-]{10,}/],
  ["google-anahtari", /AIza[0-9A-Za-z_-]{30,}/],
  ["pgp-ozel-anahtar", /-----BEGIN PGP PRIVATE[ ]KEY BLOCK-----/],
];
/** PEM: başlık + en az bir satır gerçek anahtar gövdesi (yalnız başlığı anlatan metin yakalanmaz). */
const PEM = /-----BEGIN [A-Z ]*PRIVATE[ ]KEY-----\r?\n(?:[A-Za-z0-9-]+: .*\r?\n)*\r?\n?[A-Za-z0-9+/=]{40,}/g;

export class SirBulundu extends Error {
  readonly bulgular: SirBulgusu[];
  constructor(bulgular: SirBulgusu[]) {
    super("sır gibi görünen içerik, yazılmadı: " + bulgular.map((b) => `satır ${b.satir}: ${b.desen}`).join(", "));
    this.bulgular = bulgular;
  }
}

export function sirTara(metin: string): SirBulgusu[] {
  const bulgular: SirBulgusu[] = [];
  metin.split(/\r?\n/).forEach((satir, i) => {
    for (const [ad, desen] of DESENLER) if (desen.test(satir)) bulgular.push({ satir: i + 1, desen: ad });
  });
  for (const m of metin.matchAll(PEM)) {
    bulgular.push({ satir: metin.slice(0, m.index).split("\n").length, desen: "ozel-anahtar" });
  }
  return bulgular.sort((a, b) => a.satir - b.satir);
}

export function sirYoksaGec(metin: string): void {
  const b = sirTara(metin);
  if (b.length) throw new SirBulundu(b);
}
