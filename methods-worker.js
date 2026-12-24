import {evaluateMethods} from './methods.js?v=7'
self.onmessage=({data})=>postMessage(evaluateMethods(data.rows,data.config))
