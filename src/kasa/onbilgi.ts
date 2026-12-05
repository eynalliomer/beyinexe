import { parse } from "yaml";
import { bicimBul, govdeAl, type MetinBicimi } from "./metin.ts";

export interface Not {
  onbilgi: Record<string, unknown>;
  govde: string; // LF'li, BOM'suz
  bicim: MetinBicimi;
}

export function notAyristir(ham: string): Not {
  const bicim = bicimBul(ham);
  const lf = govdeAl(ham);
  if (!lf.startsWith("---\n")) return { onbilgi: {}, govde: lf, bicim };
  const son = lf.indexOf("\n---", 3);
  if (son < 0) return { onbilgi: {}, govde: lf, bicim };
  const yamlMetni = lf.slice(4, son + 1);
  const govde = lf.slice(son + 4).replace(/^\n/, "");
  return { onbilgi: yamlOku(yamlMetni), govde, bicim };
}

function yamlOku(metin: string): Record<string, unknown> {
  try {
    const deger: unknown = parse(metin);
    if (deger && typeof deger === "object" && !Array.isArray(deger)) return deger as Record<string, unknown>;
    return {};
  } catch {
    const sonuc: Record<string, unknown> = {};
    for (const satir of metin.split("\n")) {
      const m = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(satir);
      if (m) sonuc[m[1]] = m[2].trim();
    }
    return sonuc;
  }
}
