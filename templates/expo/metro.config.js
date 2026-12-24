const { getDefaultConfig } = require('expo/metro-config')
const { withHozo } = require('@hozo/metro/config')

module.exports = withHozo(getDefaultConfig(__dirname), { css: 'src/theme.css' })
