---
title: "Data Science, NumPy, Pandas, SciPy, Matplotlib, R, ML & Generative AI Best Practices"
category: principle
tags:
  [
    principles,
    data-science,
    numpy,
    pandas,
    scipy,
    matplotlib,
    statistics,
    r,
    ai,
    machine-learning,
    genai,
    llm,
    rag,
  ]
summary: "Comprehensive Data Science, Statistics, R, Machine Learning & Generative AI guide covering NumPy/R vectorization, Pandas Copy-on-Write & Parquet schemas, SciPy numerical stability & reproducible seeds, Matplotlib OO API, leak-free ML pipelines, safe model serving, and LLM structured outputs/RAG/prompt-injection defense."
isCore: false
patterns:
  - patternName: "NumPy & R Vectorization Over Row-by-Row Loops (Broadcasting, Views vs Copies & vapply)"
    classification: Data Science & AI Idiom
    problemSignals:
      [
        "iterating row by row over NumPy array or Pandas DataFrame with iterrows",
        "mutating NumPy slice view unintentionally corrupting parent array",
        "growing R vector inside for loop or using untyped sapply instead of vapply",
      ]
    whenToUse: "Express numerical transforms as vectorized NumPy ufuncs/broadcasting (explicitly calling `.copy()` when isolating a slice view) and in R use vectorized operations, preallocated vectors, explicit `na.rm = TRUE`, and type-safe `vapply(...)` instead of `sapply(...)`."
    stopRule: "Only drop to Cython/Numba/Rust extensions after profiling proves vectorized NumPy or R operations are still a bottleneck."
  - patternName: "Pandas Copy-on-Write, Explicit Dtypes/Schemas & Chunked Parquet Over Giant CSVs"
    classification: Data Science & AI Idiom
    problemSignals:
      [
        "Pandas SettingWithCopyWarning chained assignment df[cond][col] = val",
        "loading multi-gigabyte CSV into RAM without dtypes or chunksize",
        "silent NaN type coercion turning integer IDs into floats in Pandas",
      ]
    whenToUse: "Enable Pandas Copy-on-Write (`pd.options.mode.copy_on_write = True`), mutate via single `.loc[mask, col] = val`, declare explicit `dtype` / nullable dtypes (`Int64`, `string`), validate dataframe schemas at ingestion, and prefer typed columnar Parquet (or chunked reading / Polars) over giant raw CSVs."
    stopRule: "Avoid chaining 10 unreadable inline lambdas in one Pandas expression—name intermediate steps or use `.pipe(clean_orders)`."
  - patternName: "SciPy Numerical Stability (linalg.solve, Log-Space) & Fixed PRNG Seeds for Reproducibility"
    classification: Data Science & AI Idiom
    problemSignals:
      [
        "inverting matrix with np.linalg.inv(A) @ b instead of scipy.linalg.solve",
        "underflow multiplying tiny probabilities instead of log-space logsumexp",
        "unseeded global random state making experiments non-reproducible",
        "misinterpreting p-value correlation as causation or ignoring multiple testing",
      ]
    whenToUse: "Solve linear systems with `scipy.linalg.solve` (never explicit matrix inversion), compute likelihoods in log-space (`scipy.special.logsumexp`), pass explicit `np.random.default_rng(seed)` generators (never mutating global `np.random.seed`), and report confidence intervals / effect sizes alongside statistical tests."
    stopRule: "Never treat `p < 0.05` across dozens of unadjusted hypotheses as proof of causality without correction or controlled experiments."
  - patternName: "Matplotlib Object-Oriented Subplots (fig, ax), Explicit Close & Honest Statistical Charts"
    classification: Data Science & AI Idiom
    problemSignals:
      [
        "stateful global plt.plot calls leaking figures across web requests or batch loops",
        "forgetting plt.close(fig) causing server memory leaks in Matplotlib",
        "truncated y-axis bar chart or unlabeled axes distorting data comparisons",
      ]
    whenToUse: "Use Matplotlib's explicit Object-Oriented API (`fig, ax = plt.subplots()`), always call `plt.close(fig)` after saving in batch/server code, start bar-chart baselines at zero, label axes with units, and pick colorblind-safe palettes (`viridis`, `cividis`, Okabe-Ito)."
    stopRule: "Avoid 3D pie charts or dual-axis plots that visually exaggerate correlations—use small-multiples subplots instead."
  - patternName: "Leak-Free Train/Val/Test Pipelines (ColumnTransformer) & Imbalanced-Aware ML Metrics"
    classification: Data Science & AI Idiom
    problemSignals:
      [
        "data leakage fitting scaler imputer or encoder on full dataset before train test split",
        "random train test split on time-series data leaking future observations",
        "evaluating imbalanced fraud or medical classifier solely by raw accuracy",
      ]
    whenToUse: "Split Train/Validation/Test first (chronologically for time-series, stratified for imbalanced labels), wrap all preprocessing + estimator inside a `scikit-learn` `Pipeline` / `ColumnTransformer` so `fit` runs strictly on training folds, compare against a simple baseline, and choose task-aligned metrics (Precision/Recall/PR-AUC/F1, RMSE/MAE)."
    stopRule: "Never tune hyperparameters on the held-out test set—use cross-validation or a dedicated validation split."
  - patternName: "Safe Model Serialization (safetensors / ONNX Over Untrusted pickle) & Drift Monitoring"
    classification: Data Science & AI Idiom
    problemSignals:
      [
        "loading untrusted ML model with pickle.loads or joblib allowing arbitrary code execution",
        "unversioned model binary overwritten in place with no feature schema validation",
        "silent production accuracy degradation from covariate or label drift",
      ]
    whenToUse: "Serialize and serve weights via safe non-executable formats (`safetensors`, `ONNX`, `SavedModel`) rather than untrusted `pickle`, version every model artifact alongside its input schema and training commit, enforce inference timeouts/batch caps, and monitor input feature distributions for drift."
    stopRule: "Never call `pickle.load` or `torch.load(..., weights_only=False)` on artifacts downloaded from untrusted or external sources."
  - patternName: "Generative AI & LLM Engineering: Schema-Validated Structured Outputs & Prompt-Injection Defense"
    classification: Data Science & AI Idiom
    problemSignals:
      [
        "parsing free-form LLM markdown output with fragile regex instead of JSON schema",
        "concatenating untrusted user or retrieved text directly into trusted system prompt",
        "shipping LLM prompts without deterministic eval dataset or timeout budget",
      ]
    whenToUse: "Separate trusted system instructions from untrusted user/retrieved data (explicit delimiters/roles), enforce JSON Schema / Pydantic / Zod structured outputs with bounded retries, validate every LLM tool-call argument against strict server-side authorization, and gate prompt changes on an automated evaluation suite."
    stopRule: "Never trust an LLM to enforce security boundaries or execute destructive mutations without deterministic code checks and human confirmation."
  - patternName: "Grounded RAG Citations, Embeddings Hygiene, PII Redaction & Token/Latency Budgets"
    classification: Data Science & AI Idiom
    problemSignals:
      [
        "RAG pipeline stuffing entire unchunked documents into LLM context window",
        "sending raw PII credentials or customer secrets to third-party LLM APIs",
        "hallucinated RAG answers lacking retrieved document source citations",
      ]
    whenToUse: "Chunk documents with semantic boundaries and metadata filters, combine dense embeddings with lexical BM25 hybrid retrieval + reranking, require source-ID citations (allowing 'insufficient evidence' abstention), redact PII/secrets before external calls, and cap context tokens, retries, and latency budgets."
    stopRule: "Never assume larger context windows eliminate retrieval noise—irrelevant chunks degrade answer accuracy and multiply token cost."
---

# Data Science, NumPy, Pandas, SciPy, Matplotlib, R, ML & Generative AI Best Practices

Grounded in the complete Data Science, NumPy, Pandas, SciPy, Matplotlib, Statistics, R, Machine Learning, and Generative AI curriculum. Reliable analytical and AI systems combine **vectorized computation, zero data leakage, safe artifact formats, and deterministic boundary validation**.

## 1. NumPy & R Vectorization Over Row Loops

- Replace Python `for` loops and `df.iterrows()` with vectorized NumPy broadcasting/ufuncs; call `.copy()` explicitly whenever mutating a slice that must not alias the parent array.
- In **R**, preallocate output vectors, use vectorized functions with explicit `na.rm = TRUE`, and prefer `vapply(x, fn, numeric(1))` over type-unstable `sapply(x, fn)`.

## 2. Pandas Copy-on-Write, Schemas & Parquet

- Enable `pd.options.mode.copy_on_write = True`, assign via `.loc[mask, "col"] = value` (never chained `df[mask]["col"] = value`), declare explicit `dtype`s, and store/read large tabular datasets in typed Parquet (or chunked streams) rather than raw CSVs.

## 3. SciPy Numerical Stability & Reproducible Seeds

- Solve linear equations with `scipy.linalg.solve(A, b)` rather than `np.linalg.inv(A) @ b`, work in log-space (`logsumexp`) for small probabilities, and pass isolated `rng = np.random.default_rng(42)` generators instead of mutating global random state.

## 4. Matplotlib OO Subplots & Honest Visualization

```python
fig, ax = plt.subplots(figsize=(8, 4))
ax.bar(categories, counts)
ax.set_ylim(bottom=0)
ax.set_ylabel("Orders (count)")
fig.savefig("orders.png", dpi=150, bbox_inches="tight")
plt.close(fig)
```

## 5. Leak-Free ML Pipelines & Task-Aligned Metrics

```python
pipeline = Pipeline([
    ("prep", ColumnTransformer([("num", StandardScaler(), numeric_cols)])),
    ("clf", LogisticRegression(max_iter=500)),
])
pipeline.fit(X_train, y_train)
```

- Always split Train/Validation/Test **before** scaling, imputing, or feature selection (chronological split for time-series), and evaluate imbalanced problems with Precision, Recall, F1, and PR-AUC rather than raw accuracy.

## 6. Safe Model Serialization & Drift Monitoring

- Use `safetensors` or `ONNX` instead of untrusted `pickle` files (which execute arbitrary code on load). Version models alongside feature schemas and monitor input drift in production.

## 7. Generative AI: Structured Outputs & Prompt-Injection Defense

- Treat all user input and retrieved RAG documents as **untrusted data**, never trusted instructions.
- Validate every structured LLM response and tool-call payload with Zod/Pydantic schemas and enforce authorization in deterministic server code.

## 8. Grounded RAG, PII Redaction & Token Budgets

- Pair semantic chunking + hybrid retrieval (BM25 + embeddings) with source-ID citations and explicit abstention when context is missing.
- Redact secrets/PII before sending prompts to external providers and enforce hard token, retry, and latency budgets.
