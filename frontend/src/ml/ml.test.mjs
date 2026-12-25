// Verifies browser JS inference matches the Python (scikit-learn) model on
// sample inputs. Run: node src/ml/ml.test.mjs   (from frontend/)
import { readFileSync } from "node:fs";
import { predictCropML } from "./cropModel.js";
import { predictCategory } from "./complaintModel.js";

const read = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url), "utf8"));
const cropModel = read("./cropModel.json");
const complaintModel = read("./complaintModel.json");
const samples = read("./samplePredictions.json");

let failures = 0;
for (const s of samples.crop) {
  const got = predictCropML(cropModel, ...s.input);
  const ok = got[0].crop === s.top3[0].crop &&
    Math.abs(got[0].confidence - s.top3[0].confidence) < 0.02;
  console.log(`crop ${s.input.join("/")} -> ${got[0].crop} ${(got[0].confidence * 100).toFixed(1)}% (python: ${s.top3[0].crop}) ${ok ? "OK" : "FAIL"}`);
  if (!ok) failures++;
}
for (const s of samples.complaint) {
  const got = predictCategory(complaintModel, s.text);
  const ok = got && got.category === s.category &&
    Math.abs(got.confidence - s.confidence) < 0.02;
  console.log(`complaint "${s.text}" -> ${got?.category} ${((got?.confidence || 0) * 100).toFixed(1)}% (python: ${s.category}) ${ok ? "OK" : "FAIL"}`);
  if (!ok) failures++;
}
if (failures) { console.error(`${failures} ML inference check(s) failed`); process.exit(1); }
console.log("All ML inference checks passed.");
