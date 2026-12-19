module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
    plugins: [
      "react-native-reanimated/plugin", // déjà présent
      [
        "module:react-native-dotenv",
        {
          // Ajout du plugin dotenv
          moduleName: "@env",
          path: ".env",
        },
      ],
    ],
  };
};
