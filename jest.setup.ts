// Variables d'environnement injectées avant les tests
// (évite le fail-fast de lib/signing.ts en production)
// Note : NODE_ENV est géré par Jest lui-même (lecture seule en TypeScript strict)
process.env.QR_SIGNING_SECRET  = 'test_signing_secret_for_jest_only_32chars'
process.env.QR_SECRET          = 'test_signing_secret_for_jest_only_32chars'
process.env.JWT_SECRET         = 'test_jwt_secret_for_jest_only'
process.env.INTERNAL_API_KEY   = 'test-internal-key'
process.env.SCANNER_API_KEY    = 'test-scanner-key'
