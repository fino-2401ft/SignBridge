const path = require('path');

const expoPreset = require.resolve('babel-preset-expo', {
  paths: [path.join(__dirname, 'node_modules/expo')],
});

module.exports = function (api) {
  api.cache(true);
  return {
    presets: [expoPreset],
    plugins: ['react-native-worklets-core/plugin'],
  };
};
