const { transformIgnorePatterns } = require('jest-expo/jest-preset')

module.exports = {
  preset: 'jest-expo',
  // Hozo's packages are ES modules, so Jest transforms them, as it does Expo's.
  transformIgnorePatterns: transformIgnorePatterns.map((pattern) =>
    pattern.replace('(?!', '(?!@hozo|'),
  ),
}
