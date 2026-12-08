const crypto = require('node:crypto')
const os = require('node:os')

class AdvancedClientSignGenerator {
  /**
   * 获取本机MAC地址
   */
  static getRealMacAddress() {
    try {
      const interfaces = os.networkInterfaces()
      for (let interfaceName in interfaces) {
        const interfaceItem = interfaces[interfaceName]
        for (let i = 0; i < interfaceItem.length; i++) {
          const alias = interfaceItem[i]
          // 排除内部地址和无效地址
          if (
            alias.mac &&
            alias.mac !== '00:00:00:00:00:00' &&
            !alias.internal
          ) {
            return alias.mac.toUpperCase()
          }
        }
      }
      return null
    } catch (error) {
      console.warn('获取MAC地址失败:', error.message)
      return null
    }
  }

  /**
   * 生成随机MAC地址
   */
  static generateRandomMac() {
    const bytes = crypto.randomBytes(6)
    // 确保第一个字节是单播地址（最低位为0）
    bytes[0] &= 0xfe
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0'))
      .join(':')
      .toUpperCase()
  }

  /**
   * 获取MAC地址（优先真实，否则随机）
   */
  static getMacAddress() {
    const realMac = this.getRealMacAddress()
    if (realMac) {
      return realMac
    }
    console.warn('无法获取真实MAC地址，使用随机生成')
    return this.generateRandomMac()
  }

  /**
   * 字符串转HEX编码
   */
  static stringToHex(str) {
    return Buffer.from(str, 'utf8').toString('hex').toUpperCase()
  }

  /**
   * SHA-256哈希
   */
  static sha256(data) {
    return crypto.hash('sha256', data, 'hex')
  }

  /**
   * 生成随机设备ID
   */
  static generateRandomDeviceId() {
    const hex = crypto.randomBytes(17).toString('hex').toUpperCase()
    const partLengths = [4, 4, 4, 4, 4, 4, 4, 5] // 各部分长度
    let offset = 0
    return partLengths
      .map((length) => {
        const part = hex.slice(offset, offset + length)
        offset += length
        return part
      })
      .join('_')
  }

  /**
   * 生成随机clientSign（优先使用真实MAC，否则随机）
   */
  static generateRandomClientSign(secretKey = '') {
    // 获取MAC地址（优先真实，否则随机）
    const macAddress = this.getMacAddress()

    // 生成随机设备ID
    const deviceId = this.generateRandomDeviceId()

    // 转换设备ID为HEX
    const hexDeviceId = this.stringToHex(deviceId)

    // 构造签名字符串
    const signString = `${macAddress}@@@${hexDeviceId}`

    // 生成哈希
    const hash = this.sha256(signString + secretKey)

    return `${signString}@@@@@@${hash}`
  }

  /**
   * 批量生成多个随机签名
   */
  static generateMultipleRandomSigns(count, secretKey = '') {
    const signs = []
    for (let i = 0; i < count; i++) {
      signs.push(this.generateRandomClientSign(secretKey))
    }
    return signs
  }

  /**
   * 使用指定参数生成签名
   */
  static generateWithCustomDeviceId(macAddress, deviceId, secretKey = '') {
    const hexDeviceId = this.stringToHex(deviceId)
    const signString = `${macAddress}@@@${hexDeviceId}`
    const hash = this.sha256(signString + secretKey)
    return `${signString}@@@@@@${hash}`
  }

  /**
   * 验证签名格式是否正确
   */
  static validateClientSign(clientSign) {
    try {
      const parts = clientSign.split('@@@@@@')
      if (parts.length !== 2) return false

      const [infoPart, hash] = parts
      const infoParts = infoPart.split('@@@')
      if (infoParts.length !== 2) return false

      const [mac, hexDeviceId] = infoParts

      // 验证MAC地址格式
      const macRegex = /^([0-9A-F]{2}:){5}[0-9A-F]{2}$/
      if (!macRegex.test(mac)) return false

      // 验证哈希格式
      const hashRegex = /^[0-9a-f]{64}$/
      if (!hashRegex.test(hash)) return false

      return true
    } catch (error) {
      return false
    }
  }
}

module.exports = AdvancedClientSignGenerator
