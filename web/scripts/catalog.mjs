// Regenerate the offline snapshot from the archived Swift project (GPL-3.0).
import { readFileSync, writeFileSync } from "node:fs";
const source = (path) =>
  readFileSync("../PsychonautWiki Journal/" + path, "utf8");
const { substances } = JSON.parse(source("substances.json"));
const checker = source("Add Ingestion/Interactions/InteractionChecker.swift");
const list = (name) =>
  checker
    .split("private static let " + name + " = [")[1]
    .split("]")[0]
    .match(/"[^"]+"/g)
    .map((x) => JSON.parse(x));
const groups = {
  "Substituted amphetamines": list("substitutedAmphetamines"),
  "Serotonin releasers": list("serotoninReleasers"),
  "Tricyclic antidepressants": [],
};
writeFileSync(
  "src/catalog.json",
  JSON.stringify({ substances, groups }) + "\n",
);
