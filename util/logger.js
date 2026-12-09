const { styleText } = require('node:util')

const logger = {
  debug: (msg, ...args) =>
    console.info(styleText('cyan', '[DEBUG]'), msg, ...args),
  info: (msg, ...args) =>
    console.info(styleText('green', '[INFO]'), msg, ...args),
  warn: (msg, ...args) =>
    console.info(styleText('yellow', '[WARN]'), msg, ...args),
  error: (msg, ...args) =>
    console.error(styleText('red', '[ERROR]'), msg, ...args),
  success: (msg, ...args) =>
    console.log(styleText(['bold', 'green'], '[SUCCESS]'), msg, ...args),
  critical: (msg, ...args) =>
    console.error(styleText(['bold', 'bgRed'], '[CRITICAL]'), msg, ...args),
}

module.exports = logger
