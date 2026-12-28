// A quiet deterministic noise fixture, generated only inside this test.
export function noise(name){
  const rate=16000,size=rate*60,buffer=Buffer.alloc(44+size)
  buffer.write('RIFF')
  buffer.writeUInt32LE(size+36,4)
  buffer.write('WAVEfmt ',8)
  buffer.writeUInt32LE(16,16)
  buffer.writeUInt16LE(1,20)
  buffer.writeUInt16LE(1,22)
  buffer.writeUInt32LE(rate,24)
  buffer.writeUInt32LE(rate,28)
  buffer.writeUInt16LE(1,32)
  buffer.writeUInt16LE(8,34)
  buffer.write('data',36)
  buffer.writeUInt32LE(size,40)
  let seed=23
  for(let i=44;i<buffer.length;i++){
    seed=Math.imul(seed,16807)>>>0
    buffer[i]=124+(seed>>>29)
  }
  return {name,mimeType:'audio/wav',buffer}
}
