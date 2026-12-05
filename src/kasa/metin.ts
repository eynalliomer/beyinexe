export interface MetinBicimi {
  bom: boolean;
  eol: "\n" | "\r\n";
}

export function bicimBul(ham: string): MetinBicimi {
  return { bom: ham.startsWith("﻿"), eol: ham.includes("\r\n") ? "\r\n" : "\n" };
}

/** BOM'suz, yalnız LF'li gövde. */
export function govdeAl(ham: string): string {
  return (ham.startsWith("﻿") ? ham.slice(1) : ham).replace(/\r\n/g, "\n");
}

/** LF'li gövdeyi dosyanın özgün biçimine geri çevirir. */
export function bicimUygula(lf: string, bicim: MetinBicimi): string {
  const govde = bicim.eol === "\r\n" ? lf.replace(/\n/g, "\r\n") : lf;
  return (bicim.bom ? "﻿" : "") + govde;
}

export function satirEkle(ham: string, satir: string): string {
  const bicim = bicimBul(ham);
  let lf = govdeAl(ham);
  if (lf.length > 0 && !lf.endsWith("\n")) lf += "\n";
  return bicimUygula(lf + satir + "\n", bicim);
}
