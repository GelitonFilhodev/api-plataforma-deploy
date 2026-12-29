/**
 * O Docker junta stdout e stderr em um só fluxo, dividido em blocos:
 * 1 byte com o tipo, 3 vazios, 4 com o tamanho e depois o conteúdo.
 * Esta função retira os cabeçalhos e devolve as linhas de texto.
 */
export function parseDockerLogs(raw: Buffer): string[] {
  const chunks: Buffer[] = [];
  let offset = 0;
  while (offset + 8 <= raw.length) {
    const size = raw.readUInt32BE(offset + 4);
    chunks.push(raw.subarray(offset + 8, offset + 8 + size));
    offset += 8 + size;
  }
  const text = Buffer.concat(chunks).toString('utf8');
  return text.split(/\r?\n/).filter((line) => line !== '');
}
