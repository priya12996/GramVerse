"""Train GramVerse in-browser ML models and export JSON weights.

1. Crop recommendation: Random Forest on ml/crops.csv (2,200 rows, 22 crops,
   temperature/humidity/rainfall). Source: Priya's crop_recommendation_model
   project dataset (data/crops.csv), copied unchanged. Compared against
   Logistic Regression and an MLP on a stratified 80/20 hold-out (seed 42);
   the shipped forest is then retrained on all 2,200 rows with the winning
   configuration. Inference runs in the browser (frontend/src/ml/cropModel.js).
2. Complaint category suggester: TF-IDF (uni+bigrams) + Logistic Regression,
   compared against a small MLP on the same TF-IDF features. Training text is
   CONSTRUCTED labelled examples (English + Hinglish + a little Hindi script)
   written from GramVerse's exact categories (road/water/electricity/
   sanitation/other) - see complaint_examples.json. It is NOT real complaint
   data; held-out accuracy is only on that constructed set.

Run:  python ml/train_models.py     (needs numpy + scikit-learn)
Outputs: frontend/src/ml/cropModel.json, complaintModel.json,
         samplePredictions.json, ml/metrics.json, ml/complaint_examples.json
"""
import csv
import json
import os

import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.neural_network import MLPClassifier
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ML_DIR = os.path.join(BASE, "frontend", "src", "ml")
SEED = 42

# ---------------------------------------------------------------- crop model
FEATURES = ("temperature", "humidity", "rainfall")


def load_crops():
    with open(os.path.join(BASE, "ml", "crops.csv"), newline="", encoding="utf-8") as fh:
        rows = list(csv.DictReader(fh))
    X = np.array([[float(r[f]) for f in FEATURES] for r in rows])
    y = np.array([r["label"] for r in rows])
    return X, y


def top3_accuracy(model, X, y):
    proba = model.predict_proba(X)
    classes = list(model.classes_)
    hits = 0
    for i, row in enumerate(proba):
        best = np.argsort(-row)[:3]
        if y[i] in [classes[j] for j in best]:
            hits += 1
    return hits / len(y)


def export_forest(model):
    trees = []
    for est in model.estimators_:
        tr = est.tree_
        values = []
        for n in range(tr.node_count):
            if tr.children_left[n] == -1:  # leaf: sparse class probabilities
                counts = tr.value[n][0]
                probs = counts / counts.sum()
                values.append([[int(i), round(float(p), 4)]
                               for i, p in enumerate(probs) if p > 0])
            else:
                values.append(None)
        trees.append({
            "l": tr.children_left.tolist(),
            "r": tr.children_right.tolist(),
            "f": tr.feature.tolist(),
            "t": [round(float(v), 4) for v in tr.threshold],
            "v": values,
        })
    return {"classes": list(model.classes_), "features": list(FEATURES), "trees": trees}


def train_crop():
    X, y = load_crops()
    X_tr, X_te, y_tr, y_te = train_test_split(
        X, y, test_size=0.2, random_state=SEED, stratify=y)
    candidates = {
        "random_forest_40_d9": RandomForestClassifier(
            n_estimators=40, max_depth=9, min_samples_leaf=2,
            random_state=SEED, n_jobs=2),
        "logistic_regression": make_pipeline(
            StandardScaler(), LogisticRegression(max_iter=2000, C=10)),
        "mlp_64": make_pipeline(
            StandardScaler(),
            MLPClassifier(hidden_layer_sizes=(64,), max_iter=800, random_state=SEED)),
    }
    metrics = {}
    for name, model in candidates.items():
        model.fit(X_tr, y_tr)
        metrics[name] = {
            "holdout_accuracy": round(float(model.score(X_te, y_te)), 4),
            "holdout_top3_accuracy": round(float(top3_accuracy(model, X_te, y_te)), 4),
        }
        print("crop", name, metrics[name])

    # Ship the forest, retrained on all rows with the evaluated configuration.
    final = RandomForestClassifier(
        n_estimators=40, max_depth=9, min_samples_leaf=2,
        random_state=SEED, n_jobs=2)
    final.fit(X, y)
    payload = export_forest(final)
    payload["meta"] = {
        "algorithm": "RandomForestClassifier(n_estimators=40, max_depth=9, min_samples_leaf=2)",
        "trained_on_rows": int(len(y)),
        "classes": int(len(final.classes_)),
        "holdout_accuracy": metrics["random_forest_40_d9"]["holdout_accuracy"],
        "holdout_top3_accuracy": metrics["random_forest_40_d9"]["holdout_top3_accuracy"],
    }
    path = os.path.join(ML_DIR, "cropModel.json")
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, separators=(",", ":"))
    print("cropModel.json bytes:", os.path.getsize(path))

    samples = [[20.9, 82.0, 203.0], [25.0, 60.0, 80.0], [30.0, 45.0, 40.0],
               [18.0, 70.0, 120.0], [35.0, 80.0, 250.0]]
    proba = final.predict_proba(np.array(samples))
    sample_preds = []
    for s, p in zip(samples, proba):
        order = np.argsort(-p)[:3]
        sample_preds.append({
            "input": s,
            "top3": [{"crop": str(final.classes_[j]),
                      "confidence": round(float(p[j]), 4)} for j in order],
        })
    info = {
        "rows": int(len(y)), "train_rows": int(len(y_tr)), "test_rows": int(len(y_te)),
        "classes": sorted(set(y.tolist())), "features": list(FEATURES),
        "split": "stratified 80/20, seed 42", "models": metrics,
        "shipped": "random_forest_40_d9 retrained on all 2,200 rows",
        "json_bytes": os.path.getsize(path),
    }
    return info, sample_preds


# ----------------------------------------------------------- complaint model
# Constructed examples: core phrases per exact GramVerse category, combined
# with shared context phrases. English + Hinglish (+ a few Hindi-script).
CORES = {
    "road": [
        "sadak tooti hai", "road par bade gaddhe hain", "potholes on the main road",
        "gaon ki sadak kharab hai", "road is broken and muddy", "sarak par keechad hai",
        "bridge ki railing tooti hai", "pul par gaddha ho gaya hai",
        "street light ke paas sadak dhansi hai", "rasta band hai sadak khudi hui hai",
        "kharanja ukhad gaya hai", "cc road me darar pad gayi hai",
        "road repair nahi hua mahino se", "sadak par paani bharne se rasta kharab",
        "speed breaker toota hai", "gali ki sadak ubad khabad hai",
        "main road par gaddhe se accident hua", "sadak kinare mitti dhasi hai",
        "road widening ka kaam adhoora hai", "chakbandi wala rasta kharab hai",
        "सड़क टूटी है गड्ढे हैं", "rasta itna kharab hai ambulance nahi aa sakti",
        "sadak par bajri faili hai fislan hai", "nala paar karne wala pul toota hai",
        "road ke side me khadda khula hai", "gaon se highway tak sadak kharab",
        "barish me sadak beh gayi hai", "sadak par bade patthar pade hain",
        "footpath toota hai chalna mushkil", "sadak ki marammat ki jaye",
    ],
    "water": [
        "paani nahi aa raha", "hand pump kharab hai", "nal me paani band hai",
        "drinking water supply stopped", "kuan ka paani ganda hai",
        "pipeline leak ho rahi hai paani beh raha", "tanki me paani nahi bharta",
        "jal jeevan mission ka nal band hai", "paani ki tanki se overflow ho raha",
        "boring ka motor jal gaya paani band", "gharo me ganda paani aa raha hai",
        "water tank saaf nahi hua keede hain", "nal ka paani peela aa raha hai",
        "submersible pump kharab hai", "paani ka pressure bahut kam hai",
        "पानी नहीं आ रहा है", "handpump ka handle toota hai",
        "gaon me peene ka paani nahi hai", "pipeline phat gayi hai paani sadak par",
        "nal jal yojana ka connection nahi mila", "kuan me paani sookh gaya",
        "water supply sirf das minute aati hai", "tanki ki safai nahi hoti paani badbu",
        "paani me mitti aa rahi hai", "sarkari nal toota hai paani waste ho raha",
        "borewell kharab hai mahilaon ko door jana padta", "paani ki kilat hai garmi me",
        "nal se paani tapak raha hai valve kharab", "jal nigam ko complaint ki paani nahi aaya",
        "pond ka paani ganda ho gaya peene layak nahi",
    ],
    "electricity": [
        "bijli gayi hai kal se", "power cut bahut ho raha hai", "transformer jal gaya hai",
        "bijli ka taar toota hai sadak par gira", "voltage bahut kam hai fan nahi chalta",
        "electricity bill galat aaya hai zyada", "meter kharab hai reading galat",
        "khambha jhuk gaya hai taar latak raha", "street light band hai andhera hai",
        "bijli vibhag sun nahi raha light nahi hai", "fuse ud gaya hai poora mohalla andhere me",
        "बिजली नहीं है दो दिन से", "high voltage se fridge jal gaya",
        "bijli ka connection nahi mila naya ghar", "taar me sparking ho rahi hai aag ka dar",
        "power supply baar baar kat ti hai", "transformer se tel leak ho raha hai",
        "bijli ka khambha sadak beech me hai", "low voltage se motor nahi chalti",
        "electric pole par taar uljhe hain", "raat bhar bijli nahi aayi bachche pareshan",
        "meter reader nahi aata bill andaze se", "bijli chori ho rahi hai katiya lagi hai",
        "solar light kharab hai chaurahe par", "inverter battery charge nahi hoti bijli kam",
        "line man nahi aaya taar toota pada hai", "bijli ka bill bharne ke baad bhi connection kata",
        "three phase supply nahi hai khet ki motor band", "dhuaan nikal raha hai transformer se",
        "bijli ke taar ped se takra rahe hain",
    ],
    "sanitation": [
        "kachra pada hai gali me", "naali band hai ganda paani bhara hai",
        "garbage not collected for a week", "kooda kachra sadak kinare dala hai",
        "naali ki safai nahi hui badbu aa rahi", "shauchalay band hai safai nahi",
        "toilet ka tank bhar gaya hai", "gande naale me machhar paida ho rahe",
        "kachra gaadi nahi aati mohalle me", "dustbin overflow ho raha hai",
        "कचरा पड़ा है नाली बंद है", "naali ka paani ghar me ghus raha hai",
        "safai karmchari nahi aata jhadu nahi lagti", "mrit janwar pada hai badbu hai",
        "gobar aur kachra talab kinare dala hai", "septic tank leak ho raha hai",
        "public toilet me paani aur safai nahi", "naali par dhakkan nahi hai bachche gir sakte",
        "kachre me aag lagayi dhuaan ho raha", "drain blocked hai barsaat me paani bharega",
        "gali me gandagi hai bimari failegi", "koode ka dher school ke paas hai",
        "naali saaf karne ki machine nahi aayi", "shauchalay ka darwaza toota hai",
        "kachra alag karne ka system nahi hai", "ganda paani khule me beh raha hai",
        "machhar ki dawai ka chhidkav nahi hua", "talab me kachra dala ja raha hai",
        "safai ke liye panchayat dhyan de", "naali me plastic bhara hai paani ruka hai",
    ],
    "other": [
        "school me teacher nahi aate", "hospital me dawai nahi milti",
        "ration card nahi bana hai", "pension band ho gayi hai budhi maa ki",
        "janm praman patra nahi mil raha", "bank me khata khul nahi raha",
        "bus nahi rukti gaon ke stop par", "aanganwadi me poshahar nahi mila",
        "kisan samman nidhi ki kist nahi aayi", "fasal bima ka paisa nahi mila",
        "panchayat bhawan band rehta hai", "awas yojana ki list me naam nahi hai",
        "स्कूल में अध्यापक नहीं आते", "ladli behna yojana ka form reject hua",
        "jan seva kendra par certificate nahi ban raha", "stray dogs ne bachcho ko kata",
        "bandar faslon ko nuksan kar rahe hain", "nilgai khet kha gayi hai",
        "post office me letter nahi pahucha", "mobile network nahi aata gaon me",
        "library band hai kitabein nahi hain", "khel maidan me kabza ho gaya hai",
        "anganwadi ki building jarjar hai", "ration ki dukaan par anaaj kam milta hai",
        "vidhwa pension ke liye daftar ke chakkar", "school me mid day meal kharab milta hai",
        "health centre me doctor nahi baithta", "sarkari daftar me kaam nahi hota rishwat mangte hain",
        "gaon me kabristan ki zameen par kabza", "mela maidan me vyavastha nahi hai",
    ],
}
CONTEXTS = [
    "", " school ke paas", " near the bus stand", " panchayat se nivedan hai",
    " please fix this soon", " mahino se pareshan hain", " ward number 4 me",
    " mandir wali gali me", " isse sabko dikkat ho rahi hai", " jald samadhan karein",
    " main chauraha par", " bachcho aur buzurgon ko dikkat hai",
]
PREFIXES = ["", "Complaint: ", "Problem hai - ", "Sir, ", ""]


def build_examples():
    examples = []
    for category, cores in CORES.items():
        made = []
        for i, core in enumerate(cores):
            made.append(core + CONTEXTS[i % len(CONTEXTS)])
            made.append(PREFIXES[i % len(PREFIXES)] + core + CONTEXTS[(i + 5) % len(CONTEXTS)])
        # 30 cores x 2 = 60 per category, de-duplicated while keeping order
        seen, unique = set(), []
        for text in made:
            text = " ".join(text.split())
            if text not in seen:
                seen.add(text)
                unique.append(text)
        for text in unique:
            examples.append({"text": text, "category": category})
    return examples


TOKEN_PATTERN = r"[a-z0-9\u0900-\u097f]{2,}"


def train_complaint():
    examples = build_examples()
    with open(os.path.join(BASE, "ml", "complaint_examples.json"), "w", encoding="utf-8") as fh:
        json.dump({"note": "Constructed labelled examples (English+Hinglish+Hindi script) "
                           "written from GramVerse categories; not real complaint data.",
                   "examples": examples}, fh, ensure_ascii=False, indent=1)
    texts = [e["text"] for e in examples]
    y = np.array([e["category"] for e in examples])
    X_tr, X_te, y_tr, y_te = train_test_split(
        texts, y, test_size=0.2, random_state=SEED, stratify=y)

    def make_vec():
        return TfidfVectorizer(token_pattern=TOKEN_PATTERN, ngram_range=(1, 2),
                               lowercase=True, min_df=1)

    lr = make_pipeline(make_vec(), LogisticRegression(max_iter=2000, C=10))
    lr.fit(X_tr, y_tr)
    mlp = make_pipeline(make_vec(),
                        MLPClassifier(hidden_layer_sizes=(32,), alpha=0.1,
                                      max_iter=1000, random_state=SEED))
    mlp.fit(X_tr, y_tr)
    metrics = {
        "tfidf_logistic_regression": round(float(lr.score(X_te, y_te)), 4),
        "tfidf_mlp_32": round(float(mlp.score(X_te, y_te)), 4),
    }
    print("complaint", metrics, "n=", len(texts))

    # Ship logistic regression (ties/better and far smaller); retrain on all.
    ship_mlp = metrics["tfidf_mlp_32"] > metrics["tfidf_logistic_regression"]
    final = make_pipeline(make_vec(),
                          MLPClassifier(hidden_layer_sizes=(32,), alpha=0.1,
                                        max_iter=1000, random_state=SEED)
                          if ship_mlp else LogisticRegression(max_iter=2000, C=10))
    final.fit(texts, y)
    vec, clf = final.steps[0][1], final.steps[1][1]
    vocab = {term: int(i) for term, i in vec.vocabulary_.items()}
    payload = {
        "classes": list(clf.classes_),
        "vocab": vocab,
        "idf": [round(float(v), 6) for v in vec.idf_],
        "meta": {
            "algorithm": ("TF-IDF(1-2 grams) + MLP(32)" if ship_mlp
                          else "TF-IDF(1-2 grams) + Logistic Regression"),
            "trained_on_examples": int(len(texts)),
            "data": "constructed examples (see ml/complaint_examples.json)",
            "holdout_accuracy": max(metrics.values()),
        },
    }
    if ship_mlp:
        payload["mlp"] = {
            "w1": [[round(float(v), 4) for v in row] for row in clf.coefs_[0]],
            "b1": [round(float(v), 6) for v in clf.intercepts_[0]],
            "w2": [[round(float(v), 4) for v in row] for row in clf.coefs_[1]],
            "b2": [round(float(v), 6) for v in clf.intercepts_[1]],
        }
    else:
        payload["coef"] = [[round(float(v), 6) for v in row] for row in clf.coef_]
        payload["intercept"] = [round(float(v), 6) for v in clf.intercept_]
    path = os.path.join(ML_DIR, "complaintModel.json")
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, separators=(",", ":"))
    print("complaintModel.json bytes:", os.path.getsize(path), "vocab:", len(vocab))

    sample_texts = ["paani nahi aa raha hand pump kharab hai",
                    "sadak tooti hai bade gaddhe hain",
                    "bijli gayi hai transformer jal gaya",
                    "kachra pada hai naali band hai",
                    "hospital me dawai nahi milti doctor nahi hai"]
    proba = final.predict_proba(sample_texts)
    sample_preds = []
    for text, p in zip(sample_texts, proba):
        j = int(np.argmax(p))
        sample_preds.append({"text": text, "category": str(clf.classes_[j]),
                             "confidence": round(float(p[j]), 4)})
    info = {
        "examples": int(len(texts)),
        "per_category": {c: int((y == c).sum()) for c in sorted(set(y.tolist()))},
        "train_rows": int(len(y_tr)), "test_rows": int(len(y_te)),
        "split": "stratified 80/20, seed 42",
        "data": "constructed (English+Hinglish+Hindi script), not real complaints",
        "models_holdout_accuracy": metrics,
        "shipped": payload["meta"]["algorithm"] + " retrained on all examples",
        "vocab_size": len(vocab), "json_bytes": os.path.getsize(path),
    }
    return info, sample_preds


def main():
    os.makedirs(ML_DIR, exist_ok=True)
    crop_info, crop_samples = train_crop()
    complaint_info, complaint_samples = train_complaint()
    with open(os.path.join(BASE, "ml", "metrics.json"), "w", encoding="utf-8") as fh:
        json.dump({"crop": crop_info, "complaint": complaint_info}, fh, indent=1)
    with open(os.path.join(ML_DIR, "samplePredictions.json"), "w", encoding="utf-8") as fh:
        json.dump({"crop": crop_samples, "complaint": complaint_samples}, fh, indent=1)
    print(json.dumps({"crop": crop_info, "complaint": complaint_info}, indent=1))


if __name__ == "__main__":
    main()
