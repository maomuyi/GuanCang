// Read only the country needed. Geometry and queries stay on this device.
const earthLocal=((packed)=>{
  const credits=[
    {source:'URA · Master Plan 2019 Planning Area Boundary (No Sea), data.gov.sg · 2026-12-23 (simplified)',
     url:'https://data.gov.sg/datasets/d_4765db0e87b9c86336792efe8a1f7a66/view',
     license:'Singapore Open Data Licence 1.0',link:'https://data.gov.sg/open-data-licence'},
    {source:'Cheng R., Xiao C., Wang Y. & Hu Y. · CTAmap v2 (2026), Zenodo (simplified)',
     url:'https://doi.org/10.5281/zenodo.22179207',license:'CC BY 4.0',link:'https://creativecommons.org/licenses/by/4.0/'}
  ]
  const digits='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
  function reader(s){
    let i=0
    return ()=>{
      let bits=0,value=0,d
      do{
        d=digits.indexOf(s[i++])
        value|=(d&31)<<bits
        bits+=5
      }while(d>=32)
      return (value>>>1)^-(value&1)
    }
  }
  const cache=new Map()
  function decode(code){
    if(code!=='SG'&&code!=='CN')return null
    if(cache.has(code))return cache.get(code)
    const [scale,s,rows]=packed[code]
    const read=reader(s),arcs=[],areas=[],regions=[]
    for(const row of rows.split('\n')){
      const [id,zh,en,region,x,y,encoded]=row.split('|')
      const index=reader(encoded),rings=[],bbox=[180,90,-180,-90]
      for(let r=index();r>0;r--){
        const ring=[]
        for(let n=index();n>0;n--){
          const ref=index(),key=ref<0?~ref:ref
          if(key===arcs.length){
            const points=[]
            let lng=0,lat=0
            for(let k=read();k>0;k--){
              lng+=read();lat+=read()
              points.push([lng/scale,lat/scale])
            }
            arcs.push(points)
          }
          const arc=arcs[key]
          if(ring.length)ring.pop()
          if(ref<0)for(let j=arc.length-1;j>=0;j--)ring.push(arc[j])
          else for(const pair of arc)ring.push(pair)
        }
        for(const [lng,lat] of ring){
          if(lng<bbox[0])bbox[0]=lng
          if(lat<bbox[1])bbox[1]=lat
          if(lng>bbox[2])bbox[2]=lng
          if(lat>bbox[3])bbox[3]=lat
        }
        rings.push(ring)
      }
      const entry={id:code+'-'+id,zh,en,lng:x/scale,lat:y/scale,bbox,rings}
      if(region)areas.push({...entry,region:code+'-'+region})
      else regions.push(entry)
    }
    cache.set(code,{areas,regions})
    packed[code]=null
    return cache.get(code)
  }
  const areas=code=>decode(code)?.areas||[]
  const regions=code=>decode(code)?.regions||[]
  function find(code,lng,lat){
    if(!Number.isFinite(lng)||!Number.isFinite(lat))return null
    for(const area of areas(code)){
      const [w,s,e,n]=area.bbox
      if(lng<w||lng>e||lat<s||lat>n)continue
      let inside=false
      for(const ring of area.rings){
        for(let i=1;i<ring.length;i++){
          const [a,b]=ring[i-1],[c,d]=ring[i]
          if((b>lat)!==(d>lat)&&lng<a+(lat-b)*(c-a)/(d-b))inside=!inside
        }
      }
      if(inside)return area
    }
    return null
  }
  // Only call with an explicitly Chinese location. Do not infer a country
  // from arbitrary venue names or treat a provincial name as a city.
  function city(name){
    if(typeof name!=='string'||!name.trim())return null
    const key=name.trim()
    const matches=areas('CN').filter(a=>a.id!=='CN-710000'&&(a.zh===key||a.zh===key+'市'))
    return matches.length===1?matches[0]:null
  }
  return Object.freeze({areas,regions,city,find,credits})
})(/*PACKED*/)
