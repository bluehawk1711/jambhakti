const { withProjectBuildGradle } = require("expo/config-plugins");

module.exports = function withAdMobCompat(config) {
  return withProjectBuildGradle(config, (config) => {
    // Force play-services-ads to 24.7.0 (compatible with Kotlin 2.1.20 used by RN 0.86)
    // react-native-google-mobile-ads@16.5.0 pulls play-services-ads:25.4.0 which requires Kotlin 2.3.0
    const subprojectsBlock = `
subprojects {
    configurations.all {
        resolutionStrategy {
            force 'com.google.android.gms:play-services-ads:24.7.0'
        }
    }
}`;

    if (!config.modResults.contents.includes("play-services-ads:24.7.0")) {
      // Insert after buildscript but before allprojects or before closing brace
      if (config.modResults.contents.includes("allprojects {")) {
        config.modResults.contents = config.modResults.contents.replace(
          /allprojects\s*\{/,
          `allprojects {\n${subprojectsBlock}`
        );
      } else {
        // Fallback: append before the last closing brace
        const lastBrace = config.modResults.contents.lastIndexOf("}");
        config.modResults.contents =
          config.modResults.contents.slice(0, lastBrace) +
          subprojectsBlock +
          "\n" +
          config.modResults.contents.slice(lastBrace);
      }
    }

    return config;
  });
};
