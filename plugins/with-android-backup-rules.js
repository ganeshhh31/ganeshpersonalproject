const fs = require("fs");
const path = require("path");
const {
  AndroidConfig,
  withAndroidManifest,
  withDangerousMod,
} = require("expo/config-plugins");

module.exports = function withAndroidBackupRules(config) {
  config = withAndroidManifest(config, (config) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(
      config.modResults,
    );
    application.$["android:fullBackupContent"] =
      "@xml/pankaj_backup_rules";
    application.$["android:dataExtractionRules"] =
      "@xml/pankaj_data_extraction_rules";
    return config;
  });

  return withDangerousMod(config, [
    "android",
    async (config) => {
      const resourceDirectory = path.join(
        config.modRequest.platformProjectRoot,
        "app",
        "src",
        "main",
        "res",
        "xml",
      );
      fs.mkdirSync(resourceDirectory, { recursive: true });

      for (const fileName of [
        "pankaj_backup_rules.xml",
        "pankaj_data_extraction_rules.xml",
      ]) {
        fs.copyFileSync(
          path.join(__dirname, "android", fileName),
          path.join(resourceDirectory, fileName),
        );
      }

      return config;
    },
  ]);
};
