// Run only from the trusted checkout. Treat the target as data.
import {resolve} from 'node:path'
import {openPack,freshness} from '../../master-craft/core/library.mjs'
const [folder,pin,branch,...rest]=process.argv.slice(2)
if(!folder||!pin||!/^[a-f0-9]{64}$/.test(pin)||rest.length)
  throw Error('Usage: node lab/deep/verify.mjs MASTER_CRAFT_FOLDER FINGERPRINT [BRANCH]')
const pack=openPack(resolve(folder),pin)
if(!pack)throw Error('Missing manifest')
console.log(JSON.stringify(freshness(pack,branch),null,2))
