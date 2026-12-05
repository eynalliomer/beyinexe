import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

export const ORNEK_AYAR = {
  sema: 1,
  roller: {
    hafiza: "hafiza.md",
    kararlar: "kararlar",
    projeler: "projeler",
    oturumlar: "oturumlar",
    ham: "ham",
  },
  yasak: {
    yazilamaz: ["kisisel/hedefler.md", "gunluk"],
    yalnizEkleme: ["kararlar"],
    silinemez: ["ham"],
  },
  repolar: { ornek: "ornek" },
  saatDilimi: "UTC",
};

export interface SahteKasa {
  kok: string;
  temizle(): void;
}

export function sahteKasaKur(ayar: unknown = ORNEK_AYAR): SahteKasa {
  const kok = mkdtempSync(join(tmpdir(), "beyinexe-"));
  const yaz = (yol: string, icerik: string | Uint8Array) => {
    const tam = join(kok, yol);
    mkdirSync(dirname(tam), { recursive: true });
    writeFileSync(tam, icerik);
  };
  yaz("CLAUDE.md", "# Yönlendirici\n");
  yaz("hafiza.md", "---\ntitle: Hafıza\ntype: memory\n---\n\n## Bekleyen\n- örnek iş\n");
  yaz("kisisel/hedefler.md", "---\ntitle: Hedefler\ntype: context\n---\n");
  yaz("gunluk/2026-12-04.md", "---\ntitle: Günlük\ntype: journal\n---\n");
  yaz("ham/manifest.csv", "id\n");
  yaz("kararlar/INDEX.md", "---\ntitle: Kararlar\ntype: index\n---\n\n- [[2026-01-01-ilk]] — ilk karar\n");
  yaz("kararlar/2026-01-01-ilk.md", "---\ntitle: İlk\ntype: decision\n---\n");
  yaz("projeler/ornek/INDEX.md", "---\ntitle: Örnek\ntype: index\nstatus: aktif\nrepo: ~/kod/ornek\n---\n");
  yaz("projeler/ornek/CLAUDE.md", "# Örnek\n\n## Durum\n\nSıradaki: test.\n");
  yaz("projeler/eski/INDEX.md", "---\ntitle: Eski\ntype: index\nstatus: bitti\n---\n");
  yaz("projeler/eski/._INDEX.md", new Uint8Array([0, 5, 22, 7]));
  yaz("projeler/ornek/crlf.md", "---\r\ntitle: CRLF\r\ntype: concept\r\n---\r\nsatır\r\n");
  yaz("projeler/ornek/bom.md", "﻿---\ntitle: BOM\ntype: concept\n---\nsatır\n");
  yaz("projeler/ornek/" + "başlık-nfd.md".normalize("NFD"), "---\ntitle: NFD\ntype: concept\n---\n");
  yaz("beyinexe.json", JSON.stringify(ayar, null, 2) + "\n");
  return { kok, temizle: () => rmSync(kok, { recursive: true, force: true }) };
}
