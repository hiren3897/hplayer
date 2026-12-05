const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const Dotenv = require('dotenv-webpack');
const ESLintPlugin = require('eslint-webpack-plugin');
const packageJson = require('./package.json');
const webpack = require('webpack');

/**
 * Build Datetime string to include in banner/licence and websocket
 * @returns {string}
 */
function getBuildDatetime() {
  let hours, minutes;
  const now = new Date();
  hours = now.getHours();
  hours = (hours >= 10) ? hours : '0' + hours;
  minutes = now.getMinutes();
  minutes = (minutes >= 10) ? minutes : '0' + minutes;
  let day = now.getDate();
  day = (day >= 10) ? day : '0' + day;
  const years = now.getFullYear();
  let months = now.getUTCMonth() + 1;
  months = (months >= 10) ? months : '0' + months;
  return `${years}-${months}-${day}-${hours}-${minutes}`;
}

const GitRevisionPlugin = require('git-revision-webpack-plugin');
const gitRevisionPlugin = new GitRevisionPlugin.GitRevisionPlugin();

/**
 * WIP
 * Version of player `1.0.${getBuildDatetime}`
 * @type {string}
 */
const version = packageJson.version.slice(0, -1) + getBuildDatetime();

module.exports = {
  plugins: [
    // new CleanWebpackPlugin(),
    new HtmlWebpackPlugin({
      filename: 'index.html',
      inject: true,
      template: path.resolve(__dirname, 'src/index.html')
    }),
    new Dotenv({
      // path: './some.other.env', // load this now instead of the ones in '.env'
      safe: false, // load '.env.example' to verify the '.env' variables are all set. Can also be a string to a different file.
      allowEmptyValues: true, // allow empty variables (e.g. `FOO=`) (treat it as empty string, rather than missing)
      systemvars: false, // load all the predefined 'process.env' variables which will trump anything local per dotenv specs.
      silent: false, // hide any errors
      defaults: true // load '.env.defaults' as the default values if empty.
    }),
    new ESLintPlugin({
      extensions: ['**/*js'],
      exclude: ['/node_modules/'],
      useEslintrc: false
    }),
    new webpack.DefinePlugin({
      'process.env.VERSION': JSON.stringify(version),
      'process.env.commitHash': JSON.stringify(gitRevisionPlugin.commithash()),
    }),
    new webpack.BannerPlugin({
      banner: () => {
        return `HPlayer 
  Version: ${version}  
  commitHash: ${gitRevisionPlugin.commithash()}`;
      },
      raw: false
    }),
  ],
  module: {
    rules: [
      {
        test: /\.js$/,
        exclude: /[\\/]node_modules[\\/]/,
        use: { loader: 'babel-loader' }
      },
      {
        test: /\.json$/,
        use: ['json-loader'],
        type: 'javascript/auto'
      },
    ]
  },
  output: {
    clean: true,
    path: path.resolve(__dirname, 'dist'),
    filename: 'HPlayer.bundle.js',
    library: {
      name: 'HPlayer',
      type: 'umd',
      export: 'default',
      umdNamedDefine: true
    },
    globalObject: 'this'
  }
};
