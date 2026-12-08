const { cloud, login_cellphone } = require('../main')
const fs = require('node:fs')
const path = require('node:path')
const { parseArgs } = require('node:util')
const logger = require('../util/logger.js')

const MUSIC_FILE_EXTENSIONS = new Set(['.mp3', '.flac'])

function getAllMusicFiles(dir) {
  return fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(
      (entry) =>
        entry.isFile() && MUSIC_FILE_EXTENSIONS.has(path.extname(entry.name)),
    )
    .map((entry) => path.join(entry.parentPath, entry.name))
}

async function uploadArrayOfFile(token, arrayOfFiles) {
  let failedFiles = []
  let failed = 0
  const fileCount = arrayOfFiles.length
  for (const [index, file] of arrayOfFiles.entries()) {
    try {
      await cloud({
        songFile: {
          name: path.basename(file),
          data: fs.readFileSync(file),
        },
        cookie: token.body.cookie,
      })
    } catch (error) {
      logger.info(error)
      failed += 1
      failedFiles.push(file)
    }
    logger.info(`Uploaded ${index + 1}/${fileCount} songs`)
  }
  return { failedFiles, failed }
}

function printHelp() {
  console.log(`Usage: node module_example/multi_song_upload.js [options]

Options:
  --country_code <string>  The country code of your phone number (default: "86")
  --phone_number <string>  Your phone number (required)
  --password <string>      Your password (required)
  --file <string>          The absolute path to the single music file to be uploaded
  --dir <string>           The absolute path to the directory of music files to be uploaded
  -h, --help               Show help`)
}

function getParsedArgs() {
  const { values } = parseArgs({
    options: {
      country_code: { type: 'string', default: '86' },
      phone_number: { type: 'string' },
      password: { type: 'string' },
      file: { type: 'string' },
      dir: { type: 'string' },
      help: { type: 'boolean', short: 'h', default: false },
    },
  })

  if (values.help) {
    printHelp()
    process.exit(0)
  }

  if (!values.phone_number || !values.password) {
    console.error('Missing required arguments: --phone_number and --password')
    printHelp()
    process.exit(1)
  }

  if (values.file && values.dir) {
    console.error('Arguments --file and --dir are mutually exclusive')
    process.exit(1)
  }

  return values
}

async function main() {
  const args = getParsedArgs()
  const token = await login_cellphone({
    countrycode: args.country_code,
    phone: args.phone_number,
    password: args.password,
  })
  const files = args.file ? [args.file] : getAllMusicFiles(args.dir)
  const fileCount = files.length

  logger.info(`Found ${fileCount} files, uploading...`)
  let res = await uploadArrayOfFile(token, files)
  if (res.failed) {
    logger.info(`Failed to upload ${res.failed} songs, retrying...`)
    res = await uploadArrayOfFile(token, res.failedFiles)
  }

  logger.info(`Uploaded ${fileCount - res.failed} songs`)
  logger.info(
    `Failed to upload ${res.failed} songs, you can reupload the files below`,
  )
  for (const failedFile of res.failedFiles) {
    logger.info(failedFile)
  }
}
main()
