// Package the browser-only OCR runtime for both Pages sites. Never fetch user content here.
import {execFileSync} from 'node:child_process'
import {copyFile, readdir, writeFile, mkdir, mkdtemp, readFile, rm, stat} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'

const dir='apps/business/files', out=join(dir,'ocr-v1')
for(const script of ['reader.js','scan.js']){
 execFileSync(process.execPath,['--input-type=module','--check'],{input:await readFile(join(dir,script))})
}
const temp=await mkdtemp(join(tmpdir(),'ds-ocr-'))
try{
 execFileSync('npm',['install','--prefix',temp,'--ignore-scripts','--no-audit','--no-fund','--no-save',
  'tesseract.js@6.0.1','tesseract.js-core@6.0.0','@tesseract.js-data/eng@1.0.0'],{stdio:'inherit'})
 const source=join(temp,'node_modules')
 await mkdir(out,{recursive:true})
 const assets={
  'tesseract.min.js':'tesseract.js/dist/tesseract.min.js',
  'worker.min.js':'tesseract.js/dist/worker.min.js',
  'tesseract-core-lstm.wasm.js':'tesseract.js-core/tesseract-core-lstm.wasm.js',
  'eng.traineddata.gz':'@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'
 }
 for(const [file,path] of Object.entries(assets)){
  const dest=join(out,file)
  await copyFile(join(source,path),dest)
  if(!(await stat(dest)).size)throw Error('Missing OCR resource '+file)
 }
 for(const [pkg,label] of [['tesseract.js','tesseract'],['tesseract.js-core','core'],['@tesseract.js-data/eng','eng']]){
  const license=(await readdir(join(source,pkg))).find(f=>/^license(\..*)?$/i.test(f))
  if(license)await copyFile(join(source,pkg,license),join(out,'LICENSE-'+label+'.txt'))
 }
 await writeFile(join(out,'NOTICE.txt'),'Tesseract.js 6.0.1, tesseract.js-core 6.0.0 and English tessdata (Apache-2.0). See https://github.com/naptha/tesseract.js and https://github.com/tesseract-ocr/tessdata_best for source and licenses.')
 console.log('Packaged English OCR for same-origin use')
}finally{
 await rm(temp,{recursive:true,force:true})
}
