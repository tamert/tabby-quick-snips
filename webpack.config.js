const path = require('path')

module.exports = {
  entry: './src/index.ts',
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: 'index.js',
    libraryTarget: 'commonjs2',
  },
  resolve: {
    extensions: ['.ts', '.js'],
  },
  externals: {
    '@angular/common': '@angular/common',
    '@angular/core': '@angular/core',
    fs: 'commonjs fs',
    'tabby-core': 'tabby-core',
    'tabby-settings': 'tabby-settings',
    'tabby-terminal': 'tabby-terminal',
  },
  module: {
    rules: [
      {
        test: /\.ts$/,
        use: 'ts-loader',
        exclude: /node_modules/,
      },
    ],
  },
}
