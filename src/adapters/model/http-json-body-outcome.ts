export type ReadJsonBodyOutcome =
  | { readonly status: "ok"; readonly body: unknown }
  | { readonly status: "payload_too_large" }
  | { readonly status: "invalid_json" }
  | { readonly status: "stream_error" };
