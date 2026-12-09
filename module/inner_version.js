const pkg = require('../package.json')

module.exports = async () => ({
  code: 200,
  status: 200,
  body: {
    code: 200,
    data: {
      version: pkg.version,
    },
  },
})
