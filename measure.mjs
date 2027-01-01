// Node 20+   node measure.mjs [path-to-en.txt]
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { brotliCompressSync } from 'node:zlib'
const url = 'https://raw.githubusercontent.com/lorenbrichter/Words/f4976d6a6d34beb431dec8d4b443a138f4dc8bee/Words/en.txt'
const raw = process.argv[2] ? readFileSync(process.argv[2]) : Buffer.from(await (await fetch(url)).arrayBuffer())
if (createHash('sha256').update(raw).digest('hex') !== 'b78af5ad2f66bed4e64fd48334af7d5620a91c45e7a578c084b9b72f9abcd5dd') throw Error('Unexpected dictionary')
const words = new Set(raw.toString().split(/\r?\n/).map(w=>w.trim().toLowerCase()).filter(w=>/^[a-z]{3,}$/.test(w)))
const data = Buffer.from([...words].sort().join('\n'))
console.log({words:words.size, bytes:data.length, brotli:brotliCompressSync(data).length})
for (const length of [2,3]) {
  const counts = new Map()
  for (const w of words) {
    const unique = new Set()
    for(let i=0;i<=w.length-length;i++) unique.add(w.slice(i,i+length))
    for(const s of unique) counts.set(s,(counts.get(s)??0)+1)
  }
  const values = [...counts.values()]
  console.log(length, values.length, [10,50,200].map(t=>values.filter(n=>n>=t).length), ['qu','ing','ion','xyz'].map(s=>counts.get(s)))
}
for (const p of [1e-3,1e-4,1e-6]) {
  const m = 8*Math.ceil(-words.size*Math.log(p)/(8*Math.LN2**2))
  const k = Math.round(m/words.size*Math.LN2)
  const bits = Buffer.alloc(m/8)
  function probe(w,insert=false) {
    const hash = createHash('shake256',{outputLength:k*4}).update(w).digest()
    for(let i=0;i<k;i++) {
      const pos = hash.readUInt32LE(i*4)%m
      const mask = 1<<(pos%8)
      if(insert) bits[pos>>>3] |= mask
      else if(!(bits[pos>>>3]&mask)) return false
    }
    return true
  }
  for(const w of words) probe(w,true)
  for(const w of words) if(!probe(w)) throw Error(w)
  let hits=0, tested=0
  for(let i=0;tested<1000000;i++) {
    let w='zzq'
    for(let n=i;n;n=Math.floor(n/26)) w+=String.fromCharCode(97+n%26)
    if(words.has(w)) continue
    tested++
    if(probe(w)) hits++
  }
  console.log({p,m,k,bytes:bits.length,hits,tested})
}
