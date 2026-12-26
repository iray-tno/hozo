module.exports = ({ config }) =>
  process.env.HOZO_DASHBOARD_PAGES === '1'
    ? { ...config, experiments: { ...config.experiments, baseUrl: '/hozo/dashboard' } }
    : config
