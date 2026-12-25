// Complaint category suggester: TF-IDF (uni+bigrams) + MLP(32), inference
// in the browser. Weights: complaintModel.json (exported by
// ml/train_models.py; trained on constructed English/Hinglish examples).
// Tokenizer must match training exactly: lowercase, tokens of 2+ chars from
// [a-z0-9 + Devanagari], unigrams + adjacent bigrams, raw TF * IDF, L2 norm.

export async function loadComplaintModel() {
  const mod = await import("./complaintModel.json");
  return mod.default;
}

export function tokenize(text) {
  return (text || "").toLowerCase().match(/[a-z0-9\u0900-\u097f]{2,}/g) || [];
}

// Returns {category, confidence} or null when no known token is present.
export function predictCategory(model, text) {
  const tokens = tokenize(text);
  const counts = new Map();
  const add = (term) => {
    const idx = model.vocab[term];
    if (idx !== undefined) counts.set(idx, (counts.get(idx) || 0) + 1);
  };
  tokens.forEach((t, i) => {
    add(t);
    if (i + 1 < tokens.length) add(`${t} ${tokens[i + 1]}`);
  });
  if (counts.size === 0) return null;

  const vec = new Map();
  let norm = 0;
  for (const [idx, count] of counts) {
    const v = count * model.idf[idx];
    vec.set(idx, v);
    norm += v * v;
  }
  norm = Math.sqrt(norm) || 1;
  for (const [idx, v] of vec) vec.set(idx, v / norm);

  let logits;
  if (model.mlp) {
    const { w1, b1, w2, b2 } = model.mlp;
    const hidden = b1.map((b, h) => {
      let s = b;
      for (const [idx, v] of vec) s += v * w1[idx][h];
      return Math.max(0, s); // ReLU, as trained
    });
    logits = b2.map((b, c) => {
      let s = b;
      hidden.forEach((h, i) => { s += h * w2[i][c]; });
      return s;
    });
  } else {
    logits = model.intercept.map((b, c) => {
      let s = b;
      for (const [idx, v] of vec) s += v * model.coef[c][idx];
      return s;
    });
  }
  const max = Math.max(...logits);
  const exps = logits.map((v) => Math.exp(v - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  const best = exps.indexOf(Math.max(...exps));
  return { category: model.classes[best], confidence: exps[best] / sum };
}
