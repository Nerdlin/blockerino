module.exports = function(api) {
  // the caller is part of the cache key, so the web and the phones each keep their own result
  const web = api.caller((caller) => caller?.platform === 'web');
  return {
    presets: [
      // the preset adds the worklets plugin by itself; for the web it is added below with an option of its own
      ['babel-preset-expo', { jsxRuntime: 'automatic', unstable_transformImportMeta: true, ...(web && { worklets: false, reanimated: false }) }]
    ],
    plugins: [
      'babel-plugin-transform-import-meta',
      ['babel-plugin-react-compiler', { ReactCompiler: true }],
      // A phone runs worklets in a second engine and needs their source text; a browser never reads it (326 KB of the first download).
      ...(web ? [['react-native-worklets/plugin', { omitNativeOnlyData: true }]] : [])
    ]
  };
};
