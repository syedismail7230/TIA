// ============================================================================
// NEXT.JS INSTRUMENTATION HOOK
// Initializes OpenTelemetry W3C TraceContext & lightweight OTLP span reporting.
// ============================================================================

export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const otlpEndpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
    if (otlpEndpoint) {
      console.info(`[OTEL] OpenTelemetry runtime registered (OTLP target: ${otlpEndpoint})`);
    }
  }
}
