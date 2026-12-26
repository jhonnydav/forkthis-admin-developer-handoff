import type { Plugin } from 'vite'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const uri = '/__forkthis_demo/catalogue/v1'
import {isId, plain, validDish} from '../src/lib/paritySchema'

export function previewCatalogue(): Plugin {
  return { name:'forkthis-synthetic-preview-catalogue', apply:'serve',
    configureServer(server) {
      const dir = join(server.config.root,'.local-parity')
      const file = join(dir,'catalogue-v1.json')
      const read = () => {
        if (!existsSync(file)) return []
        const records: unknown = JSON.parse(readFileSync(file,'utf8'))
        if (!Array.isArray(records) || !records.every(validDish)) throw new Error('Invalid local preview data')
        return records
      }
      server.middlewares.use(async(req,res,next)=>{
        if(req.url?.split('?')[0] !== uri) return next()
        const origin=req.headers.origin ?? ''
        const allowed = /^http:\/\/(127\.0\.0\.1|localhost):(5181|5185|5294)$/.test(origin)
        res.setHeader('Cache-Control','no-store'); res.setHeader('Vary','Origin'); res.setHeader('Content-Type','application/json; charset=utf-8')
        const end=(code:number, body:unknown={})=>{res.statusCode=code; res.end(JSON.stringify(body))}
        if (!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress || '') || !/^(?:127\.0\.0\.1|localhost):5294$/.test(req.headers.host || '') || (origin && !allowed)) return end(403)
        if(allowed) res.setHeader('Access-Control-Allow-Origin',origin)
        try {
          if(req.method === 'GET') return end(200,{schemaVersion:1,items:read()})
          if(req.method !== 'POST') return end(405)
          if(origin !== 'http://'+req.headers.host || req.headers['content-type']?.split(';')[0] !== 'application/json') return end(403)
          let size=0; const chunks:Buffer[]=[]
          for await (const chunk of req) {const b=Buffer.from(chunk); size+=b.length; if(size>65536) return end(413); chunks.push(b)}
          let m:unknown; try{m=JSON.parse(Buffer.concat(chunks).toString('utf8'))} catch{return end(400)}
          if(!plain(m) || !(m.op === 'upsert' && validDish(m.item) || m.op === 'withdraw' && isId(m.id))) return end(422)
          const item = validDish(m.item) ? m.item : null
          const id = m.op === 'upsert' ? item!.id : m.id
          const records=read().filter(r=>r.id!==id)
          if(m.op === 'upsert' && item) {
            if(item.imageUrl && !existsSync(join(server.config.publicDir,new URL(String(item.imageUrl)).pathname.slice(1)))) item.imageUrl=null
            records.push(item)
          }
          mkdirSync(dir,{recursive:true, mode:0o700}); writeFileSync(file+'.new',JSON.stringify(records),{mode:0o600}); renameSync(file+'.new',file)
          return end(200,{ok:true})
        } catch {return end(500,{error:'Local QA catalogue unavailable.'})}
      })
    },
  }
}
