// Archived copy of static SwiftUI sections. Copyright Isaak Hanimann, GPL-3.0-or-later.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
const root = "../PsychonautWiki Journal/Safer/";
const files = readdirSync(root, { recursive: true });
const titles = {
  Safer: "Redução de danos",
  TestingServices: "Serviços de análise",
  ReagentTesting: "Testes com reagentes",
  SaferHallucinogen: "Alucinógenos",
  SaferRoutes: "Riscos por via",
  AdministrationRoute: "Vias de administração",
  DosageGuide: "Guia de dosagem",
  DosageClassification: "Classificação de doses",
  VolumetricDosing: "Dosagem volumétrica",
};
const guides = Object.entries(titles).map(([id, title]) => {
  const file = files.find(
    (path) => path.split("/").at(-1) === id + "Screen.swift",
  );
  const source = readFileSync(root + file, "utf8").split("#Preview")[0];
  const sections = [];
  const pattern =
    /Section\("([^"]+)"\)|Text\(\s*(?:"""([\s\S]*?)"""|"((?:[^"\\]|\\.)*)")|TestingServiceItem\(\s*name: "([^"]+)",\s*city: "([^"]+)",\s*url: "(https?:[^"]+)"|Link\("([^"]+)", destination: URL\(string: "(https?:[^"]+)"/g;
  for (const [
    ,
    heading,
    multi,
    single,
    name,
    city,
    service,
    link,
    url,
  ] of source.matchAll(pattern)) {
    if (heading || !sections.length)
      sections.push({ heading: heading ?? title, items: [] });
    if (heading) continue;
    const text = (multi || single || link || [name, city].join(" · "))
      .trim()
      .replaceAll(/\n +/g, "\n")
      .replaceAll('\\"', '"')
      .replaceAll("\\n", "\n");
    if (text) sections.at(-1).items.push({ text, url: service || url });
  }
  if (!sections.some((s) => s.items.length)) throw Error(file);
  return { id, title, sections: sections.filter((s) => s.items.length) };
});
writeFileSync("src/guides.json", JSON.stringify(guides, null, 2) + "\n");
