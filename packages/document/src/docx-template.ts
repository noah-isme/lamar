import Docxtemplater from "docxtemplater";
import PizZip from "pizzip";
import { detectPlaceholders } from "./placeholders";

export function fillDocxTemplate(input: Uint8Array, values: Record<string, string>): Uint8Array {
  const zip = new PizZip(input);
  const document = new Docxtemplater(zip, {
    delimiters: {
      start: "{{",
      end: "}}"
    },
    paragraphLoop: true,
    linebreaks: true
  });

  document.render(values);

  return document.getZip().generate({
    type: "uint8array",
    compression: "DEFLATE"
  });
}

export function detectDocxPlaceholders(input: Uint8Array): string[] {
  const zip = new PizZip(input);
  const documentXml = zip.file("word/document.xml")?.asText() ?? "";

  return detectPlaceholders(documentXml);
}
