// Random Forest crop recommendation, inference in the browser.
// Weights: cropModel.json (exported by ml/train_models.py from a
// scikit-learn RandomForestClassifier trained on 2,200 labelled records).
// Loaded lazily so the model chunk is only fetched on the Crop Health page.

export async function loadCropModel() {
  const mod = await import("./cropModel.json");
  return mod.default;
}

// model: parsed cropModel.json. Returns top-3 [{crop, confidence}].
export function predictCropML(model, temperature, humidity, rainfall) {
  const x = [Number(temperature), Number(humidity), Number(rainfall)];
  const scores = new Array(model.classes.length).fill(0);
  for (const tree of model.trees) {
    let node = 0;
    while (tree.l[node] !== -1) {
      node = x[tree.f[node]] <= tree.t[node] ? tree.l[node] : tree.r[node];
    }
    for (const [classIdx, prob] of tree.v[node]) scores[classIdx] += prob;
  }
  const total = model.trees.length;
  return scores
    .map((s, i) => ({ crop: model.classes[i], confidence: s / total }))
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 3);
}
