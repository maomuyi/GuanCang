// The parent alone has network access. Its fixed request contains no app state.
window.previewRates=async()=>{
  const response=await fetch('https://api.frankfurter.dev/v2/rates?base=SGD&quotes=CNY,USD,EUR,JPY,THB,MYR,HKD,GBP,KRW',{
    credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',
    signal:AbortSignal.timeout(12000)
  })
  if(!response.ok)throw Error('Rates unavailable')
  const body=await response.text()
  if(body.length>8192)throw Error('Invalid quotes')
  return JSON.parse(body)
}
