/* pdf.js로 PDF를 조각조각 연다. 파일(File)이나, 담아 둔 사본(get: 몇째 바이트부터 몇째까지)에서 읽는다 */
export const PJ='/lib/pdfjs/';let L;
export async function lib(){if(!L){L=await import(PJ+'pdf.js');globalThis.pdfjsLib=L;L.GlobalWorkerOptions.workerSrc=PJ+'pdf.worker.js'}return L}
/** m: 크기(size)와 조각(ch). lost: 조각을 읽지 못했을 때, 다시 해 보는 함수를 받는다 */
export async function openPdf(m,opts={},get,lost){await lib();const ch=m.ch||512*1024;get??=(a,b)=>m.slice(a,b).arrayBuffer().then(u=>new Uint8Array(u));
  class R extends L.PDFDataRangeTransport{requestDataRange(a,b){const go=()=>get(a,b).then(u=>this.onDataRange(a,u)).catch(e=>lost?lost(go):console.warn(e));go()}}
  const first=await get(0,Math.min(ch,m.size));
  return L.getDocument({range:new R(m.size,first),length:m.size,rangeChunkSize:ch,disableAutoFetch:true,disableStream:true,wasmUrl:PJ+'wasm/',enableXfa:false,isEvalSupported:false,...opts}).promise}
