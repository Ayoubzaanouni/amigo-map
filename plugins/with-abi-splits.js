/**
 * Plugin Expo : un APK par architecture de processeur (« ABI splits »).
 *
 * Sans lui, l'APK contient le code natif de 4 architectures (≈ 150 Mo dont
 * ≈ 110 inutiles sur un téléphone donné). Avec lui, Gradle produit :
 *   app-arm64-v8a-release.apk    (téléphones 64 bits : quasi tous depuis 2017)
 *   app-armeabi-v7a-release.apk  (anciens téléphones 32 bits)
 *
 * Activé uniquement par la variable ANDROID_ABI_SPLITS=1 (workflow de release).
 * Sans effet sur l'AAB (Google Play découpe déjà par appareil).
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// amigo: abi-splits';
const SPLITS = `
    ${MARKER}
    splits {
        abi {
            enable true
            reset()
            include "arm64-v8a", "armeabi-v7a"
            universalApk false
        }
    }
`;

module.exports = function withAbiSplits(config) {
  return withAppBuildGradle(config, (cfg) => {
    const gradle = cfg.modResults.contents;
    if (!gradle.includes(MARKER)) {
      // Insertion juste après l'ouverture du bloc « android { ».
      cfg.modResults.contents = gradle.replace(/^android\s*\{/m, (match) => `${match}${SPLITS}`);
    }
    return cfg;
  });
};
