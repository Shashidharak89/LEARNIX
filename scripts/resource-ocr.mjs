import { access } from "node:fs/promises";
import { resolve } from "node:path";
import { createWorker } from "tesseract.js";

async function main() {
  const langPath = resolve(process.env.LEARNIX_OCR_LANGUAGE_DIR || "/usr/share/tesseract/tessdata");
  await access(resolve(langPath, "eng.traineddata"));
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const worker = await createWorker("eng", 1, { langPath, gzip: false, cacheMethod: "none" });
  try {
    const { data } = await worker.recognize(Buffer.concat(chunks));
    process.stdout.write(data.text);
  } finally {
    await worker.terminate();
  }
}

main().catch(() => {
  console.error("OCR failed. Check that the English Tesseract language data is available locally.");
  process.exitCode = 1;
});
