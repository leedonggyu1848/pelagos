import { narrow, shark } from './models/swimmers.js'
import { plated } from './models/shields.js'
import { dunkleo } from './models/dunkleo.js'
import { luminousFish } from './models/lantern.js'
import { angler } from './models/angler.js'

const build = {
  pikaia: narrow,
  conodont: narrow,
  saca: plated,
  bothrio: plated,
  shark,
  dunkleo,
  viper: luminousFish,
  lantern: luminousFish,
  angler,
}

export function fish(id) {
  return build[id](id)
}
