// Imported first by test/run.mts. lib/openhelm-analytics reads its measurement id once, at import,
// and is switched off without one, so the emission tests need an id set before anything else loads.
// This is a test-only placeholder, not a real GA4 property, and nothing is sent anywhere.
process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ??= "G-TESTONLY00";
